import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { canAccessPharmacy, getSession } from "@/lib/auth";
import { Medicine } from "@/models/Medicine";
import { Pharmacy } from "@/models/Pharmacy";
import { StockUpdateLog } from "@/models/StockUpdateLog";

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
  await Medicine.deleteOne({ _id: medId, pharmacyId: id });
  const now = new Date();
  await Pharmacy.updateOne({ _id: id }, { $set: { lastStockUpdatedAt: now } });

  const count = await Medicine.countDocuments({ pharmacyId: id });
  await StockUpdateLog.create({
    pharmacyId: id,
    updatedBy: session?.email || "owner",
    itemCount: count,
    source: "manual",
    notes: "Removed medicine item",
  });

  return NextResponse.json({ ok: true, lastStockUpdatedAt: now.toISOString() });
}
