import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const StockUpdateLogSchema = new Schema(
  {
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: "Pharmacy",
      required: true,
      index: true,
    },
    updatedBy: { type: String, required: true },
    itemCount: { type: Number, required: true },
    source: {
      type: String,
      enum: ["csv", "manual", "seed"],
      default: "csv",
    },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

export type StockUpdateLogDocument = InferSchemaType<typeof StockUpdateLogSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
};

export const StockUpdateLog: Model<StockUpdateLogDocument> =
  (mongoose.models.StockUpdateLog as Model<StockUpdateLogDocument>) ||
  mongoose.model<StockUpdateLogDocument>("StockUpdateLog", StockUpdateLogSchema);
