import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { canAccessPharmacy, canEditPharmacyProfile, getSession } from "@/lib/auth";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
import { StockUpdateLog } from "@/models/StockUpdateLog";
import { ActivityLog } from "@/models/ActivityLog";
import { getComplianceStatus } from "@/lib/tenant";
import { recordActivity } from "@/lib/activity";
import { serializeActivityLog } from "@/lib/serializers";
import { assertPharmacyFeature } from "@/lib/plan-guard";
import { invalidatePharmacyCache } from "@/lib/cached-data";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSession();
  if (!canAccessPharmacy(session, id)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const pharmacy = await Pharmacy.findById(id).lean();
  if (!pharmacy) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [logs, activities] = await Promise.all([
    StockUpdateLog.find({ pharmacyId: id })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    ActivityLog.find({ pharmacyId: id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  ]);

  return NextResponse.json({
    pharmacy: {
      ...pharmacy,
      _id: pharmacy._id.toString(),
      compliance: getComplianceStatus(pharmacy.lastStockUpdatedAt),
    },
    logs: logs.map((l) => ({ ...l, _id: l._id.toString() })),
    activities: activities.map(serializeActivityLog),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSession();
  if (!canEditPharmacyProfile(session, id)) {
    return NextResponse.json(
      { error: "Insufficient permission to edit store profile." },
      { status: 403 }
    );
  }

  const body = await request.json();
  const allowedFields = [
    "name",
    "tagline",
    "logoUrl",
    "proprietorName",
    "address",
    "district",
    "pincode",
    "phone",
    "email",
    "googleMapsUrl",
    "licences",
    "pharmacists",
    "documents",
    "medicineFields",
    "reminderWhatsappNumber",
    "reminderEmail",
  ] as const;

  const update: Record<string, unknown> = {};
  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      update[field] = body[field];
    }
  }

  if (session?.role === "superadmin") {
    if (body.storeType === "retail" || body.storeType === "hospital") {
      update.storeType = body.storeType;
    }
  }

  await connectDB();
  const prev = await Pharmacy.findById(id).lean<PharmacyDocument>();
  if (!prev) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isSuper = session?.role === "superadmin";

  if (
    body.medicineFields !== undefined &&
    JSON.stringify(body.medicineFields || []) !==
      JSON.stringify(prev.medicineFields || [])
  ) {
    const guard = await assertPharmacyFeature(
      prev,
      "customMedicineFields",
      isSuper
    );
    if (!guard.allowed) {
      return NextResponse.json({ error: guard.reason }, { status: 403 });
    }
  }

  if (
    body.documents !== undefined &&
    JSON.stringify(body.documents || []) !== JSON.stringify(prev.documents || [])
  ) {
    const guard = await assertPharmacyFeature(prev, "documentVault", isSuper);
    if (!guard.allowed) {
      return NextResponse.json({ error: guard.reason }, { status: 403 });
    }
  }

  if (
    body.reminderWhatsappNumber !== undefined &&
    String(body.reminderWhatsappNumber || "").trim() !==
      String(prev.reminderWhatsappNumber || "").trim()
  ) {
    const guard = await assertPharmacyFeature(
      prev,
      "whatsappReminders",
      isSuper
    );
    if (!guard.allowed) {
      return NextResponse.json({ error: guard.reason }, { status: 403 });
    }
  }

  const updated = await Pharmacy.findByIdAndUpdate(
    id,
    { $set: update },
    { returnDocument: "after" }
  ).lean();

  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const actorEmail = session?.email || "owner";
  const actorRole = session?.role === "superadmin" ? "superadmin" : "owner";

  // Log granular changes for the owner's Activity Log
  if (
    body.medicineFields !== undefined &&
    JSON.stringify(prev.medicineFields || []) !==
      JSON.stringify(body.medicineFields || [])
  ) {
    const labels = (
      Array.isArray(body.medicineFields) ? body.medicineFields : []
    ).map((f: { label?: string }) => f.label || "");
    await recordActivity({
      pharmacyId: id,
      actorEmail,
      actorRole,
      category: "fields",
      action: "CUSTOM_FIELDS_UPDATED",
      summary: `Updated custom medicine fields (${labels.length} columns)`,
      details: { columns: labels },
    });
  }

  if (
    body.licences !== undefined &&
    JSON.stringify(prev.licences || []) !== JSON.stringify(body.licences || [])
  ) {
    const count = Array.isArray(body.licences) ? body.licences.length : 0;
    await recordActivity({
      pharmacyId: id,
      actorEmail,
      actorRole,
      category: "licence",
      action: "LICENCES_UPDATED",
      summary: `Updated Drug Licences (${count} licence entries)`,
      details: { count },
    });
  }

  if (
    body.pharmacists !== undefined &&
    JSON.stringify(prev.pharmacists || []) !==
      JSON.stringify(body.pharmacists || [])
  ) {
    const count = Array.isArray(body.pharmacists) ? body.pharmacists.length : 0;
    await recordActivity({
      pharmacyId: id,
      actorEmail,
      actorRole,
      category: "pharmacist",
      action: "PHARMACISTS_UPDATED",
      summary: `Updated UPPC Registered Pharmacists (${count} profiles)`,
      details: { count },
    });
  }

  if (
    body.documents !== undefined &&
    JSON.stringify(prev.documents || []) !==
      JSON.stringify(body.documents || [])
  ) {
    const count = Array.isArray(body.documents) ? body.documents.length : 0;
    await recordActivity({
      pharmacyId: id,
      actorEmail,
      actorRole,
      category: "document",
      action: "DOCUMENTS_UPDATED",
      summary: `Updated Compliance Documents (${count} uploaded files)`,
      details: { count },
    });
  }

  const reminderChanged =
    (body.reminderEmail !== undefined &&
      body.reminderEmail !== prev.reminderEmail) ||
    (body.reminderWhatsappNumber !== undefined &&
      body.reminderWhatsappNumber !== prev.reminderWhatsappNumber);

  if (reminderChanged) {
    await recordActivity({
      pharmacyId: id,
      actorEmail,
      actorRole,
      category: "reminders",
      action: "REMINDER_SETTINGS_UPDATED",
      summary: "Updated Email / WhatsApp weekly reminder contacts",
      details: {
        reminderEmail: updated.reminderEmail,
        reminderWhatsappNumber: updated.reminderWhatsappNumber,
      },
    });
  }

  const profileKeys = [
    "name",
    "tagline",
    "logoUrl",
    "proprietorName",
    "address",
    "district",
    "pincode",
    "phone",
    "email",
    "googleMapsUrl",
  ] as const;

  const changedProfileFields = profileKeys.filter(
    (k) =>
      body[k] !== undefined &&
      String(body[k] ?? "") !== String((prev as Record<string, unknown>)[k] ?? "")
  );

  if (changedProfileFields.length > 0) {
    await recordActivity({
      pharmacyId: id,
      actorEmail,
      actorRole,
      category: "profile",
      action: "PROFILE_UPDATED",
      summary: `Updated store profile (${changedProfileFields.join(", ")})`,
      details: { fields: changedProfileFields },
    });
  }

  await invalidatePharmacyCache({
    pharmacyId: id,
    slug: updated.slug,
    customDomain: updated.customDomain,
  });

  return NextResponse.json({
    pharmacy: {
      ...updated,
      _id: updated._id.toString(),
      compliance: getComplianceStatus(updated.lastStockUpdatedAt),
    },
  });
}
