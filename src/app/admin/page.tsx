import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, hasValidRefreshCookie } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
import {
  CustomThemePreset,
  type CustomThemePresetDocument,
} from "@/models/CustomThemePreset";
import { ensureDefaultPlans } from "@/models/PlanConfig";
import { ensurePricingDisplaySettings } from "@/models/PricingDisplayConfig";
import {
  OnboardingLead,
  type OnboardingLeadDocument,
} from "@/models/OnboardingLead";
import { Review, type ReviewDocument } from "@/models/Review";
import { Medicine } from "@/models/Medicine";
import { getComplianceStatus, getPharmacyPublicUrl } from "@/lib/tenant";
import { serializePharmacy } from "@/lib/serializers";
import {
  SuperAdminConsole,
  type AdminPharmacyRow,
} from "@/components/SuperAdminConsole";

async function AdminContent() {
  const session = await getSession();
  if (!session) {
    if (await hasValidRefreshCookie()) {
      redirect("/api/auth/refresh?next=/admin");
    }
    redirect("/login");
  }
  if (session.role !== "superadmin") {
    redirect("/login");
  }

  await connectDB();
  const [pharmacies, presets, medCounts, plans, pricingDisplaySettings, leads, reviews] =
    await Promise.all([
      Pharmacy.find().sort({ createdAt: -1 }).lean<PharmacyDocument[]>(),
      CustomThemePreset.find()
        .sort({ createdAt: -1 })
        .lean<CustomThemePresetDocument[]>(),
      Medicine.aggregate([
        { $group: { _id: "$pharmacyId", count: { $sum: 1 } } },
      ]),
      ensureDefaultPlans(),
      ensurePricingDisplaySettings(),
      OnboardingLead.find()
        .sort({ createdAt: -1 })
        .limit(100)
        .lean<OnboardingLeadDocument[]>(),
      Review.find()
        .sort({ createdAt: -1 })
        .limit(150)
        .lean<ReviewDocument[]>(),
    ]);
  const countMap = new Map(
    medCounts.map((m: { _id: unknown; count: number }) => [String(m._id), m.count])
  );
  const pharmacyNameMap = new Map(
    pharmacies.map((p) => [p._id.toString(), p.name])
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

  const serializedReviews = reviews.map((r) => ({
    _id: r._id.toString(),
    pharmacyId: r.pharmacyId ? r.pharmacyId.toString() : null,
    pharmacyName: r.pharmacyId
      ? pharmacyNameMap.get(r.pharmacyId.toString())
      : undefined,
    reviewerName: r.reviewerName,
    reviewerSubtitle: r.reviewerSubtitle || "",
    rating: Number(r.rating) || 5,
    comment: r.comment,
    status: r.status,
    createdAt: r.createdAt
      ? new Date(r.createdAt).toISOString()
      : new Date().toISOString(),
  }));

  return (
    <SuperAdminConsole
      initialPharmacies={rows}
      initialPresets={savedPresets}
      initialPlans={plans}
      initialPricingDisplaySettings={pricingDisplaySettings}
      initialLeads={serializedLeads}
      initialReviews={serializedReviews}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-xs font-semibold text-slate-500">
          Loading Super-Admin Console...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
