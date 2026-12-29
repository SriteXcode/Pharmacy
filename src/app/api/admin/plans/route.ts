import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { ensureDefaultPlans, PlanConfig, serializePlan } from "@/models/PlanConfig";
import {
  ensurePricingDisplaySettings,
  PricingDisplayConfig,
  serializePricingDisplaySettings,
} from "@/models/PricingDisplayConfig";
import { invalidatePlansCache } from "@/lib/cached-data";
import type { PlanFeatureKey, PlanTierKey } from "@/lib/plans";

const VALID_TIERS = new Set<PlanTierKey>([
  "retail_basic",
  "retail_pro",
  "hospital_pro",
]);

const VALID_FEATURE_KEYS = new Set<PlanFeatureKey>([
  "customDomain",
  "documentVault",
  "customMedicineFields",
  "teamAccess",
  "whatsappReminders",
  "presetThemes",
  "customPalette",
  "hospitalMode",
]);

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [plans, displaySettings] = await Promise.all([
    ensureDefaultPlans(),
    ensurePricingDisplaySettings(),
  ]);
  return NextResponse.json({ plans, displaySettings });
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "superadmin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    await connectDB();

    if (body.displaySettings && typeof body.displaySettings === "object") {
      const ds = body.displaySettings as Record<string, unknown>;
      await ensurePricingDisplaySettings();

      const updateDs: Record<string, unknown> = {};
      if (typeof ds.showSection === "boolean") {
        updateDs.showSection = ds.showSection;
      }
      if (typeof ds.showPricingCards === "boolean") {
        updateDs.showPricingCards = ds.showPricingCards;
      }
      if (typeof ds.showComparisonTable === "boolean") {
        updateDs.showComparisonTable = ds.showComparisonTable;
      }
      if (typeof ds.showCoreRows === "boolean") {
        updateDs.showCoreRows = ds.showCoreRows;
      }
      if (typeof ds.showProRows === "boolean") {
        updateDs.showProRows = ds.showProRows;
      }
      if (typeof ds.showFeatureDescriptions === "boolean") {
        updateDs.showFeatureDescriptions = ds.showFeatureDescriptions;
      }
      if (typeof ds.showTableFooterCta === "boolean") {
        updateDs.showTableFooterCta = ds.showTableFooterCta;
      }
      if (typeof ds.showSetupCharges === "boolean") {
        updateDs.showSetupCharges = ds.showSetupCharges;
      }
      if (typeof ds.sectionBadgeText === "string") {
        updateDs.sectionBadgeText = ds.sectionBadgeText.trim();
      }
      if (typeof ds.sectionTitle === "string") {
        updateDs.sectionTitle = ds.sectionTitle.trim();
      }
      if (typeof ds.sectionSubtitle === "string") {
        updateDs.sectionSubtitle = ds.sectionSubtitle.trim();
      }
      if (typeof ds.tableFeatureHeading === "string") {
        updateDs.tableFeatureHeading = ds.tableFeatureHeading.trim();
      }
      if (Array.isArray(ds.coreFeatures)) {
        updateDs.coreFeatures = ds.coreFeatures
          .map((item, idx) => {
            const obj = item as Record<string, unknown>;
            const label = String(obj?.label || "").trim();
            if (!label) return null;
            return {
              id: String(obj?.id || `core_${idx}_${Date.now()}`).trim(),
              label,
              visible: obj?.visible !== false,
            };
          })
          .filter(Boolean);
      }
      if (Array.isArray(ds.hiddenProFeatureKeys)) {
        updateDs.hiddenProFeatureKeys = ds.hiddenProFeatureKeys
          .map((k) => String(k || "") as PlanFeatureKey)
          .filter((k) => VALID_FEATURE_KEYS.has(k));
      }

      const updatedDs = await PricingDisplayConfig.findOneAndUpdate(
        { configKey: "default" },
        { $set: updateDs },
        { returnDocument: "after", upsert: true }
      );

      await invalidatePlansCache();
      const plans = await ensureDefaultPlans();
      return NextResponse.json({
        plans,
        displaySettings: serializePricingDisplaySettings(updatedDs?.toObject()),
      });
    }

    const tier = String(body.tier || "") as PlanTierKey;
    if (!VALID_TIERS.has(tier)) {
      return NextResponse.json({ error: "Invalid plan tier." }, { status: 400 });
    }

    await ensureDefaultPlans();

    const update: Record<string, unknown> = {};
    if (typeof body.name === "string" && body.name.trim()) {
      update.name = body.name.trim();
    }
    if (
      body.setupFeeInr !== undefined &&
      Number.isFinite(Number(body.setupFeeInr))
    ) {
      update.setupFeeInr = Math.max(0, Math.round(Number(body.setupFeeInr)));
    }
    if (typeof body.setupFeeLabel === "string") {
      update.setupFeeLabel = body.setupFeeLabel.trim();
    }
    if (typeof body.kitBadgeText === "string") {
      update.kitBadgeText = body.kitBadgeText.trim();
    }
    if (typeof body.showKitBadge === "boolean") {
      update.showKitBadge = body.showKitBadge;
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
    if (typeof body.ctaLabel === "string") {
      update.ctaLabel = body.ctaLabel.trim();
    }
    if (typeof body.tableCtaLabel === "string") {
      update.tableCtaLabel = body.tableCtaLabel.trim();
    }
    if (typeof body.tableSetupLabel === "string") {
      update.tableSetupLabel = body.tableSetupLabel.trim();
    }
    if (typeof body.isPopular === "boolean") {
      update.isPopular = body.isPopular;
    }
    if (typeof body.isVisible === "boolean") {
      update.isVisible = body.isVisible;
    }
    if (typeof body.showSetupFee === "boolean") {
      update.showSetupFee = body.showSetupFee;
    }
    if (typeof body.showHighlights === "boolean") {
      update.showHighlights = body.showHighlights;
    }
    if (typeof body.showTagline === "boolean") {
      update.showTagline = body.showTagline;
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
    const [plans, displaySettings] = await Promise.all([
      ensureDefaultPlans(),
      ensurePricingDisplaySettings(),
    ]);
    return NextResponse.json({
      plan: serializePlan(updated.toObject()),
      plans,
      displaySettings,
    });
  } catch (err) {
    console.error("PATCH /api/admin/plans error:", err);
    return NextResponse.json(
      { error: "Could not update plan configuration." },
      { status: 500 }
    );
  }
}
