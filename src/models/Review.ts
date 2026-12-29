import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const ReviewSchema = new Schema(
  {
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: "Pharmacy",
      default: null,
      index: true,
    },
    reviewerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    reviewerSubtitle: {
      type: String,
      default: "",
      trim: true,
      maxlength: 120,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: 5,
      required: true,
    },
    comment: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "hidden"],
      default: "pending",
      index: true,
    },
  },
  { timestamps: true }
);

ReviewSchema.index({ pharmacyId: 1, status: 1, createdAt: -1 });

export type ReviewDocument = InferSchemaType<typeof ReviewSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const Review: Model<ReviewDocument> =
  (mongoose.models.Review as Model<ReviewDocument>) ||
  mongoose.model<ReviewDocument>("Review", ReviewSchema);
