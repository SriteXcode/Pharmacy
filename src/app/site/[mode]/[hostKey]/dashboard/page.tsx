import { notFound } from "next/navigation";
import { canAccessPharmacy, getSession } from "@/lib/auth";
import {
  getPharmacyPreviewUrl,
  getPharmacyPublicUrl,
  resolvePharmacyByHost,
} from "@/lib/tenant";
import {
  loadPharmacyInventoryAndLogs,
  serializePharmacy,
} from "@/lib/serializers";
import { resolvePharmacyPlanConfig } from "@/lib/plan-guard";
import { PharmacyDashboard } from "@/components/PharmacyDashboard";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function TenantDashboardPage({
  params,
}: {
  params: Promise<{ mode: string; hostKey: string }>;
}) {
  const { mode, hostKey } = await params;
  if (mode !== "sub" && mode !== "domain") {
    notFound();
  }

  const pharmacyDoc = await resolvePharmacyByHost(mode, hostKey);
  if (!pharmacyDoc) {
    notFound();
  }

  const pharmacy = serializePharmacy(pharmacyDoc);
  const session = await getSession();

  if (!canAccessPharmacy(session, pharmacy._id)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
        <LoginForm
          title={`${pharmacy.name} — Owner Login`}
          subtitle={`Independent store dashboard (${pharmacy.district}, UP)`}
          pharmacyId={pharmacy._id}
          redirectTo="/dashboard"
        />
      </div>
    );
  }

  const [{ medicines, logs, activities }, { activePlan, allPlans }] =
    await Promise.all([
      loadPharmacyInventoryAndLogs(pharmacy._id),
      resolvePharmacyPlanConfig(pharmacy),
    ]);

  return (
    <PharmacyDashboard
      initialPharmacy={pharmacy}
      initialMedicines={medicines}
      initialLogs={logs}
      initialActivities={activities}
      activePlan={activePlan}
      allPlans={allPlans}
      officialUrl={getPharmacyPublicUrl(pharmacy)}
      previewUrl={getPharmacyPreviewUrl(pharmacy.slug)}
      publicHref="/"
      isSuperAdmin={session?.role === "superadmin"}
      currentUserId={session?.userId || ""}
      currentUserName={session?.name || ""}
      currentUserEmail={session?.email || ""}
      currentUserRole={session?.role || "owner"}
      currentAccessLevel={session?.accessLevel || "admin"}
    />
  );
}
