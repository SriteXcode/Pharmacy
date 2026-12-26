import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  OnboardingLead,
  type OnboardingLeadDocument,
} from "@/models/OnboardingLead";
import type { OnboardingLeadDTO } from "@/types/pharmacy";

function serializeLead(doc: OnboardingLeadDocument): OnboardingLeadDTO {
  return {
    _id: doc._id.toString(),
    storeName: doc.storeName,
    storeType: doc.storeType === "hospital" ? "hospital" : "retail",
    district: doc.district,
    contactName: doc.contactName,
    phone: doc.phone,
    email: doc.email || "",
    plan:
      doc.plan === "retail_pro" || doc.plan === "hospital_pro"
        ? doc.plan
        : "retail_basic",
    requestType: doc.requestType === "onboarding" ? "onboarding" : "preview",
    notes: doc.notes || "",
    status:
      doc.status === "contacted" ||
      doc.status === "trial_launched" ||
      doc.status === "onboarded"
        ? doc.status
        : "new",
    linkedPharmacySlug: doc.linkedPharmacySlug || "",
    createdAt: doc.createdAt
      ? new Date(doc.createdAt).toISOString()
      : new Date().toISOString(),
  };
}

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const docs = await OnboardingLead.find()
    .sort({ createdAt: -1 })
    .limit(100)
    .lean<OnboardingLeadDocument[]>();

  return NextResponse.json({
    leads: docs.map(serializeLead),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const storeName = String(body.storeName || "").trim();
    const district = String(body.district || "").trim();
    const contactName = String(body.contactName || "").trim();
    const phone = String(body.phone || "").trim();
    const email = String(body.email || "").toLowerCase().trim();
    const storeType = body.storeType === "hospital" ? "hospital" : "retail";
    const plan =
      body.plan === "retail_pro" || body.plan === "hospital_pro"
        ? body.plan
        : "retail_basic";
    const requestType =
      body.requestType === "onboarding" ? "onboarding" : "preview";
    const notes = String(body.notes || "").trim();

    if (!storeName || !district || !contactName || !phone) {
      return NextResponse.json(
        {
          error:
            "Store name, district, contact person, and WhatsApp/phone number are required.",
        },
        { status: 400 }
      );
    }

    await connectDB();
    const created = await OnboardingLead.create({
      storeName,
      storeType,
      district,
      contactName,
      phone,
      email,
      plan,
      requestType,
      notes,
      status: "new",
    });

    return NextResponse.json(
      {
        lead: serializeLead(created.toObject() as OnboardingLeadDocument),
        message:
          "Request received! Our team will contact you shortly and share your private trial subdomain.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/leads error:", err);
    return NextResponse.json(
      { error: "Could not submit your request. Please try again." },
      { status: 500 }
    );
  }
}
