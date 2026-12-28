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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; userId: string }> }
) {
  const { id, userId } = await context.params;
  const session = await getSession();
  if (!canManagePharmacyUsers(session, id)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  await connectDB();

  const pharmacy = await Pharmacy.findById(id).lean<PharmacyDocument>();
  if (pharmacy) {
    const guard = await assertPharmacyFeature(
      pharmacy,
      "teamAccess",
      session?.role === "superadmin"
    );
    if (!guard.allowed) {
      return NextResponse.json({ error: guard.reason }, { status: 403 });
    }
  }

  const target = await User.findOne({ _id: userId, pharmacyId: id }).lean<UserDocument>();
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (userId === session?.userId && body.isActive === false) {
    return NextResponse.json(
      { error: "You cannot disable your own active account." },
      { status: 400 }
    );
  }
  if (userId === session?.userId && body.role === "staff") {
    return NextResponse.json(
      { error: "You cannot demote your own owner role." },
      { status: 400 }
    );
  }

  const update: Record<string, unknown> = {};
  const changes: string[] = [];

  if (typeof body.isActive === "boolean" && body.isActive !== target.isActive) {
    update.isActive = body.isActive;
    changes.push(body.isActive ? "enabled access" : "disabled access");
  }
  if (body.role === "owner" || body.role === "staff") {
    if (body.role !== target.role) {
      update.role = body.role;
      changes.push(`role → ${body.role}`);
    }
    if (body.role === "owner") {
      update.accessLevel = "admin";
    }
  }
  if (
    body.accessLevel === "admin" ||
    body.accessLevel === "stock_only"
  ) {
    const effectiveRole = (update.role || target.role) as string;
    const nextLevel = effectiveRole === "owner" ? "admin" : body.accessLevel;
    if (nextLevel !== target.accessLevel) {
      update.accessLevel = nextLevel;
      changes.push(`permission → ${nextLevel}`);
    }
  }
  if (typeof body.newPassword === "string" && body.newPassword.length >= 6) {
    update.passwordHash = await hashPassword(body.newPassword);
    changes.push("password reset");
  }

  const updated = await User.findOneAndUpdate(
    { _id: userId, pharmacyId: id },
    { $set: update },
    { returnDocument: "after" }
  ).lean<UserDocument>();

  if (!updated) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (changes.length > 0) {
    await recordActivity({
      pharmacyId: id,
      actorEmail: session?.email || "owner",
      actorRole: session?.role === "superadmin" ? "superadmin" : "owner",
      category: "users",
      action: "USER_ACCESS_UPDATED",
      summary: `Updated access for ${updated.name} (${updated.email}): ${changes.join(", ")}`,
    });
  }

  return NextResponse.json({
    user: {
      _id: updated._id.toString(),
      name: updated.name,
      email: updated.email,
      role: updated.role === "staff" ? "staff" : "owner",
      accessLevel: updated.accessLevel === "stock_only" ? "stock_only" : "admin",
      isActive: updated.isActive !== false,
      createdBy: updated.createdBy || "",
      createdAt: new Date(updated.createdAt).toISOString(),
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; userId: string }> }
) {
  const { id, userId } = await context.params;
  const session = await getSession();
  if (!canManagePharmacyUsers(session, id)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (userId === session?.userId) {
    return NextResponse.json(
      { error: "You cannot delete your own account." },
      { status: 400 }
    );
  }

  await connectDB();
  const pharmacy = await Pharmacy.findById(id).lean<PharmacyDocument>();
  if (pharmacy) {
    const guard = await assertPharmacyFeature(
      pharmacy,
      "teamAccess",
      session?.role === "superadmin"
    );
    if (!guard.allowed) {
      return NextResponse.json({ error: guard.reason }, { status: 403 });
    }
  }
  const target = await User.findOne({ _id: userId, pharmacyId: id }).lean<UserDocument>();
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  await User.deleteOne({ _id: userId, pharmacyId: id });

  await recordActivity({
    pharmacyId: id,
    actorEmail: session?.email || "owner",
    actorRole: session?.role === "superadmin" ? "superadmin" : "owner",
    category: "users",
    action: "USER_REMOVED",
    summary: `Removed store access for ${target.name} (${target.email})`,
  });

  return NextResponse.json({ ok: true });
}
