import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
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
  const pharmacies = await Pharmacy.find()
    .sort({ createdAt: -1 })
    .lean<PharmacyDocument[]>();
  const medCounts = await Medicine.aggregate([
    { $group: { _id: "$pharmacyId", count: { $sum: 1 } } },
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

  return <SuperAdminConsole initialPharmacies={rows} />;
}
