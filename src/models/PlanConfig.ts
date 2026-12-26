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
    priceInr: { type: Number, required: true, min: 0 },
    billingCycle: { type: String, default: "per year", trim: true },
    tagline: { type: String, default: "", trim: true },
    recommendedFor: { type: String, default: "", trim: true },
    isPopular: { type: Boolean, default: false },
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
  return {
    _id: doc._id.toString(),
    tier: doc.tier as PlanTierKey,
    name: doc.name,
    priceInr: doc.priceInr,
    billingCycle: doc.billingCycle || "per year",
    tagline: doc.tagline || "",
    recommendedFor: doc.recommendedFor || "",
    isPopular: Boolean(doc.isPopular),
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
    const existingTiers = new Set(existing.map((p) => p.tier));

    for (const def of DEFAULT_PLANS) {
      if (!existingTiers.has(def.tier)) {
        await PlanConfig.updateOne(
          { tier: def.tier },
          { $setOnInsert: def },
          { upsert: true }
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
