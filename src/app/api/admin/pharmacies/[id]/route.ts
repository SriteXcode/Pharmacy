import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession, hashPassword } from "@/lib/auth";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
import { User } from "@/models/User";
import { Medicine } from "@/models/Medicine";
import { PushSubscription } from "@/models/PushSubscription";
import { StockUpdateLog } from "@/models/StockUpdateLog";
import { recordActivity } from "@/lib/activity";
import { serializePharmacy } from "@/lib/serializers";
import { invalidatePharmacyCache } from "@/lib/cached-data";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();

  await connectDB();
  const prev = await Pharmacy.findById(id).lean();
  if (!prev) {
    return NextResponse.json({ error: "Pharmacy not found" }, { status: 404 });
  }

  const update: Record<string, unknown> = {};

  if (body.storeType === "retail" || body.storeType === "hospital") {
    update.storeType = body.storeType;
  }
  if (typeof body.isActive === "boolean") {
    update.isActive = body.isActive;
  }
  if (typeof body.slug === "string" && body.slug.trim()) {
    update.slug = body.slug
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  }
  if (body.customDomain !== undefined) {
    const clean = String(body.customDomain || "")
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/.*$/, "")
      .trim();
    if (clean) {
      update.customDomain = clean;
    } else {
      await Pharmacy.updateOne({ _id: id }, { $unset: { customDomain: "" } });
    }
  }
  if (
    typeof body.planTier === "string" &&
    ["retail_basic", "retail_pro", "hospital_pro"].includes(body.planTier)
  ) {
    update.planTier = body.planTier;
  }
  if (
    typeof body.planStatus === "string" &&
    ["active", "trial", "expired"].includes(body.planStatus)
  ) {
    update.planStatus = body.planStatus;
  }
  if (typeof body.planValidUpto === "string") {
    update.planValidUpto = body.planValidUpto.trim();
  }
  if (typeof body.planNotes === "string") {
    update.planNotes = body.planNotes.trim();
  }
  if (typeof body.themeColor === "string") {
    update.themeColor = body.themeColor;
  }
  if (
    typeof body.themePreset === "string" &&
    [
      "lime",
      "clinical-blue",
      "emerald-care",
      "royal-indigo",
      "warm-amber",
      "custom",
    ].includes(body.themePreset)
  ) {
    update.themePreset = body.themePreset;
  }
  if (
    typeof body.layoutVariant === "string" &&
    ["modern-cards", "clinical-table", "compact-mobile"].includes(
      body.layoutVariant
    )
  ) {
    update.layoutVariant = body.layoutVariant;
  }
  if (body.customPalette === null) {
    update.customPalette = null;
  } else if (body.customPalette && typeof body.customPalette === "object") {
    const cp = body.customPalette as Record<string, unknown>;
    update.customPalette = {
      heroFrom: String(cp.heroFrom || "#A7EC68"),
      heroTo: String(cp.heroTo || "#84D83B"),
      heroText: String(cp.heroText || "#0D2709"),
      darkAccent: String(cp.darkAccent || "#143310"),
      softBg: String(cp.softBg || "#F7FEE7"),
      softBorder: String(cp.softBorder || "#BBF7D0"),
      badgeText: String(cp.badgeText || "#15803D"),
    };
  }

  const updated = await Pharmacy.findByIdAndUpdate(
    id,
    { $set: update },
    { returnDocument: "after" }
  ).lean<PharmacyDocument>();

  if (!updated) {
    return NextResponse.json({ error: "Pharmacy not found" }, { status: 404 });
  }

  if (typeof body.newOwnerPassword === "string" && body.newOwnerPassword.length >= 6) {
    await User.updateMany(
      { pharmacyId: id, role: "owner" },
      { $set: { passwordHash: await hashPassword(body.newOwnerPassword) } }
    );
    await recordActivity({
      pharmacyId: id,
      actorEmail: session.email,
      actorRole: "superadmin",
      category: "admin",
      action: "OWNER_PASSWORD_RESET",
      summary: "Super-Admin reset owner login password",
    });
  }

  if (update.storeType && update.storeType !== prev.storeType) {
    await recordActivity({
      pharmacyId: id,
      actorEmail: session.email,
      actorRole: "superadmin",
      category: "admin",
      action: "MODE_SWITCHED",
      summary: `Switched store mode from ${prev.storeType.toUpperCase()} to ${String(update.storeType).toUpperCase()}`,
      details: { from: prev.storeType, to: update.storeType },
    });
  }

  const slugChanged = Boolean(update.slug && update.slug !== prev.slug);
  const domainChanged =
    body.customDomain !== undefined &&
    (updated.customDomain || "") !== (prev.customDomain || "");

  if (slugChanged || domainChanged) {
    await recordActivity({
      pharmacyId: id,
      actorEmail: session.email,
      actorRole: "superadmin",
      category: "admin",
      action: "DOMAIN_UPDATED",
      summary: updated.customDomain
        ? `Updated store web address (${updated.customDomain})`
        : "Updated store web address",
      details: { customDomain: updated.customDomain || null },
    });
  }

  if (typeof body.isActive === "boolean" && body.isActive !== prev.isActive) {
    await recordActivity({
      pharmacyId: id,
      actorEmail: session.email,
      actorRole: "superadmin",
      category: "admin",
      action: "STORE_STATUS_UPDATED",
      summary: `Store marked as ${body.isActive ? "Active" : "Inactive"}`,
    });
  }

  const themeChanged =
    (update.themePreset !== undefined && update.themePreset !== prev.themePreset) ||
    (update.layoutVariant !== undefined &&
      update.layoutVariant !== prev.layoutVariant) ||
    update.customPalette !== undefined;

  if (themeChanged) {
    await recordActivity({
      pharmacyId: id,
      actorEmail: session.email,
      actorRole: "superadmin",
      category: "admin",
      action: "THEME_LAYOUT_UPDATED",
      summary: `Updated store theme (${updated.themePreset || "lime"}) / layout (${updated.layoutVariant || "modern-cards"})`,
      details: {
        themePreset: updated.themePreset,
        layoutVariant: updated.layoutVariant,
      },
    });
  }

  const planChanged =
    (update.planTier !== undefined && update.planTier !== prev.planTier) ||
    (update.planStatus !== undefined && update.planStatus !== prev.planStatus) ||
    (update.planValidUpto !== undefined &&
      update.planValidUpto !== prev.planValidUpto);

  if (planChanged) {
    await recordActivity({
      pharmacyId: id,
      actorEmail: session.email,
      actorRole: "superadmin",
      category: "admin",
      action: "PLAN_UPDATED",
      summary: `Updated subscription plan to ${updated.planTier || "retail_basic"} (${updated.planStatus || "active"}${updated.planValidUpto ? `, valid till ${updated.planValidUpto}` : ""})`,
      details: {
        planTier: updated.planTier,
        planStatus: updated.planStatus,
        planValidUpto: updated.planValidUpto,
      },
    });
  }

  await invalidatePharmacyCache({
    pharmacyId: id,
    slug: updated.slug,
    customDomain: updated.customDomain || prev.customDomain,
  });

  return NextResponse.json({
    pharmacy: serializePharmacy(updated),
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  await connectDB();
  const prev = await Pharmacy.findById(id).lean();

  await Promise.all([
    Pharmacy.deleteOne({ _id: id }),
    User.deleteMany({ pharmacyId: id }),
    Medicine.deleteMany({ pharmacyId: id }),
    PushSubscription.deleteMany({ pharmacyId: id }),
    StockUpdateLog.deleteMany({ pharmacyId: id }),
  ]);

  await invalidatePharmacyCache({
    pharmacyId: id,
    slug: prev?.slug,
    customDomain: prev?.customDomain,
  });

  return NextResponse.json({ ok: true });
}
