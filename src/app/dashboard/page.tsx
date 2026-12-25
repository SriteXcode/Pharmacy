import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";

export const dynamic = "force-dynamic";

export default async function RootDashboardRedirectPage() {
  const session = await getSession();
  if (!session) {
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
}
