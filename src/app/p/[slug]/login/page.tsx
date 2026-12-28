import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import {
  canAccessPharmacy,
  getSession,
  hasValidRefreshCookie,
} from "@/lib/auth";
import { resolvePharmacyBySlug } from "@/lib/tenant";
import { LoginForm } from "@/components/LoginForm";

async function PreviewLoginContent({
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

  const session = await getSession();
  if (!session && (await hasValidRefreshCookie())) {
    redirect(`/api/auth/refresh?next=/p/${pharmacyDoc.slug}/dashboard`);
  }
  if (canAccessPharmacy(session, pharmacyDoc._id.toString())) {
    redirect(`/p/${pharmacyDoc.slug}/dashboard`);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <LoginForm
        title={`${pharmacyDoc.name} — Login`}
        subtitle={`Access your independent pharmacy compliance dashboard (${pharmacyDoc.district}, UP)`}
        pharmacyId={pharmacyDoc._id.toString()}
        redirectTo={`/p/${pharmacyDoc.slug}/dashboard`}
      />
    </div>
  );
}

export default function PreviewPharmacyLoginPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-xs font-semibold text-slate-500">
          Loading store login...
        </div>
      }
    >
      <PreviewLoginContent params={params} />
    </Suspense>
  );
}
