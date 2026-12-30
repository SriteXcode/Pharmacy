import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { connectDB } from "@/lib/db";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
import { ensureDefaultPlans } from "@/models/PlanConfig";
import { ensurePricingDisplaySettings } from "@/models/PricingDisplayConfig";
import { Review, type ReviewDocument } from "@/models/Review";
import {
  loadPublicPharmacyStockPage,
  serializePharmacy,
} from "@/lib/serializers";
import {
  DEFAULT_PLANS,
  DEFAULT_PRICING_DISPLAY_SETTINGS,
  type PlanDTO,
  type PricingDisplaySettingsDTO,
} from "@/lib/plans";
import { redisDel, redisGet, redisSet } from "@/lib/redis";
import type { MedicineDTO, PharmacyDTO, ReviewDTO } from "@/types/pharmacy";

export async function getCachedPlans(): Promise<PlanDTO[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("plans");

  const redisKey = "cache:plans:v7";
  const cached = await redisGet<PlanDTO[]>(redisKey);
  if (cached && cached.length > 0) return cached;

  try {
    const plans = await ensureDefaultPlans();
    await redisSet(redisKey, plans, 180);
    return plans;
  } catch {
    return DEFAULT_PLANS;
  }
}

export async function getCachedPricingDisplaySettings(): Promise<PricingDisplaySettingsDTO> {
  "use cache";
  cacheLife("minutes");
  cacheTag("plans");

  const redisKey = "cache:pricing-display:v4";
  const cached = await redisGet<PricingDisplaySettingsDTO>(redisKey);
  if (cached) return cached;

  try {
    const settings = await ensurePricingDisplaySettings();
    await redisSet(redisKey, settings, 180);
    return settings;
  } catch {
    return DEFAULT_PRICING_DISPLAY_SETTINGS;
  }
}

export async function getCachedHomeDemoSlugs(): Promise<{
  retailDemoSlug: string;
  hospitalDemoSlug: string;
}> {
  "use cache";
  cacheLife("minutes");
  cacheTag("pharmacies");

  const redisKey = "cache:home-demo-slugs";
  const cached = await redisGet<{
    retailDemoSlug: string;
    hospitalDemoSlug: string;
  }>(redisKey);
  if (cached) return cached;

  let retailDemoSlug = "sharma-medical";
  let hospitalDemoSlug = "arogya-hospital";

  try {
    await connectDB();
    const [retailDoc, hospitalDoc] = await Promise.all([
      Pharmacy.findOne({ isActive: true, storeType: "retail" })
        .sort({ createdAt: 1 })
        .select("slug")
        .lean(),
      Pharmacy.findOne({ isActive: true, storeType: "hospital" })
        .sort({ createdAt: 1 })
        .select("slug")
        .lean(),
    ]);
    if (retailDoc?.slug) retailDemoSlug = retailDoc.slug;
    if (hospitalDoc?.slug) hospitalDemoSlug = hospitalDoc.slug;
  } catch {
    // fallback defaults
  }

  const out = { retailDemoSlug, hospitalDemoSlug };
  await redisSet(redisKey, out, 180);
  return out;
}

export async function getCachedPharmacyBySlug(
  slug: string
): Promise<PharmacyDTO | null> {
  "use cache";
  cacheLife("minutes");
  const normalized = slug.toLowerCase().trim();
  cacheTag("pharmacies", `pharmacy-slug-${normalized}`);

  const redisKey = `cache:pharmacy:slug:${normalized}`;
  const cached = await redisGet<PharmacyDTO>(redisKey);
  if (cached) return cached;

  await connectDB();
  const doc = await Pharmacy.findOne({
    slug: normalized,
    isActive: true,
  }).lean<PharmacyDocument>();
  if (!doc) return null;

  const serialized = serializePharmacy(doc);
  await redisSet(redisKey, serialized, 120);
  return serialized;
}

export async function getCachedPharmacyByHost(
  mode: "sub" | "domain",
  hostKey: string
): Promise<PharmacyDTO | null> {
  "use cache";
  cacheLife("minutes");
  const normalized = decodeURIComponent(hostKey).toLowerCase().trim();
  cacheTag("pharmacies", `pharmacy-host-${mode}-${normalized}`);

  const redisKey = `cache:pharmacy:host:${mode}:${normalized}`;
  const cached = await redisGet<PharmacyDTO>(redisKey);
  if (cached) return cached;

  await connectDB();
  const doc =
    mode === "sub"
      ? await Pharmacy.findOne({
          slug: normalized,
          isActive: true,
        }).lean<PharmacyDocument>()
      : await Pharmacy.findOne({
          customDomain: {
            $in: [
              normalized.replace(/^www\./, ""),
              `www.${normalized.replace(/^www\./, "")}`,
            ],
          },
          isActive: true,
        }).lean<PharmacyDocument>();

  if (!doc) return null;
  const serialized = serializePharmacy(doc);
  await redisSet(redisKey, serialized, 120);
  return serialized;
}

