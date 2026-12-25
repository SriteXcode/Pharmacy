import { notFound, redirect } from "next/navigation";
import { canAccessPharmacy, getSession } from "@/lib/auth";
import { resolvePharmacyByHost } from "@/lib/tenant";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function TenantLoginPage({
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

  const session = await getSession();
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
