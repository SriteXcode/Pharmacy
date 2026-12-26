import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { connectDB } from "@/lib/db";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
import { ensureDefaultPlans } from "@/models/PlanConfig";
import {
  loadPublicPharmacyStockPage,
  serializePharmacy,
} from "@/lib/serializers";
import { DEFAULT_PLANS, type PlanDTO } from "@/lib/plans";
import { redisDel, redisGet, redisSet } from "@/lib/redis";
import type { MedicineDTO, PharmacyDTO } from "@/types/pharmacy";

export async function getCachedPlans(): Promise<PlanDTO[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("plans");

  const redisKey = "cache:plans";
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
  await redisDel("cache:plans");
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
    redisKeys.push(
      `cache:stock:${input.pharmacyId}:8`,
      `cache:stock:${input.pharmacyId}:50`,
      `cache:stock:${input.pharmacyId}:200`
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
