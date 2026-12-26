import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { canAccessPharmacy, getSession } from "@/lib/auth";
import { Medicine } from "@/models/Medicine";
import { Pharmacy } from "@/models/Pharmacy";
import { StockUpdateLog } from "@/models/StockUpdateLog";
import { recordActivity } from "@/lib/activity";
import { invalidatePharmacyCache } from "@/lib/cached-data";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeStatus(raw: unknown): "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" {
  const s = String(raw || "IN_STOCK").toUpperCase().trim();
  if (s.includes("OUT") || s === "0" || s === "UNAVAILABLE") return "OUT_OF_STOCK";
  if (s.includes("LOW") || s.includes("LIMITED")) return "LOW_STOCK";
  return "IN_STOCK";
}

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

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const rl = await checkRateLimit({
    namespace: "public_medicines_get",
    identifier: getClientIp(request),
    limit: 120,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl);
  }

  const { id } = await context.params;
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() || "";
  const status = url.searchParams.get("status")?.trim() || "";
  const category = url.searchParams.get("category")?.trim() || "";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const limit = Math.min(
    Math.max(1, Number(url.searchParams.get("limit") || 500) || 500),
    2000
  );
  const skip = (page - 1) * limit;

  await connectDB();

  const filter: Record<string, unknown> = { pharmacyId: id };
  if (status && ["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK"].includes(status)) {
    filter.stockStatus = status;
  }
  if (category && category !== "ALL") {
    filter.category = category;
  }
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [
      { brandName: rx },
      { genericSalt: rx },
      { manufacturer: rx },
      { category: rx },
    ];
  }

  const [medicines, total] = await Promise.all([
    Medicine.find(filter)
      .sort({ brandName: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Medicine.countDocuments(filter),
  ]);

  return NextResponse.json({
    medicines: medicines.map((m) => ({
      ...m,
      _id: m._id.toString(),
      pharmacyId: m.pharmacyId.toString(),
    })),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSession();
  if (!canAccessPharmacy(session, id)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const pharmacy = await Pharmacy.findById(id);
  if (!pharmacy) {
    return NextResponse.json({ error: "Pharmacy not found" }, { status: 404 });
  }

  const body = await request.json();

  // Bulk CSV/Excel import
  if (Array.isArray(body.items)) {
    const mode = body.mode === "append" ? "append" : "replace";
    const docs = body.items
      .map((item: Record<string, unknown>) => ({
        pharmacyId: pharmacy._id,
        brandName: String(item.brandName || "").trim(),
        genericSalt: String(item.genericSalt || "").trim(),
        manufacturer: String(item.manufacturer || "").trim(),
        packSize: String(item.packSize || "").trim(),
        category: String(item.category || "General").trim(),
        stockStatus: normalizeStatus(item.stockStatus),
        quantity: Number(item.quantity || 0) || 0,
        ptr: toNullableNumber(item.ptr),
        ptc: toNullableNumber(item.ptc),
        mrp: toNullableNumber(item.mrp),
        customFields: sanitizeCustomFields(item.customFields),
      }))
      .filter((d: { brandName: string }) => d.brandName.length > 0);

    if (docs.length === 0) {
      return NextResponse.json(
        { error: "No valid medicine rows found. Brand Name is required." },
        { status: 400 }
      );
    }

    if (mode === "replace") {
      await Medicine.deleteMany({ pharmacyId: pharmacy._id });
    }
    await Medicine.insertMany(docs);

    const now = new Date();
    pharmacy.lastStockUpdatedAt = now;
    await pharmacy.save();

    await StockUpdateLog.create({
      pharmacyId: pharmacy._id,
      updatedBy: session?.email || "owner",
      itemCount: docs.length,
      source: "csv",
      notes: mode === "replace" ? "Full weekly stock replacement" : "Appended stock items",
    });

    await recordActivity({
      pharmacyId: id,
      actorEmail: session?.email || "owner",
      actorRole: session?.role === "superadmin" ? "superadmin" : "owner",
      category: "stock",
      action: "STOCK_BULK_IMPORT",
      summary: `Published ${docs.length} medicines via Excel/CSV (${mode === "replace" ? "full replace" : "append"})`,
      details: { itemCount: docs.length, mode },
    });

    await invalidatePharmacyCache({
      pharmacyId: id,
      slug: pharmacy.slug,
      customDomain: pharmacy.customDomain,
    });

    return NextResponse.json({
      ok: true,
      insertedCount: docs.length,
      lastStockUpdatedAt: now.toISOString(),
    });
  }

  // Single medicine add
  const brandName = String(body.brandName || "").trim();
  if (!brandName) {
    return NextResponse.json(
      { error: "Brand name is required." },
      { status: 400 }
    );
  }

  const created = await Medicine.create({
    pharmacyId: pharmacy._id,
    brandName,
    genericSalt: String(body.genericSalt || "").trim(),
    manufacturer: String(body.manufacturer || "").trim(),
    packSize: String(body.packSize || "").trim(),
    category: String(body.category || "General").trim(),
    stockStatus: normalizeStatus(body.stockStatus),
    quantity: Number(body.quantity || 0) || 0,
    ptr: toNullableNumber(body.ptr),
    ptc: toNullableNumber(body.ptc),
    mrp: toNullableNumber(body.mrp),
    customFields: sanitizeCustomFields(body.customFields),
  });

  const now = new Date();
  pharmacy.lastStockUpdatedAt = now;
  await pharmacy.save();

  const count = await Medicine.countDocuments({ pharmacyId: pharmacy._id });
  await StockUpdateLog.create({
    pharmacyId: pharmacy._id,
    updatedBy: session?.email || "owner",
    itemCount: count,
    source: "manual",
    notes: `Added ${brandName}`,
  });

  await recordActivity({
    pharmacyId: id,
    actorEmail: session?.email || "owner",
    actorRole: session?.role === "superadmin" ? "superadmin" : "owner",
    category: "stock",
    action: "MEDICINE_ADDED",
    summary: `Added medicine "${brandName}" (Qty: ${created.quantity ?? 0}, Status: ${created.stockStatus})`,
    details: {
      brandName,
      quantity: created.quantity ?? 0,
      stockStatus: created.stockStatus,
      mrp: created.mrp ?? null,
    },
  });

  await invalidatePharmacyCache({
    pharmacyId: id,
    slug: pharmacy.slug,
    customDomain: pharmacy.customDomain,
  });

  return NextResponse.json(
    {
      medicine: {
        ...created.toObject(),
        _id: created._id.toString(),
        pharmacyId: created.pharmacyId.toString(),
      },
      lastStockUpdatedAt: now.toISOString(),
    },
    { status: 201 }
  );
}