export async function getCachedPublicStockPage(
  pharmacyId: string,
  pageSize = 8
): Promise<{
  medicines: MedicineDTO[];
  totalMedicines: number;
  categories: string[];
}> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`pharmacy-stock-${pharmacyId}`);

  const redisKey = `cache:stock:${pharmacyId}:${pageSize}`;
  const cached = await redisGet<{
    medicines: MedicineDTO[];
    totalMedicines: number;
    categories: string[];
  }>(redisKey);
  if (cached) return cached;

  const data = await loadPublicPharmacyStockPage(pharmacyId, pageSize);
  await redisSet(redisKey, data, 120);
  return data;
}

export async function invalidatePlansCache(): Promise<void> {
  revalidateTag("plans", { expire: 0 });
  await redisDel(
    "cache:plans",
    "cache:plans:v2",
    "cache:plans:v3",
    "cache:plans:v4",
    "cache:plans:v5",
    "cache:plans:v6",
    "cache:plans:v7",
    "cache:pricing-display:v1",
    "cache:pricing-display:v2",
    "cache:pricing-display:v3",
    "cache:pricing-display:v4"
  );
}

export async function invalidatePharmacyCache(input: {
  pharmacyId?: string;
  slug?: string;
  customDomain?: string | null;
}): Promise<void> {
  const tags = new Set<string>(["pharmacies"]);
  const redisKeys = ["cache:home-demo-slugs"];

  if (input.pharmacyId) {
    tags.add(`pharmacy-stock-${input.pharmacyId}`);
    tags.add(`pharmacy-reviews-${input.pharmacyId}`);
    redisKeys.push(
      `cache:stock:${input.pharmacyId}:8`,
      `cache:stock:${input.pharmacyId}:50`,
      `cache:stock:${input.pharmacyId}:200`,
      `cache:pharmacy-reviews:${input.pharmacyId}`
    );
  }
  if (input.slug) {
    const cleanSlug = input.slug.toLowerCase().trim();
    tags.add(`pharmacy-slug-${cleanSlug}`);
    tags.add(`pharmacy-host-sub-${cleanSlug}`);
    redisKeys.push(
      `cache:pharmacy:slug:${cleanSlug}`,
      `cache:pharmacy:host:sub:${cleanSlug}`
    );
  }
  if (input.customDomain) {
    const bare = input.customDomain
      .toLowerCase()
      .replace(/^www\./, "")
      .trim();
    tags.add(`pharmacy-host-domain-${bare}`);
    redisKeys.push(`cache:pharmacy:host:domain:${bare}`);
  }

  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 });
  }
  await redisDel(...redisKeys);
}

function serializeCachedReview(doc: ReviewDocument): ReviewDTO {
  return {
    _id: doc._id.toString(),
    pharmacyId: doc.pharmacyId ? doc.pharmacyId.toString() : null,
    reviewerName: doc.reviewerName,
    reviewerSubtitle: doc.reviewerSubtitle || "",
    rating: Number(doc.rating) || 5,
    comment: doc.comment,
    status: doc.status,
    createdAt: doc.createdAt
      ? new Date(doc.createdAt).toISOString()
      : new Date().toISOString(),
  };
}

export async function getCachedPlatformReviews(): Promise<ReviewDTO[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("platform-reviews");

  const redisKey = "cache:platform-reviews";
  const cached = await redisGet<ReviewDTO[]>(redisKey);
  if (cached) return cached;

  try {
    await connectDB();
    const docs = await Review.find({ pharmacyId: null, status: "approved" })
      .sort({ createdAt: -1 })
      .limit(24)
      .lean<ReviewDocument[]>();
    const serialized = docs.map(serializeCachedReview);
    await redisSet(redisKey, serialized, 120);
    return serialized;
  } catch {
    return [];
  }
}

export async function getCachedPharmacyReviews(
  pharmacyId: string
): Promise<ReviewDTO[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`pharmacy-reviews-${pharmacyId}`);

  const redisKey = `cache:pharmacy-reviews:${pharmacyId}`;
  const cached = await redisGet<ReviewDTO[]>(redisKey);
  if (cached) return cached;

  try {
    await connectDB();
    const docs = await Review.find({ pharmacyId, status: "approved" })
      .sort({ createdAt: -1 })
      .limit(24)
      .lean<ReviewDocument[]>();
    const serialized = docs.map(serializeCachedReview);
    await redisSet(redisKey, serialized, 120);
    return serialized;
  } catch {
    return [];
  }
}

export async function invalidatePlatformReviewsCache(): Promise<void> {
  revalidateTag("platform-reviews", { expire: 0 });
  await redisDel("cache:platform-reviews");
}
