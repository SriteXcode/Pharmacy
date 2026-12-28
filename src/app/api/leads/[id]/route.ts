import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { OnboardingLead } from "@/models/OnboardingLead";

const VALID_STATUSES = new Set([
  "new",
  "contacted",
  "trial_launched",
  "onboarded",
]);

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

  const update: Record<string, unknown> = {};
  if (typeof body.status === "string" && VALID_STATUSES.has(body.status)) {
    update.status = body.status;
  }
  if (typeof body.linkedPharmacySlug === "string") {
    update.linkedPharmacySlug = body.linkedPharmacySlug.trim();
  }
  if (typeof body.notes === "string") {
    update.notes = body.notes.trim();
  }

  await connectDB();
  const updated = await OnboardingLead.findByIdAndUpdate(
    id,
    { $set: update },
    { returnDocument: "after" }
  ).lean();

  if (!updated) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  return NextResponse.json({
    lead: { ...updated, _id: updated._id.toString() },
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
  await OnboardingLead.deleteOne({ _id: id });
  return NextResponse.json({ ok: true });
}
