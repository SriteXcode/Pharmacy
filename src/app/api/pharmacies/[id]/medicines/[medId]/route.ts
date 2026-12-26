import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { canAccessPharmacy, getSession } from "@/lib/auth";
import { Medicine } from "@/models/Medicine";
import { Pharmacy } from "@/models/Pharmacy";
import { StockUpdateLog } from "@/models/StockUpdateLog";
import { recordActivity } from "@/lib/activity";
import { invalidatePharmacyCache } from "@/lib/cached-data";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; medId: string }> }
) {
  const { id, medId } = await context.params;
  const session = await getSession();
  if (!canAccessPharmacy(session, id)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  await connectDB();

  const existing = await Medicine.findOne({ _id: medId, pharmacyId: id }).lean();
  if (!existing) {
    return NextResponse.json({ error: "Medicine not found" }, { status: 404 });
  }

  const update: Record<string, unknown> = {};
  for (const key of [
    "brandName",
    "genericSalt",
    "manufacturer",
    "packSize",
    "category",
    "stockStatus",
    "quantity",
    "ptr",
    "ptc",
    "mrp",
    "customFields",
  ]) {
    if (body[key] !== undefined) {
      update[key] = body[key];
    }
  }

  const updated = await Medicine.findOneAndUpdate(
    { _id: medId, pharmacyId: id },
    { $set: update },
    { new: true }
  ).lean();

  if (!updated) {
    return NextResponse.json({ error: "Medicine not found" }, { status: 404 });
  }

  const now = new Date();
  await Pharmacy.updateOne({ _id: id }, { $set: { lastStockUpdatedAt: now } });

  const changes: string[] = [];
  if (body.quantity !== undefined && body.quantity !== existing.quantity) {
    changes.push(`qty ${existing.quantity ?? 0} → ${body.quantity}`);
  }
  if (
    body.stockStatus !== undefined &&
    body.stockStatus !== existing.stockStatus
  ) {
    changes.push(`status ${existing.stockStatus} → ${body.stockStatus}`);
  }
  for (const field of ["brandName", "mrp", "ptr", "ptc", "customFields"] as const) {
    if (body[field] !== undefined) {
      changes.push(field);
    }
  }

  await recordActivity({
    pharmacyId: id,
    actorEmail: session?.email || "owner",
    actorRole: session?.role === "superadmin" ? "superadmin" : "owner",
    category: "stock",
    action: "MEDICINE_UPDATED",
    summary: `Updated "${updated.brandName}" (${changes.join(", ") || "details"})`,
    details: { brandName: updated.brandName, update },
  });

  await invalidatePharmacyCache({ pharmacyId: id });

  return NextResponse.json({
    medicine: {
      ...updated,
      _id: updated._id.toString(),
      pharmacyId: updated.pharmacyId.toString(),
    },
    lastStockUpdatedAt: now.toISOString(),
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; medId: string }> }
) {
  const { id, medId } = await context.params;
  const session = await getSession();
  if (!canAccessPharmacy(session, id)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const existing = await Medicine.findOne({ _id: medId, pharmacyId: id }).lean();
  await Medicine.deleteOne({ _id: medId, pharmacyId: id });
  const now = new Date();
  await Pharmacy.updateOne({ _id: id }, { $set: { lastStockUpdatedAt: now } });

  const count = await Medicine.countDocuments({ pharmacyId: id });
  const deletedName = existing?.brandName || "Medicine item";

  await StockUpdateLog.create({
    pharmacyId: id,
    updatedBy: session?.email || "owner",
    itemCount: count,
    source: "manual",
    notes: `Removed ${deletedName}`,
  });

  await recordActivity({
    pharmacyId: id,
    actorEmail: session?.email || "owner",
    actorRole: session?.role === "superadmin" ? "superadmin" : "owner",
    category: "stock",
    action: "MEDICINE_DELETED",
    summary: `Removed medicine "${deletedName}" from stock`,
    details: { brandName: deletedName, remainingCount: count },
  });

  await invalidatePharmacyCache({ pharmacyId: id });

  return NextResponse.json({ ok: true, lastStockUpdatedAt: now.toISOString() });
}
