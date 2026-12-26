import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, hasValidRefreshCookie } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";

async function LoginContent() {
  const session = await getSession();
  if (!session && (await hasValidRefreshCookie())) {
    redirect("/api/auth/refresh?next=/dashboard");
  }
  if (session?.role === "superadmin") {
    redirect("/admin");
  }
  if (session?.pharmacyId) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <LoginForm />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-xs font-semibold text-slate-500">
          Loading login...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
