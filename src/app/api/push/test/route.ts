import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { canAccessPharmacy, getSession } from "@/lib/auth";
import { Pharmacy } from "@/models/Pharmacy";
import { dispatchPharmacyReminders } from "@/lib/reminders";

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
  return NextResponse.json({ result });
}
