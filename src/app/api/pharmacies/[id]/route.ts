import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { canAccessPharmacy, getSession } from "@/lib/auth";
import { Pharmacy } from "@/models/Pharmacy";
import { StockUpdateLog } from "@/models/StockUpdateLog";
import { getComplianceStatus } from "@/lib/tenant";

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

  const logs = await StockUpdateLog.find({ pharmacyId: id })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  return NextResponse.json({
    pharmacy: {
      ...pharmacy,
      _id: pharmacy._id.toString(),
      compliance: getComplianceStatus(pharmacy.lastStockUpdatedAt),
    },
    logs: logs.map((l) => ({ ...l, _id: l._id.toString() })),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSession();
  if (!canAccessPharmacy(session, id)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const allowedFields = [
    "name",
    "tagline",
    "themeColor",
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

  // Only superadmin can switch storeType or customDomain from this endpoint too
  if (session?.role === "superadmin") {
    if (body.storeType === "retail" || body.storeType === "hospital") {
      update.storeType = body.storeType;
    }
  }

  await connectDB();
  const updated = await Pharmacy.findByIdAndUpdate(
    id,
    { $set: update },
    { new: true }
  ).lean();

  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    pharmacy: {
      ...updated,
      _id: updated._id.toString(),
      compliance: getComplianceStatus(updated.lastStockUpdatedAt),
    },
  });
}
