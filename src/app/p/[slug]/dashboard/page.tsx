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
  resolvePharmacyBySlug,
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

async function PreviewDashboardContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const pharmacyDoc = await resolvePharmacyBySlug(slug);
  if (!pharmacyDoc) {
    notFound();
  }

  const pharmacy = serializePharmacy(pharmacyDoc);
  const session = await getSession();

  if (!session && (await hasValidRefreshCookie())) {
    redirect(`/api/auth/refresh?next=/p/${pharmacy.slug}/dashboard`);
  }

  if (!canAccessPharmacy(session, pharmacy._id)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
        <LoginForm
          title={`${pharmacy.name} — Owner Login`}
          subtitle={`Sign in to update weekly stock & print QR standee (${pharmacy.district}, UP)`}
          pharmacyId={pharmacy._id}
          redirectTo={`/p/${pharmacy.slug}/dashboard`}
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
      publicHref={`/p/${pharmacy.slug}`}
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

export default function PreviewPharmacyDashboardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<PharmacyDashboardLoadingSkeleton />}>
      <PreviewDashboardContent params={params} />
    </Suspense>
  );
}
