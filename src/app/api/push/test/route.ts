import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { canAccessPharmacy, getSession } from "@/lib/auth";
import { Pharmacy } from "@/models/Pharmacy";
import { dispatchPharmacyReminders } from "@/lib/reminders";
import { recordActivity } from "@/lib/activity";

export async function POST(request: Request) {
  const session = await getSession();
  const body = await request.json();
  const pharmacyId = String(body.pharmacyId || "");

  if (!canAccessPharmacy(session, pharmacyId)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const pharmacy = await Pharmacy.findById(pharmacyId).lean();
  if (!pharmacy) {
    return NextResponse.json({ error: "Pharmacy not found" }, { status: 404 });
  }

  const result = await dispatchPharmacyReminders(pharmacy, { isTest: true });
  await recordActivity({
    pharmacyId,
    actorEmail: session?.email || "owner",
    actorRole: session?.role === "superadmin" ? "superadmin" : "owner",
    category: "reminders",
    action: "TEST_REMINDER_SENT",
    summary: `Sent test reminder (Push: ${result.webPush.sent}, Email: ${result.email.sent})`,
  });
  return NextResponse.json({ result });
}
