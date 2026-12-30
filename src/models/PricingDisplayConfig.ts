import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { connectDB } from "@/lib/db";
import {
  DEFAULT_CORE_COMPARISON_ROWS,
  DEFAULT_PRICING_DISPLAY_SETTINGS,
  type PlanFeatureKey,
  type PricingDisplaySettingsDTO,
} from "@/lib/plans";

const CoreRowSchema = new Schema(
  {
    id: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    visible: { type: Boolean, default: true },
  },
  { _id: false }
);

const PricingDisplayConfigSchema = new Schema(
  {
    configKey: { type: String, default: "default", unique: true },
    showSection: { type: Boolean, default: true },
    showPricingCards: { type: Boolean, default: true },
    showComparisonTable: { type: Boolean, default: true },
    showCoreRows: { type: Boolean, default: true },
    showProRows: { type: Boolean, default: true },
    showFeatureDescriptions: { type: Boolean, default: true },
    showTableFooterCta: { type: Boolean, default: true },
    showSetupCharges: { type: Boolean, default: true },
    migratedSetupVisibleV1: { type: Boolean, default: false },
    sectionBadgeText: {
      type: String,
      default: "Monthly Plans + Physical QR Kit",
      trim: true,
    },
    sectionTitle: {
      type: String,
      default: "Simple Monthly Plans",
      trim: true,
    },
    sectionSubtitle: {
      type: String,
      default:
        "One-time onboarding setup (includes Physical QR Kit) + affordable monthly billing. Upgrade anytime.",
      trim: true,
    },
    tableFeatureHeading: {
      type: String,
      default: "Feature Comparison",
      trim: true,
    },
    coreFeatures: { type: [CoreRowSchema], default: DEFAULT_CORE_COMPARISON_ROWS },
    hiddenProFeatureKeys: { type: [String], default: [] },
  },
  { timestamps: true }
);

export type PricingDisplayConfigDocument = InferSchemaType<
  typeof PricingDisplayConfigSchema
> & {
  _id: mongoose.Types.ObjectId;
};

export const PricingDisplayConfig: Model<PricingDisplayConfigDocument> =
  (mongoose.models.PricingDisplayConfig as Model<PricingDisplayConfigDocument>) ||
  mongoose.model<PricingDisplayConfigDocument>(
    "PricingDisplayConfig",
    PricingDisplayConfigSchema
  );

export function serializePricingDisplaySettings(
  doc?: PricingDisplayConfigDocument | null
): PricingDisplaySettingsDTO {
  if (!doc) return DEFAULT_PRICING_DISPLAY_SETTINGS;
  const rows =
    Array.isArray(doc.coreFeatures) && doc.coreFeatures.length > 0
      ? doc.coreFeatures.map((r, i) => ({
          id: String(r.id || `core_${i}`),
          label: String(r.label || "").trim(),
          visible: r.visible !== false,
        }))
      : DEFAULT_CORE_COMPARISON_ROWS;

  return {
    showSection: doc.showSection !== false,
    showPricingCards: doc.showPricingCards !== false,
    showComparisonTable: doc.showComparisonTable !== false,
    showCoreRows: doc.showCoreRows !== false,
    showProRows: doc.showProRows !== false,
    showFeatureDescriptions: doc.showFeatureDescriptions !== false,
    showTableFooterCta: doc.showTableFooterCta !== false,
    showSetupCharges: doc.showSetupCharges !== false,
    sectionBadgeText:
      doc.sectionBadgeText ||
      DEFAULT_PRICING_DISPLAY_SETTINGS.sectionBadgeText,
    sectionTitle:
      doc.sectionTitle || DEFAULT_PRICING_DISPLAY_SETTINGS.sectionTitle,
    sectionSubtitle:
      doc.sectionSubtitle || DEFAULT_PRICING_DISPLAY_SETTINGS.sectionSubtitle,
    tableFeatureHeading:
      doc.tableFeatureHeading ||
      DEFAULT_PRICING_DISPLAY_SETTINGS.tableFeatureHeading,
    coreFeatures: rows.filter((r) => Boolean(r.label)),
    hiddenProFeatureKeys: Array.isArray(doc.hiddenProFeatureKeys)
      ? (doc.hiddenProFeatureKeys as PlanFeatureKey[])
      : [],
  };
}

export async function ensurePricingDisplaySettings(): Promise<PricingDisplaySettingsDTO> {
  try {
    await connectDB();
    let doc = await PricingDisplayConfig.findOne({
      configKey: "default",
    }).lean<PricingDisplayConfigDocument>();

    if (!doc) {
      await PricingDisplayConfig.updateOne(
        { configKey: "default" },
        {
          $setOnInsert: {
            configKey: "default",
            ...DEFAULT_PRICING_DISPLAY_SETTINGS,
            migratedSetupVisibleV1: true,
          },
        },
        { upsert: true }
      );
      doc = await PricingDisplayConfig.findOne({
        configKey: "default",
      }).lean<PricingDisplayConfigDocument>();
    } else if (!doc.migratedSetupVisibleV1) {
      await PricingDisplayConfig.updateOne(
        { configKey: "default" },
        {
          $set: {
            showSetupCharges: true,
            sectionSubtitle: DEFAULT_PRICING_DISPLAY_SETTINGS.sectionSubtitle,
            migratedSetupVisibleV1: true,
          },
        }
      );
      doc = await PricingDisplayConfig.findOne({
        configKey: "default",
      }).lean<PricingDisplayConfigDocument>();
    }

    return serializePricingDisplaySettings(doc);
  } catch {
    return DEFAULT_PRICING_DISPLAY_SETTINGS;
  }
}
