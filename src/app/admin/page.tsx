import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
import {
  CustomThemePreset,
  type CustomThemePresetDocument,
} from "@/models/CustomThemePreset";
import { ensureDefaultPlans } from "@/models/PlanConfig";
import {
  OnboardingLead,
  type OnboardingLeadDocument,
} from "@/models/OnboardingLead";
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
  const [pharmacies, presets, medCounts, plans, leads] = await Promise.all([
    Pharmacy.find().sort({ createdAt: -1 }).lean<PharmacyDocument[]>(),
    CustomThemePreset.find()
      .sort({ createdAt: -1 })
      .lean<CustomThemePresetDocument[]>(),
    Medicine.aggregate([
      { $group: { _id: "$pharmacyId", count: { $sum: 1 } } },
    ]),
    ensureDefaultPlans(),
    OnboardingLead.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean<OnboardingLeadDocument[]>(),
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

  const serializedLeads = leads.map((l) => ({
    _id: l._id.toString(),
    storeName: l.storeName,
    storeType: (l.storeType === "hospital" ? "hospital" : "retail") as
      | "retail"
      | "hospital",
    district: l.district,
    contactName: l.contactName,
    phone: l.phone,
    email: l.email || "",
    plan: (l.plan === "retail_pro" || l.plan === "hospital_pro"
      ? l.plan
      : "retail_basic") as "retail_basic" | "retail_pro" | "hospital_pro",
    requestType: (l.requestType === "onboarding"
      ? "onboarding"
      : "preview") as "preview" | "onboarding",
    notes: l.notes || "",
    status: (l.status === "contacted" ||
    l.status === "trial_launched" ||
    l.status === "onboarded"
      ? l.status
      : "new") as "new" | "contacted" | "trial_launched" | "onboarded",
    linkedPharmacySlug: l.linkedPharmacySlug || "",
    createdAt: l.createdAt
      ? new Date(l.createdAt).toISOString()
      : new Date().toISOString(),
  }));

  return (
    <SuperAdminConsole
      initialPharmacies={rows}
      initialPresets={savedPresets}
      initialPlans={plans}
      initialLeads={serializedLeads}
    />
  );
}
