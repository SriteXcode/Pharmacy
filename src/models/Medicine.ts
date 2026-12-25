import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const MedicineSchema = new Schema(
  {
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: "Pharmacy",
      required: true,
      index: true,
    },
    brandName: { type: String, required: true, trim: true },
    genericSalt: { type: String, default: "", trim: true },
    manufacturer: { type: String, default: "", trim: true },
    packSize: { type: String, default: "", trim: true },
    category: { type: String, default: "General", trim: true },
    stockStatus: {
      type: String,
      enum: ["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK"],
      default: "IN_STOCK",
      required: true,
    },
    quantity: { type: Number, default: 0 },
    ptr: { type: Number, default: null },
    ptc: { type: Number, default: null },
    mrp: { type: Number, default: null },
    customFields: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

MedicineSchema.index({ pharmacyId: 1, brandName: 1 });
MedicineSchema.index({ pharmacyId: 1, genericSalt: 1 });

export type MedicineDocument = InferSchemaType<typeof MedicineSchema> & {
  _id: mongoose.Types.ObjectId;
  updatedAt: Date;
};

export const Medicine: Model<MedicineDocument> =
  (mongoose.models.Medicine as Model<MedicineDocument>) ||
  mongoose.model<MedicineDocument>("Medicine", MedicineSchema);
