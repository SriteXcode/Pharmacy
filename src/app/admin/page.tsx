import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
import {
  CustomThemePreset,
  type CustomThemePresetDocument,
} from "@/models/CustomThemePreset";
import { Medicine } from "@/models/Medicine";
import { getComplianceStatus, getPharmacyPublicUrl } from "@/lib/tenant";
import { serializePharmacy } from "@/lib/serializers";
import {
  SuperAdminConsole,
  type AdminPharmacyRow,
} from "@/components/SuperAdminConsole";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSession();
  if (!session || session.role !== "superadmin") {
    redirect("/login");
  }

  await connectDB();
  const [pharmacies, presets, medCounts] = await Promise.all([
    Pharmacy.find().sort({ createdAt: -1 }).lean<PharmacyDocument[]>(),
    CustomThemePreset.find()
      .sort({ createdAt: -1 })
      .lean<CustomThemePresetDocument[]>(),
    Medicine.aggregate([
      { $group: { _id: "$pharmacyId", count: { $sum: 1 } } },
    ]),
  ]);
  const countMap = new Map(
    medCounts.map((m: { _id: unknown; count: number }) => [String(m._id), m.count])
  );

  const rows: AdminPharmacyRow[] = pharmacies.map((p) => ({
    ...serializePharmacy(p),
    medicineCount: countMap.get(p._id.toString()) ?? 0,
    compliance: getComplianceStatus(p.lastStockUpdatedAt),
    publicUrl: getPharmacyPublicUrl(p),
  }));

  const savedPresets = presets.map((pr) => ({
    _id: pr._id.toString(),
    name: pr.name,
    layoutVariant: (pr.layoutVariant || "modern-cards") as
      | "modern-cards"
      | "clinical-table"
      | "compact-mobile",
    palette: {
      heroFrom: pr.palette?.heroFrom || "#A7EC68",
      heroTo: pr.palette?.heroTo || "#84D83B",
      heroText: pr.palette?.heroText || "#0D2709",
      darkAccent: pr.palette?.darkAccent || "#143310",
      softBg: pr.palette?.softBg || "#F7FEE7",
      softBorder: pr.palette?.softBorder || "#BBF7D0",
      badgeText: pr.palette?.badgeText || "#15803D",
    },
  }));

  return (
    <SuperAdminConsole
      initialPharmacies={rows}
      initialPresets={savedPresets}
    />
  );
}
