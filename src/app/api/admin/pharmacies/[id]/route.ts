import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession, hashPassword } from "@/lib/auth";
import { Pharmacy } from "@/models/Pharmacy";
import { User } from "@/models/User";
import { Medicine } from "@/models/Medicine";
import { PushSubscription } from "@/models/PushSubscription";
import { StockUpdateLog } from "@/models/StockUpdateLog";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();

  await connectDB();
  const update: Record<string, unknown> = {};

  if (body.storeType === "retail" || body.storeType === "hospital") {
    update.storeType = body.storeType;
  }
  if (typeof body.isActive === "boolean") {
    update.isActive = body.isActive;
  }
  if (typeof body.slug === "string" && body.slug.trim()) {
    update.slug = body.slug
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  }
  if (body.customDomain !== undefined) {
    const clean = String(body.customDomain || "")
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/.*$/, "")
      .trim();
    if (clean) {
      update.customDomain = clean;
    } else {
      await Pharmacy.updateOne({ _id: id }, { $unset: { customDomain: "" } });
    }
  }
  if (typeof body.themeColor === "string") {
    update.themeColor = body.themeColor;
  }

  const updated = await Pharmacy.findByIdAndUpdate(
    id,
    { $set: update },
    { new: true }
  ).lean();

  if (!updated) {
    return NextResponse.json({ error: "Pharmacy not found" }, { status: 404 });
  }

  if (typeof body.newOwnerPassword === "string" && body.newOwnerPassword.length >= 6) {
    await User.updateMany(
      { pharmacyId: id, role: "owner" },
      { $set: { passwordHash: await hashPassword(body.newOwnerPassword) } }
    );
  }

  return NextResponse.json({
    pharmacy: { ...updated, _id: updated._id.toString() },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  await connectDB();

  await Promise.all([
    Pharmacy.deleteOne({ _id: id }),
    User.deleteMany({ pharmacyId: id }),
    Medicine.deleteMany({ pharmacyId: id }),
    PushSubscription.deleteMany({ pharmacyId: id }),
    StockUpdateLog.deleteMany({ pharmacyId: id }),
  ]);

  return NextResponse.json({ ok: true });
}
