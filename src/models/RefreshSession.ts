import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const RefreshSessionSchema = new Schema(
  {
    familyId: { type: String, required: true, unique: true, index: true },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tokenHash: { type: String, required: true },
    previousTokenHash: { type: String, default: "" },
    isRevoked: { type: Boolean, default: false, index: true },
    userAgent: { type: String, default: "" },
    ip: { type: String, default: "" },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true }
);

export type RefreshSessionDocument = InferSchemaType<
  typeof RefreshSessionSchema
> & {
  _id: mongoose.Types.ObjectId;
};

export const RefreshSession: Model<RefreshSessionDocument> =
  (mongoose.models.RefreshSession as Model<RefreshSessionDocument>) ||
  mongoose.model<RefreshSessionDocument>(
    "RefreshSession",
    RefreshSessionSchema
  );
