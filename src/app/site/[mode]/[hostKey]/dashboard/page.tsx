import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import {
  canAccessPharmacy,
  getSession,
  hasValidRefreshCookie,
} from "@/lib/auth";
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
import { getCurrentTimestampMs } from "@/lib/date-format";
import { PharmacyDashboard } from "@/components/PharmacyDashboard";
import { PharmacyDashboardLoadingSkeleton } from "@/components/PharmacySkeleton";
import { LoginForm } from "@/components/LoginForm";

async function TenantDashboardContent({
  params,
}: {
  params: Promise<{ mode: string; hostKey: string }>;
}) {
  await connection();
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

  if (!session && (await hasValidRefreshCookie())) {
    redirect("/api/auth/refresh?next=/dashboard");
  }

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
      referenceNowMs={getCurrentTimestampMs()}
    />
  );
}

export default function TenantDashboardPage({
  params,
}: {
  params: Promise<{ mode: string; hostKey: string }>;
}) {
  return (
    <Suspense fallback={<PharmacyDashboardLoadingSkeleton />}>
      <TenantDashboardContent params={params} />
    </Suspense>
  );
}
