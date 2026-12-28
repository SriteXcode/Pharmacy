import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import {
  canAccessPharmacy,
  canEditPharmacyProfile,
  getSession,
} from "@/lib/auth";
import { Medicine } from "@/models/Medicine";
import { Pharmacy } from "@/models/Pharmacy";
import { StockUpdateLog } from "@/models/StockUpdateLog";
import { recordActivity } from "@/lib/activity";
import { invalidatePharmacyCache } from "@/lib/cached-data";

function toNullableNumber(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const n = Number(String(raw).replace(/[₹,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function sanitizeCustomFields(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = String(k || "").trim();
    const val = String(v ?? "").trim();
    if (key && val) {
      result[key] = val;
    }
  }
  return result;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; medId: string }> }
) {
  const { id, medId } = await context.params;
  const session = await getSession();
  if (!canAccessPharmacy(session, id)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const fullEditKeys = [
    "brandName",
    "genericSalt",
    "manufacturer",
    "packSize",
    "category",
    "ptr",
    "ptc",
    "mrp",
    "customFields",
  ];
  const requestsFullEdit = fullEditKeys.some((k) => body[k] !== undefined);
  if (requestsFullEdit && !canEditPharmacyProfile(session, id)) {
    return NextResponse.json(
      { error: "Only store admins or Super-Admin can edit medicine details." },
      { status: 403 }
    );
  }

  await connectDB();

  const existing = await Medicine.findOne({ _id: medId, pharmacyId: id }).lean();
  if (!existing) {
    return NextResponse.json({ error: "Medicine not found" }, { status: 404 });
  }

  const update: Record<string, unknown> = {};
  if (body.brandName !== undefined) {
    const trimmed = String(body.brandName || "").trim();
    if (!trimmed) {
      return NextResponse.json(
        { error: "Brand name is required." },
        { status: 400 }
      );
    }
    update.brandName = trimmed;
  }
  if (body.genericSalt !== undefined) {
    update.genericSalt = String(body.genericSalt || "").trim();
  }
  if (body.manufacturer !== undefined) {
    update.manufacturer = String(body.manufacturer || "").trim();
  }
  if (body.packSize !== undefined) {
    update.packSize = String(body.packSize || "").trim();
  }
  if (body.category !== undefined) {
    update.category = String(body.category || "").trim() || "General";
  }
  if (body.stockStatus !== undefined) {
    const status = String(body.stockStatus);
    if (["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK"].includes(status)) {
      update.stockStatus = status;
    }
  }
  if (body.quantity !== undefined) {
    update.quantity = Math.max(0, Math.floor(Number(body.quantity) || 0));
  }
  if (body.ptr !== undefined) {
    update.ptr = toNullableNumber(body.ptr);
  }
  if (body.ptc !== undefined) {
    update.ptc = toNullableNumber(body.ptc);
  }
  if (body.mrp !== undefined) {
    update.mrp = toNullableNumber(body.mrp);
  }
  if (body.customFields !== undefined) {
    update.customFields = sanitizeCustomFields(body.customFields);
  }

  const updated = await Medicine.findOneAndUpdate(
    { _id: medId, pharmacyId: id },
    { $set: update },
    { returnDocument: "after" }
  ).lean();

  if (!updated) {
    return NextResponse.json({ error: "Medicine not found" }, { status: 404 });
  }

  const now = new Date();
  const pharmacyDoc = await Pharmacy.findByIdAndUpdate(
    id,
    { $set: { lastStockUpdatedAt: now } },
    { returnDocument: "before" }
  )
    .select("slug customDomain")
    .lean();

  const changes: string[] = [];
  if (update.quantity !== undefined && update.quantity !== existing.quantity) {
    changes.push(`qty ${existing.quantity ?? 0} → ${update.quantity}`);
  }
  if (
    update.stockStatus !== undefined &&
    update.stockStatus !== existing.stockStatus
  ) {
    changes.push(`status ${existing.stockStatus} → ${update.stockStatus}`);
  }
  for (const field of [
    "brandName",
    "genericSalt",
    "manufacturer",
    "packSize",
    "category",
    "mrp",
    "ptr",
    "ptc",
    "customFields",
  ] as const) {
    if (update[field] !== undefined) {
      const prevVal = existing[field as keyof typeof existing];
      const nextVal = update[field];
      if (JSON.stringify(prevVal ?? null) !== JSON.stringify(nextVal ?? null)) {
        changes.push(field);
      }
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

  await invalidatePharmacyCache({
    pharmacyId: id,
    slug: pharmacyDoc?.slug,
    customDomain: pharmacyDoc?.customDomain,
  });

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
  const pharmacyDoc = await Pharmacy.findByIdAndUpdate(
    id,
    { $set: { lastStockUpdatedAt: now } },
    { returnDocument: "before" }
  )
    .select("slug customDomain")
    .lean();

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

  await invalidatePharmacyCache({
    pharmacyId: id,
    slug: pharmacyDoc?.slug,
    customDomain: pharmacyDoc?.customDomain,
  });

  return NextResponse.json({ ok: true, lastStockUpdatedAt: now.toISOString() });
}
