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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ reviewId: string }> }
) {
  const { reviewId } = await context.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const existing = await Review.findById(reviewId).lean<ReviewDocument>();
  if (!existing) {
    return NextResponse.json({ error: "Review not found." }, { status: 404 });
  }

  const pharmacyId = existing.pharmacyId ? existing.pharmacyId.toString() : null;
  if (pharmacyId) {
    if (!canEditPharmacyProfile(session, pharmacyId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else if (session.role !== "superadmin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  const update: Record<string, unknown> = {};

  if (
    typeof body.status === "string" &&
    ["pending", "approved", "hidden"].includes(body.status)
  ) {
    update.status = body.status;
  }
  if (typeof body.reviewerName === "string" && body.reviewerName.trim()) {
    update.reviewerName = body.reviewerName.trim().slice(0, 80);
  }
  if (typeof body.reviewerSubtitle === "string") {
    update.reviewerSubtitle = body.reviewerSubtitle.trim().slice(0, 120);
  }
  if (typeof body.comment === "string" && body.comment.trim()) {
    update.comment = body.comment.trim().slice(0, 600);
  }
  if (body.rating !== undefined) {
    const r = Number(body.rating);
    if (Number.isFinite(r)) {
      update.rating = Math.min(5, Math.max(1, Math.round(r)));
    }
  }

  const updated = await Review.findByIdAndUpdate(
    reviewId,
    { $set: update },
    { returnDocument: "after" }
  ).lean<ReviewDocument>();

  if (!updated) {
    return NextResponse.json({ error: "Review not found." }, { status: 404 });
  }

  if (pharmacyId) {
    const ph = await Pharmacy.findById(pharmacyId)
      .select("slug customDomain")
      .lean();
    await recordActivity({
      pharmacyId,
      actorEmail: session.email,
      actorRole: session.role === "superadmin" ? "superadmin" : "owner",
      category: "profile",
      action: "REVIEW_UPDATED",
      summary: `Set review by "${updated.reviewerName}" to ${updated.status}`,
    });
    await invalidatePharmacyCache({
      pharmacyId,
      slug: ph?.slug,
      customDomain: ph?.customDomain,
    });
  } else {
    await invalidatePlatformReviewsCache();
  }

  return NextResponse.json({
    review: {
      _id: updated._id.toString(),
      pharmacyId,
      reviewerName: updated.reviewerName,
      reviewerSubtitle: updated.reviewerSubtitle || "",
      rating: updated.rating,
      comment: updated.comment,
      status: updated.status,
      createdAt: updated.createdAt
        ? new Date(updated.createdAt).toISOString()
        : new Date().toISOString(),
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ reviewId: string }> }
) {
  const { reviewId } = await context.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const existing = await Review.findById(reviewId).lean<ReviewDocument>();
  if (!existing) {
    return NextResponse.json({ error: "Review not found." }, { status: 404 });
  }

  const pharmacyId = existing.pharmacyId ? existing.pharmacyId.toString() : null;
  if (pharmacyId) {
    if (!canEditPharmacyProfile(session, pharmacyId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else if (session.role !== "superadmin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await Review.deleteOne({ _id: reviewId });

  if (pharmacyId) {
    const ph = await Pharmacy.findById(pharmacyId)
      .select("slug customDomain")
      .lean();
    await recordActivity({
      pharmacyId,
      actorEmail: session.email,
      actorRole: session.role === "superadmin" ? "superadmin" : "owner",
      category: "profile",
      action: "REVIEW_DELETED",
      summary: `Deleted review by "${existing.reviewerName}"`,
    });
    await invalidatePharmacyCache({
      pharmacyId,
      slug: ph?.slug,
      customDomain: ph?.customDomain,
    });
  } else {
    await invalidatePlatformReviewsCache();
  }

  return NextResponse.json({ ok: true });
}
