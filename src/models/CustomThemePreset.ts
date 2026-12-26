import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const PaletteSchema = new Schema(
  {
    heroFrom: { type: String, required: true, trim: true },
    heroTo: { type: String, required: true, trim: true },
    heroText: { type: String, required: true, trim: true },
    darkAccent: { type: String, required: true, trim: true },
    softBg: { type: String, required: true, trim: true },
    softBorder: { type: String, required: true, trim: true },
    badgeText: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const CustomThemePresetSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    layoutVariant: {
      type: String,
      enum: ["modern-cards", "clinical-table", "compact-mobile"],
      default: "modern-cards",
    },
    palette: { type: PaletteSchema, required: true },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

export type CustomThemePresetDocument = InferSchemaType<
  typeof CustomThemePresetSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const CustomThemePreset: Model<CustomThemePresetDocument> =
  (mongoose.models.CustomThemePreset as Model<CustomThemePresetDocument>) ||
  mongoose.model<CustomThemePresetDocument>(
    "CustomThemePreset",
    CustomThemePresetSchema
  );
