import { notFound, redirect } from "next/navigation";
import { canAccessPharmacy, getSession } from "@/lib/auth";
import { resolvePharmacyBySlug } from "@/lib/tenant";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function PreviewPharmacyLoginPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const pharmacyDoc = await resolvePharmacyBySlug(slug);
  if (!pharmacyDoc) {
    notFound();
  }

  const session = await getSession();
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
