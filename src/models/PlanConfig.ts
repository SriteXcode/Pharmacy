import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { connectDB } from "@/lib/db";
import { DEFAULT_PLANS, type PlanDTO, type PlanTierKey } from "@/lib/plans";

const PlanFeaturesSchema = new Schema(
  {
    customDomain: { type: Boolean, default: false },
    documentVault: { type: Boolean, default: false },
    customMedicineFields: { type: Boolean, default: false },
    teamAccess: { type: Boolean, default: false },
    whatsappReminders: { type: Boolean, default: false },
    presetThemes: { type: Boolean, default: false },
    customPalette: { type: Boolean, default: false },
    hospitalMode: { type: Boolean, default: false },
  },
  { _id: false }
);

const PlanConfigSchema = new Schema(
  {
    tier: {
      type: String,
      enum: ["retail_basic", "retail_pro", "hospital_pro"],
      required: true,
      unique: true,
    },
    name: { type: String, required: true, trim: true },
    setupFeeInr: { type: Number, default: 1999, min: 0 },
    setupFeeLabel: {
      type: String,
      default: "one-time setup • Physical QR Kit included",
      trim: true,
    },
    kitBadgeText: {
      type: String,
      default: "Physical QR Kit included",
      trim: true,
    },
    showKitBadge: { type: Boolean, default: true },
    priceInr: { type: Number, required: true, min: 0 },
    billingCycle: { type: String, default: "per month", trim: true },
    tagline: { type: String, default: "", trim: true },
    recommendedFor: { type: String, default: "", trim: true },
    ctaLabel: { type: String, default: "", trim: true },
    tableCtaLabel: { type: String, default: "", trim: true },
    tableSetupLabel: { type: String, default: "setup", trim: true },
    isPopular: { type: Boolean, default: false },
    isVisible: { type: Boolean, default: true },
    showSetupFee: { type: Boolean, default: true },
    migratedSetupFeeV1: { type: Boolean, default: false },
    showHighlights: { type: Boolean, default: true },
    showTagline: { type: Boolean, default: true },
    highlights: { type: [String], default: [] },
    features: { type: PlanFeaturesSchema, required: true },
  },
  { timestamps: true }
);

export type PlanConfigDocument = InferSchemaType<typeof PlanConfigSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PlanConfig: Model<PlanConfigDocument> =
  (mongoose.models.PlanConfig as Model<PlanConfigDocument>) ||
  mongoose.model<PlanConfigDocument>("PlanConfig", PlanConfigSchema);

export function serializePlan(doc: PlanConfigDocument): PlanDTO {
  const fallbackDef =
    DEFAULT_PLANS.find((p) => p.tier === doc.tier) || DEFAULT_PLANS[0];
  return {
    _id: doc._id.toString(),
    tier: doc.tier as PlanTierKey,
    name: doc.name,
    setupFeeInr:
      typeof doc.setupFeeInr === "number"
        ? doc.setupFeeInr
        : fallbackDef.setupFeeInr,
    setupFeeLabel:
      doc.setupFeeLabel ||
      fallbackDef.setupFeeLabel ||
      "one-time setup • Physical QR Kit included",
    kitBadgeText:
      doc.kitBadgeText !== undefined
        ? doc.kitBadgeText
        : fallbackDef.kitBadgeText || "Physical QR Kit included",
    showKitBadge: doc.showKitBadge !== false,
    priceInr: doc.priceInr,
    billingCycle: doc.billingCycle || "per month",
    tagline: doc.tagline || "",
    recommendedFor: doc.recommendedFor || "",
    ctaLabel: doc.ctaLabel || fallbackDef.ctaLabel || `Choose ${doc.name}`,
    tableCtaLabel:
      doc.tableCtaLabel ||
      fallbackDef.tableCtaLabel ||
      `Select ${doc.name.split(" ")[0]}`,
    tableSetupLabel:
      doc.tableSetupLabel || fallbackDef.tableSetupLabel || "setup",
    isPopular: Boolean(doc.isPopular),
    isVisible: doc.isVisible !== false,
    showSetupFee: doc.showSetupFee !== false,
    showHighlights: doc.showHighlights !== false,
    showTagline: doc.showTagline !== false,
    highlights: Array.isArray(doc.highlights) ? doc.highlights : [],
    features: {
      customDomain: Boolean(doc.features?.customDomain),
      documentVault: Boolean(doc.features?.documentVault),
      customMedicineFields: Boolean(doc.features?.customMedicineFields),
      teamAccess: Boolean(doc.features?.teamAccess),
      whatsappReminders: Boolean(doc.features?.whatsappReminders),
      presetThemes: Boolean(doc.features?.presetThemes),
      customPalette: Boolean(doc.features?.customPalette),
      hospitalMode: Boolean(doc.features?.hospitalMode),
    },
  };
}

const ORDER: Record<PlanTierKey, number> = {
  retail_basic: 1,
  retail_pro: 2,
  hospital_pro: 3,
};

/** Loads all 3 plans from MongoDB, seeding defaults once if missing. */
export async function ensureDefaultPlans(): Promise<PlanDTO[]> {
  try {
    await connectDB();
    const existing = await PlanConfig.find().lean<PlanConfigDocument[]>();
    const existingByTier = new Map(existing.map((p) => [p.tier, p]));

    for (const def of DEFAULT_PLANS) {
      const current = existingByTier.get(def.tier);
      if (!current) {
        await PlanConfig.updateOne(
          { tier: def.tier },
          { $setOnInsert: { ...def, migratedSetupFeeV1: true } },
          { upsert: true }
        );
      } else if (
        current.setupFeeInr === undefined &&
        (current.billingCycle === "per year" || !current.billingCycle)
      ) {
        // One-time migration from legacy annual plans to setup + monthly + physical QR kit
        await PlanConfig.updateOne(
          { tier: def.tier },
          {
            $set: {
              setupFeeInr: def.setupFeeInr,
              priceInr: def.priceInr,
              billingCycle: def.billingCycle,
              tagline: def.tagline,
              highlights: def.highlights,
              showSetupFee: true,
              migratedSetupFeeV1: true,
            },
          }
        );
      } else if (!current.migratedSetupFeeV1) {
        await PlanConfig.updateOne(
          { tier: def.tier },
          { $set: { showSetupFee: true, migratedSetupFeeV1: true } }
        );
      }
    }

    const docs = await PlanConfig.find().lean<PlanConfigDocument[]>();
    return docs
      .map(serializePlan)
      .sort((a, b) => (ORDER[a.tier] || 99) - (ORDER[b.tier] || 99));
  } catch {
    return DEFAULT_PLANS;
  }
}
