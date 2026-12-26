import { connectDB } from "@/lib/db";
import { Medicine, type MedicineDocument } from "@/models/Medicine";
import type { PharmacyDocument } from "@/models/Pharmacy";
import { StockUpdateLog, type StockUpdateLogDocument } from "@/models/StockUpdateLog";
import { ActivityLog, type ActivityLogDocument } from "@/models/ActivityLog";
import type {
  ActivityLogDTO,
  MedicineDTO,
  PharmacyDTO,
  StockLogDTO,
} from "@/types/pharmacy";
import { normalizeDisplayImageUrl } from "@/lib/media-url";

export function serializePharmacy(doc: PharmacyDocument): PharmacyDTO {
  return {
    _id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    customDomain: doc.customDomain || undefined,
    storeType: doc.storeType,
    isActive: doc.isActive,
    planTier:
      (doc.planTier as PharmacyDTO["planTier"]) ||
      (doc.storeType === "hospital" ? "hospital_pro" : "retail_basic"),
    planStatus: (doc.planStatus as PharmacyDTO["planStatus"]) || "active",
    planValidUpto: doc.planValidUpto || "",
    planNotes: doc.planNotes || "",
    themeColor: doc.themeColor || "#84D83B",
    themePreset:
      (doc.themePreset as PharmacyDTO["themePreset"]) || "lime",
    layoutVariant:
      (doc.layoutVariant as PharmacyDTO["layoutVariant"]) || "modern-cards",
    customPalette: doc.customPalette
      ? {
          heroFrom: doc.customPalette.heroFrom || "#A7EC68",
          heroTo: doc.customPalette.heroTo || "#84D83B",
          heroText: doc.customPalette.heroText || "#0D2709",
          darkAccent: doc.customPalette.darkAccent || "#143310",
          softBg: doc.customPalette.softBg || "#F7FEE7",
          softBorder: doc.customPalette.softBorder || "#BBF7D0",
          badgeText: doc.customPalette.badgeText || "#15803D",
        }
      : null,
    logoUrl: normalizeDisplayImageUrl(doc.logoUrl || ""),
    tagline: doc.tagline || "",
    proprietorName: doc.proprietorName,
    address: doc.address,
    district: doc.district,
    pincode: doc.pincode || "",
    phone: doc.phone,
    email: doc.email,
    googleMapsUrl: doc.googleMapsUrl || "",
    licences: (doc.licences || []).map((l) => ({
      _id: l._id ? l._id.toString() : undefined,
      formType: l.formType,
      licenceNumber: l.licenceNumber,
      validFrom: l.validFrom || "",
      validUpto: l.validUpto,
      documentUrl: l.documentUrl || "",
    })),
    pharmacists: (doc.pharmacists || []).map((p) => ({
      _id: p._id ? p._id.toString() : undefined,
      fullName: p.fullName,
      qualification: p.qualification,
      uppcRegNumber: p.uppcRegNumber,
      dutyTimings: p.dutyTimings || "09:00 AM - 09:00 PM",
      isOnDuty: Boolean(p.isOnDuty),
      photoUrl: normalizeDisplayImageUrl(p.photoUrl || ""),
      certificateUrl: p.certificateUrl || "",
    })),
    documents: (doc.documents || []).map((d) => ({
      _id: d._id ? d._id.toString() : undefined,
      title: d.title,
      category: d.category,
      fileUrl: d.fileUrl,
      fileType: d.fileType === "pdf" ? "pdf" : "image",
      uploadedAt: d.uploadedAt ? new Date(d.uploadedAt).toISOString() : undefined,
    })),
    medicineFields: (doc.medicineFields || []).map((f) => ({
      _id: f._id ? f._id.toString() : undefined,
      key: f.key,
      label: f.label,
      type: f.type === "number" || f.type === "date" ? f.type : "text",
      required: Boolean(f.required),
      showOnPublic: f.showOnPublic !== false,
    })),
    lastStockUpdatedAt: doc.lastStockUpdatedAt
      ? new Date(doc.lastStockUpdatedAt).toISOString()
      : null,
    reminderWhatsappNumber: doc.reminderWhatsappNumber || "",
    reminderEmail: doc.reminderEmail || "",
    lastReminderSentAt: doc.lastReminderSentAt
      ? new Date(doc.lastReminderSentAt).toISOString()
      : null,
  };
}

export function serializeMedicine(doc: MedicineDocument): MedicineDTO {
  return {
    _id: doc._id.toString(),
    pharmacyId: doc.pharmacyId.toString(),
    brandName: doc.brandName,
    genericSalt: doc.genericSalt || "",
    manufacturer: doc.manufacturer || "",
    packSize: doc.packSize || "",
    category: doc.category || "General",
    stockStatus: doc.stockStatus,
    quantity: doc.quantity ?? 0,
    ptr: doc.ptr ?? null,
    ptc: doc.ptc ?? null,
    mrp: doc.mrp ?? null,
    customFields:
      doc.customFields && typeof doc.customFields === "object"
        ? (doc.customFields as Record<string, string>)
        : {},
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
  };
}

export function serializeStockLog(doc: StockUpdateLogDocument): StockLogDTO {
  return {
    _id: doc._id.toString(),
    updatedBy: doc.updatedBy,
    itemCount: doc.itemCount,
    source: doc.source,
    notes: doc.notes || "",
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

export function serializeActivityLog(doc: ActivityLogDocument): ActivityLogDTO {
  return {
    _id: doc._id.toString(),
    pharmacyId: doc.pharmacyId.toString(),
    actorEmail: doc.actorEmail,
    actorRole: doc.actorRole,
    category: doc.category,
    action: doc.action,
    summary: doc.summary,
    details:
      doc.details && typeof doc.details === "object"
        ? (doc.details as Record<string, unknown>)
        : null,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

export async function loadPharmacyInventoryAndLogs(pharmacyId: string) {
  await connectDB();
  const [meds, logs, activities] = await Promise.all([
    Medicine.find({ pharmacyId }).sort({ brandName: 1 }).lean<MedicineDocument[]>(),
    StockUpdateLog.find({ pharmacyId })
      .sort({ createdAt: -1 })
      .limit(15)
      .lean<StockUpdateLogDocument[]>(),
    ActivityLog.find({ pharmacyId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean<ActivityLogDocument[]>(),
  ]);

  return {
    medicines: meds.map(serializeMedicine),
    logs: logs.map(serializeStockLog),
    activities: activities.map(serializeActivityLog),
  };
}

export async function loadPublicPharmacyStockPage(
  pharmacyId: string,
  limit = 8
) {
  await connectDB();
  const [meds, totalMedicines, rawCategories] = await Promise.all([
    Medicine.find({ pharmacyId })
      .sort({ brandName: 1 })
      .limit(limit)
      .lean<MedicineDocument[]>(),
    Medicine.countDocuments({ pharmacyId }),
    Medicine.distinct("category", { pharmacyId }),
  ]);

  const categories = (rawCategories as string[])
    .map((c) => (c || "").trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  return {
    medicines: meds.map(serializeMedicine),
    totalMedicines,
    categories,
  };
}
