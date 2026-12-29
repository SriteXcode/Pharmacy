import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession, hashPassword } from "@/lib/auth";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
import { User } from "@/models/User";
import { Medicine } from "@/models/Medicine";
import { OnboardingLead } from "@/models/OnboardingLead";
import { getComplianceStatus, getPharmacyPublicUrl } from "@/lib/tenant";
import { serializePharmacy } from "@/lib/serializers";
import { invalidatePharmacyCache } from "@/lib/cached-data";
import { sendWelcomeRegistrationEmail } from "@/lib/mailer";
import type { PlanStatusKey, PlanTierKey } from "@/lib/plans";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const pharmacies = await Pharmacy.find()
    .sort({ createdAt: -1 })
    .lean<PharmacyDocument[]>();
  const medCounts = await Medicine.aggregate([
    { $group: { _id: "$pharmacyId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(
    medCounts.map((m: { _id: unknown; count: number }) => [String(m._id), m.count])
  );

  const enriched = pharmacies.map((p) => ({
    ...serializePharmacy(p),
    medicineCount: countMap.get(p._id.toString()) ?? 0,
    compliance: getComplianceStatus(p.lastStockUpdatedAt),
    publicUrl: getPharmacyPublicUrl(p),
  }));

  return NextResponse.json({ pharmacies: enriched });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const name = String(body.name || "").trim();
    const slug = String(body.slug || "")
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
    const customDomain = body.customDomain
      ? String(body.customDomain)
          .toLowerCase()
          .replace(/^https?:\/\//, "")
          .replace(/^www\./, "")
          .replace(/\/.*$/, "")
          .trim()
      : undefined;

    const storeType = body.storeType === "hospital" ? "hospital" : "retail";
    const ownerEmail = String(body.ownerEmail || body.email || "")
      .toLowerCase()
      .trim();
    const ownerPassword = String(body.ownerPassword || "");

    if (!name || !slug || !ownerEmail || !ownerPassword) {
      return NextResponse.json(
        { error: "Name, subdomain slug, owner email, and password are required." },
        { status: 400 }
      );
    }

    await connectDB();
    const existingSlug = await Pharmacy.findOne({ slug });
    if (existingSlug) {
      return NextResponse.json(
        { error: `Subdomain "${slug}" is already taken.` },
        { status: 409 }
      );
    }

    if (customDomain) {
      const existingDomain = await Pharmacy.findOne({ customDomain });
      if (existingDomain) {
        return NextResponse.json(
          { error: `Custom domain "${customDomain}" is already assigned.` },
          { status: 409 }
        );
      }
    }

    const existingUser = await User.findOne({ email: ownerEmail });
    if (existingUser) {
      return NextResponse.json(
        { error: `User with email "${ownerEmail}" already exists.` },
        { status: 409 }
      );
    }

    const validPlanTiers = new Set<PlanTierKey>([
      "retail_basic",
      "retail_pro",
      "hospital_pro",
    ]);
    const validPlanStatuses = new Set<PlanStatusKey>([
      "active",
      "trial",
      "expired",
    ]);
    const rawTier = String(body.planTier || "") as PlanTierKey;
    const planTier: PlanTierKey = validPlanTiers.has(rawTier)
      ? rawTier
      : storeType === "hospital"
        ? "hospital_pro"
        : "retail_basic";
    const rawPlanStatus = String(body.planStatus || "") as PlanStatusKey;
    const planStatus: PlanStatusKey = validPlanStatuses.has(rawPlanStatus)
      ? rawPlanStatus
      : "active";
    const defaultLicences =
      Array.isArray(body.licences) && body.licences.length > 0
        ? body.licences
        : body.seedSampleTrial
          ? [
              {
                formType: "Form 20",
                licenceNumber: `UP-${slug.slice(0, 4).toUpperCase()}-20-1001`,
                validFrom: "",
                validUpto: "31-Dec-2030",
              },
            ]
          : [];
    const defaultPharmacists =
      Array.isArray(body.pharmacists) && body.pharmacists.length > 0
        ? body.pharmacists
        : body.seedSampleTrial
          ? [
              {
                fullName: String(body.proprietorName || "Registered Pharmacist").trim(),
                qualification: "B.Pharm",
                uppcRegNumber: "UPPC-2026-SAMPLE",
                dutyTimings: "09:00 AM - 09:00 PM",
                isOnDuty: true,
                photoUrl: "",
              },
            ]
          : [];

    const pharmacy = await Pharmacy.create({
      name,
      slug,
      ...(customDomain ? { customDomain } : {}),
      storeType,
      planTier,
      planStatus,
      planValidUpto: String(body.planValidUpto || "").trim(),
      planNotes: String(body.planNotes || "").trim(),
      themePreset: body.themePreset || (storeType === "hospital" ? "clinical-blue" : "lime"),
      layoutVariant: body.layoutVariant || (storeType === "hospital" ? "clinical-table" : "modern-cards"),
      ...(body.customPalette ? { customPalette: body.customPalette } : {}),
      themeColor:
        body.themeColor || (storeType === "hospital" ? "#3B82F6" : "#84D83B"),
      proprietorName: String(body.proprietorName || "Proprietor").trim(),
      address: String(body.address || "Uttar Pradesh").trim(),
      district: String(body.district || "Lucknow").trim(),
      pincode: String(body.pincode || "").trim(),
      phone: String(body.phone || "").trim(),
      email: ownerEmail,
      reminderEmail: String(body.reminderEmail || ownerEmail).toLowerCase().trim(),
      reminderWhatsappNumber: String(
        body.reminderWhatsappNumber || body.phone || ""
      ).trim(),
      licences: defaultLicences,
      pharmacists: defaultPharmacists,
      ...(body.seedSampleTrial ? { lastStockUpdatedAt: new Date() } : {}),
    });

    if (body.seedSampleTrial) {
      await Medicine.insertMany([
        {
          pharmacyId: pharmacy._id,
          brandName: "Dolo 650",
          genericSalt: "Paracetamol (650mg)",
          manufacturer: "Micro Labs Ltd",
          packSize: "Strip of 15 tablets",
          category: "Fever & Pain",
          stockStatus: "IN_STOCK",
          quantity: 120,
          ptr: storeType === "hospital" ? 22.8 : null,
          ptc: storeType === "hospital" ? 29.0 : null,
          mrp: 33.76,
        },
        {
          pharmacyId: pharmacy._id,
          brandName: "Augmentin 625 Duo",
          genericSalt: "Amoxycillin (500mg) + Clavulanic Acid (125mg)",
          manufacturer: "GSK Pharmaceuticals",
          packSize: "Strip of 10 tablets",
          category: "Antibiotics",
          stockStatus: "IN_STOCK",
          quantity: 45,
          ptr: storeType === "hospital" ? 142.5 : null,
          ptc: storeType === "hospital" ? 178.0 : null,
          mrp: 201.71,
        },
        {
          pharmacyId: pharmacy._id,
          brandName: "Pan-D",
          genericSalt: "Pantoprazole (40mg) + Domperidone (30mg)",
          manufacturer: "Alkem Laboratories",
          packSize: "Strip of 15 capsules",
          category: "Gastro Care",
          stockStatus: "LOW_STOCK",
          quantity: 12,
          ptr: storeType === "hospital" ? 135.0 : null,
          ptc: storeType === "hospital" ? 168.0 : null,
          mrp: 199.0,
        },
        {
          pharmacyId: pharmacy._id,
          brandName: "Azithral 500",
          genericSalt: "Azithromycin (500mg)",
          manufacturer: "Alembic Pharmaceuticals",
          packSize: "Strip of 5 tablets",
          category: "Antibiotics",
          stockStatus: "IN_STOCK",
          quantity: 60,
          ptr: storeType === "hospital" ? 95.0 : null,
          ptc: storeType === "hospital" ? 115.0 : null,
          mrp: 132.45,
        },
      ]);
    }

    if (body.leadId) {
      await OnboardingLead.findByIdAndUpdate(String(body.leadId), {
        $set: {
          status: planStatus === "trial" ? "trial_launched" : "onboarded",
          linkedPharmacySlug: pharmacy.slug,
        },
      });
    }

    await User.create({
      name: pharmacy.proprietorName || pharmacy.name,
      email: ownerEmail,
      passwordHash: await hashPassword(ownerPassword),
      role: "owner",
      accessLevel: "admin",
      isActive: true,
      createdBy: session.email,
      pharmacyId: pharmacy._id,
    });

    const publicUrl = getPharmacyPublicUrl(pharmacy);
    const welcomeRes = await sendWelcomeRegistrationEmail({
      to: ownerEmail,
      recipientName: pharmacy.proprietorName || pharmacy.name,
      storeName: pharmacy.name,
      publicUrl,
      dashboardUrl: `${publicUrl}/dashboard`,
      loginEmail: ownerEmail,
      password: ownerPassword,
      roleLabel: "Store Owner (Admin)",
      isTrial: planStatus === "trial",
    });

    await invalidatePharmacyCache({
      pharmacyId: pharmacy._id.toString(),
      slug: pharmacy.slug,
      customDomain: pharmacy.customDomain,
    });

    return NextResponse.json(
      {
        pharmacy: {
          ...serializePharmacy(pharmacy.toObject() as PharmacyDocument),
          publicUrl,
        },
        welcomeEmailSent: welcomeRes.sent,
        welcomeEmailNote: welcomeRes.skippedReason,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create pharmacy error:", err);
    return NextResponse.json(
      { error: "Failed to create pharmacy." },
      { status: 500 }
    );
  }
}
