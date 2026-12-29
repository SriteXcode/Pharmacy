import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { canEditPharmacyProfile, getSession } from "@/lib/auth";
import { Review, type ReviewDocument } from "@/models/Review";
import { Pharmacy } from "@/models/Pharmacy";
import { recordActivity } from "@/lib/activity";
import {
  invalidatePharmacyCache,
  invalidatePlatformReviewsCache,
} from "@/lib/cached-data";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";
import type { ReviewDTO } from "@/types/pharmacy";

function serializeReview(
  doc: ReviewDocument,
  pharmacyName?: string
): ReviewDTO {
  return {
    _id: doc._id.toString(),
    pharmacyId: doc.pharmacyId ? doc.pharmacyId.toString() : null,
    pharmacyName,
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

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pharmacyId = searchParams.get("pharmacyId")?.trim() || "";
  const scope = searchParams.get("scope")?.trim() || "";
  const mode = searchParams.get("mode")?.trim() || "";

  await connectDB();

  // Admin / Owner management listing (includes pending & hidden reviews)
  if (mode === "manage") {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (pharmacyId && scope !== "all") {
      if (!canEditPharmacyProfile(session, pharmacyId)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const docs = await Review.find({ pharmacyId })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean<ReviewDocument[]>();
      return NextResponse.json({
        reviews: docs.map((d) => serializeReview(d)),
      });
    }

    if (session.role !== "superadmin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const filter =
      scope === "platform" ? { pharmacyId: null } : {};
    const [docs, pharmacies] = await Promise.all([
      Review.find(filter)
        .sort({ createdAt: -1 })
        .limit(150)
        .lean<ReviewDocument[]>(),
      Pharmacy.find().select("name").lean(),
    ]);
    const nameMap = new Map(
      pharmacies.map((p) => [p._id.toString(), p.name])
    );

    return NextResponse.json({
      reviews: docs.map((d) =>
        serializeReview(
          d,
          d.pharmacyId ? nameMap.get(d.pharmacyId.toString()) : undefined
        )
      ),
    });
  }

  // Public approved listing
  const filter = pharmacyId
    ? { pharmacyId, status: "approved" as const }
    : { pharmacyId: null, status: "approved" as const };
  const docs = await Review.find(filter)
    .sort({ createdAt: -1 })
    .limit(30)
    .lean<ReviewDocument[]>();

  return NextResponse.json({
    reviews: docs.map((d) => serializeReview(d)),
  });
}

export async function POST(request: Request) {
  const rl = await checkRateLimit({
    namespace: "public_review_submit",
    identifier: getClientIp(request),
    limit: 6,
    windowSeconds: 600,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(
      rl,
      "Too many review submissions. Please try again later."
    );
  }

  const body = (await request.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  const reviewerName = String(body.reviewerName || "").trim();
  const reviewerSubtitle = String(body.reviewerSubtitle || "").trim();
  const comment = String(body.comment || "").trim();
  const rawRating = Number(body.rating);
  const rating = Number.isFinite(rawRating)
    ? Math.min(5, Math.max(1, Math.round(rawRating)))
    : 5;
  const rawPharmacyId =
    typeof body.pharmacyId === "string" ? body.pharmacyId.trim() : "";

  if (reviewerName.length < 2) {
    return NextResponse.json(
      { error: "Please enter your name (min 2 characters)." },
      { status: 400 }
    );
  }
  if (comment.length < 5) {
    return NextResponse.json(
      { error: "Please write a short review (min 5 characters)." },
      { status: 400 }
    );
  }

  await connectDB();

  let targetPharmacy: { _id: string; slug: string; customDomain?: string } | null =
    null;
  if (rawPharmacyId) {
    const doc = await Pharmacy.findOne({ _id: rawPharmacyId, isActive: true })
      .select("slug customDomain")
      .lean();
    if (!doc) {
      return NextResponse.json(
        { error: "Pharmacy not found." },
        { status: 404 }
      );
    }
    targetPharmacy = {
      _id: doc._id.toString(),
      slug: doc.slug,
      customDomain: doc.customDomain || undefined,
    };
  }

  // Admins/Super-Admins creating directly can auto-approve
  const session = await getSession();
  const canAutoApprove =
    Boolean(body.autoApprove) &&
    (targetPharmacy
      ? canEditPharmacyProfile(session, targetPharmacy._id)
      : session?.role === "superadmin");

  const created = await Review.create({
    pharmacyId: targetPharmacy ? targetPharmacy._id : null,
    reviewerName: reviewerName.slice(0, 80),
    reviewerSubtitle: reviewerSubtitle.slice(0, 120),
    rating,
    comment: comment.slice(0, 600),
    status: canAutoApprove ? "approved" : "pending",
  });

  if (targetPharmacy) {
    await recordActivity({
      pharmacyId: targetPharmacy._id,
      actorEmail: canAutoApprove
        ? session?.email || "owner"
        : reviewerName,
      actorRole: canAutoApprove
        ? session?.role === "superadmin"
          ? "superadmin"
          : "owner"
        : "system",
      category: "profile",
      action: "REVIEW_SUBMITTED",
      summary: `New ${rating}★ review by "${reviewerName}" (${created.status})`,
    });
    if (canAutoApprove) {
      await invalidatePharmacyCache({
        pharmacyId: targetPharmacy._id,
        slug: targetPharmacy.slug,
        customDomain: targetPharmacy.customDomain,
      });
    }
  } else if (canAutoApprove) {
    await invalidatePlatformReviewsCache();
  }

  return NextResponse.json(
    {
      review: serializeReview(created),
      message: canAutoApprove
        ? "Review published."
        : "Thank you! Your review has been submitted for approval.",
    },
    { status: 201 }
  );
}
