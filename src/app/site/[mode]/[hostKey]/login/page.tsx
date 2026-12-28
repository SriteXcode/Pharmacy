import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import {
  canAccessPharmacy,
  getSession,
  hasValidRefreshCookie,
} from "@/lib/auth";
import { resolvePharmacyByHost } from "@/lib/tenant";
import { LoginForm } from "@/components/LoginForm";

async function TenantLoginContent({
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

  const session = await getSession();
  if (!session && (await hasValidRefreshCookie())) {
    redirect("/api/auth/refresh?next=/dashboard");
  }
  if (canAccessPharmacy(session, pharmacyDoc._id.toString())) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <LoginForm
        title={`${pharmacyDoc.name} — Login`}
        subtitle="Access your independent pharmacy compliance dashboard"
        pharmacyId={pharmacyDoc._id.toString()}
        redirectTo="/dashboard"
      />
    </div>
  );
}

export default function TenantLoginPage({
  params,
}: {
  params: Promise<{ mode: string; hostKey: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-xs font-semibold text-slate-500">
          Loading store login...
        </div>
      }
    >
      <TenantLoginContent params={params} />
    </Suspense>
  );
}
