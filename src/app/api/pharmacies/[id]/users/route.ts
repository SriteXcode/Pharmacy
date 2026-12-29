import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import {
  canManagePharmacyUsers,
  getSession,
  hashPassword,
} from "@/lib/auth";
import { User, type UserDocument } from "@/models/User";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
import { recordActivity } from "@/lib/activity";
import { assertPharmacyFeature } from "@/lib/plan-guard";
import { getPharmacyPublicUrl } from "@/lib/tenant";
import { sendWelcomeRegistrationEmail } from "@/lib/mailer";
import type { StoreUserDTO } from "@/types/pharmacy";

function serializeStoreUser(u: UserDocument): StoreUserDTO {
  return {
    _id: u._id.toString(),
    name: u.name,
    email: u.email,
    role: u.role === "staff" ? "staff" : "owner",
    accessLevel: u.accessLevel === "stock_only" ? "stock_only" : "admin",
    isActive: u.isActive !== false,
    createdBy: u.createdBy || "",
    createdAt: u.createdAt
      ? new Date(u.createdAt).toISOString()
      : new Date().toISOString(),
  };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getSession();
    if (!canManagePharmacyUsers(session, id)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const pharmacy = await Pharmacy.findById(id).lean<PharmacyDocument>();
    if (!pharmacy) {
      return NextResponse.json({ error: "Pharmacy not found" }, { status: 404 });
    }

    const guard = await assertPharmacyFeature(
      pharmacy,
      "teamAccess",
      session?.role === "superadmin"
    );
    if (!guard.allowed) {
      return NextResponse.json({ error: guard.reason }, { status: 403 });
    }

    const users = await User.find({
      pharmacyId: id,
      role: { $in: ["owner", "staff"] },
    })
      .sort({ createdAt: -1 })
      .lean<UserDocument[]>();

    return NextResponse.json({
      users: users.map(serializeStoreUser),
    });
  } catch (err) {
    console.error("GET store users failed:", err);
    return NextResponse.json(
      { error: "Failed to load store users." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getSession();
    if (!canManagePharmacyUsers(session, id)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").toLowerCase().trim();
    const password = String(body.password || "");
    const role = body.role === "owner" ? "owner" : "staff";
    const accessLevel =
      role === "owner"
        ? "admin"
        : body.accessLevel === "stock_only"
          ? "stock_only"
          : "admin";

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: "Name, valid email, and password (min 6 chars) are required." },
        { status: 400 }
      );
    }

    await connectDB();
    const pharmacy = await Pharmacy.findById(id).lean<PharmacyDocument>();
    if (!pharmacy) {
      return NextResponse.json({ error: "Pharmacy not found" }, { status: 404 });
    }

    const guard = await assertPharmacyFeature(
      pharmacy,
      "teamAccess",
      session?.role === "superadmin"
    );
    if (!guard.allowed) {
      return NextResponse.json({ error: guard.reason }, { status: 403 });
    }

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return NextResponse.json(
        { error: `An account with email "${email}" already exists.` },
        { status: 409 }
      );
    }

    const created = await User.create({
      name,
      email,
      passwordHash: await hashPassword(password),
      role,
      accessLevel,
      isActive: true,
      createdBy: session?.email || "owner",
      pharmacyId: id,
    });

    await recordActivity({
      pharmacyId: id,
      actorEmail: session?.email || "owner",
      actorRole: session?.role === "superadmin" ? "superadmin" : "owner",
      category: "users",
      action: "USER_ADDED",
      summary: `Added ${role === "owner" ? "Co-Admin (Owner)" : "Staff"} access for ${name} (${email}, ${accessLevel === "stock_only" ? "Stock & QR Only" : "Full Store Access"})`,
      details: { userId: created._id.toString(), email, role, accessLevel },
    });

    const publicUrl = getPharmacyPublicUrl(pharmacy);
    const welcomeRes = await sendWelcomeRegistrationEmail({
      to: email,
      recipientName: name,
      storeName: pharmacy.name,
      publicUrl,
      dashboardUrl: `${publicUrl}/dashboard`,
      loginEmail: email,
      password,
      roleLabel:
        role === "owner"
          ? "Store Admin (Owner)"
          : accessLevel === "stock_only"
            ? "Store Staff (Stock & QR Only)"
            : "Store Staff (Full Store Access)",
    });

    return NextResponse.json(
      {
        user: serializeStoreUser(created.toObject() as UserDocument),
        welcomeEmailSent: welcomeRes.sent,
        welcomeEmailNote: welcomeRes.skippedReason,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST store user failed:", err);
    const message =
      err instanceof Error ? err.message : "Could not add store user.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
