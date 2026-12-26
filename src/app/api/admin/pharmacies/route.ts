import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession, hashPassword } from "@/lib/auth";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
import { User } from "@/models/User";
import { Medicine } from "@/models/Medicine";
import { getComplianceStatus, getPharmacyPublicUrl } from "@/lib/tenant";
import { serializePharmacy } from "@/lib/serializers";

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

    const pharmacy = await Pharmacy.create({
      name,
      slug,
      ...(customDomain ? { customDomain } : {}),
      storeType,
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
      licences: Array.isArray(body.licences) ? body.licences : [],
      pharmacists: Array.isArray(body.pharmacists) ? body.pharmacists : [],
    });

    await User.create({
      name: pharmacy.proprietorName || pharmacy.name,
      email: ownerEmail,
      passwordHash: await hashPassword(ownerPassword),
      role: "owner",
      pharmacyId: pharmacy._id,
    });

    return NextResponse.json(
      {
        pharmacy: {
          ...pharmacy.toObject(),
          _id: pharmacy._id.toString(),
          publicUrl: getPharmacyPublicUrl(pharmacy),
        },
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
