import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { ensureDefaultPlans, PlanConfig, serializePlan } from "@/models/PlanConfig";
import { invalidatePlansCache } from "@/lib/cached-data";
import type { PlanTierKey } from "@/lib/plans";

const VALID_TIERS = new Set<PlanTierKey>([
  "retail_basic",
  "retail_pro",
  "hospital_pro",
]);

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const plans = await ensureDefaultPlans();
  return NextResponse.json({ plans });
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "superadmin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const tier = String(body.tier || "") as PlanTierKey;
    if (!VALID_TIERS.has(tier)) {
      return NextResponse.json({ error: "Invalid plan tier." }, { status: 400 });
    }

    await connectDB();
    await ensureDefaultPlans();

    const update: Record<string, unknown> = {};
    if (typeof body.name === "string" && body.name.trim()) {
      update.name = body.name.trim();
    }
    if (body.priceInr !== undefined && Number.isFinite(Number(body.priceInr))) {
      update.priceInr = Math.max(0, Math.round(Number(body.priceInr)));
    }
    if (typeof body.billingCycle === "string" && body.billingCycle.trim()) {
      update.billingCycle = body.billingCycle.trim();
    }
    if (typeof body.tagline === "string") {
      update.tagline = body.tagline.trim();
    }
    if (typeof body.recommendedFor === "string") {
      update.recommendedFor = body.recommendedFor.trim();
    }
    if (typeof body.isPopular === "boolean") {
      update.isPopular = body.isPopular;
    }
    if (Array.isArray(body.highlights)) {
      update.highlights = body.highlights
        .map((h: unknown) => String(h || "").trim())
        .filter(Boolean);
    }
    if (body.features && typeof body.features === "object") {
      const f = body.features as Record<string, unknown>;
      update.features = {
        customDomain: Boolean(f.customDomain),
        documentVault: Boolean(f.documentVault),
        customMedicineFields: Boolean(f.customMedicineFields),
        teamAccess: Boolean(f.teamAccess),
        whatsappReminders: Boolean(f.whatsappReminders),
        presetThemes: Boolean(f.presetThemes),
        customPalette: Boolean(f.customPalette),
        hospitalMode: Boolean(f.hospitalMode),
      };
    }

    const updated = await PlanConfig.findOneAndUpdate(
      { tier },
      { $set: update },
      { returnDocument: "after" }
    );

    if (!updated) {
      return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    }

    await invalidatePlansCache();
    const plans = await ensureDefaultPlans();
    return NextResponse.json({
      plan: serializePlan(updated.toObject()),
      plans,
    });
  } catch (err) {
    console.error("PATCH /api/admin/plans error:", err);
    return NextResponse.json(
      { error: "Could not update plan configuration." },
      { status: 500 }
    );
  }
}
