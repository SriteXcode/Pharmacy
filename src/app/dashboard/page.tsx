import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, hasValidRefreshCookie } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";

async function DashboardRedirectContent() {
  const session = await getSession();
  if (!session) {
    if (await hasValidRefreshCookie()) {
      redirect("/api/auth/refresh?next=/dashboard");
    }
    redirect("/login");
  }
  if (session.role === "superadmin") {
    redirect("/admin");
  }
  if (!session.pharmacyId) {
    redirect("/login");
  }

  await connectDB();
  const pharmacy = await Pharmacy.findById(session.pharmacyId).lean();
  if (!pharmacy) {
    redirect("/login");
  }

  redirect(`/p/${pharmacy.slug}/dashboard`);
  return null;
}

export default function RootDashboardRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-xs font-semibold text-slate-500">
          Opening dashboard...
        </div>
      }
    >
      <DashboardRedirectContent />
    </Suspense>
  );
}
