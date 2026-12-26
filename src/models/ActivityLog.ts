import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const ActivityLogSchema = new Schema(
  {
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: "Pharmacy",
      required: true,
      index: true,
    },
    actorEmail: { type: String, required: true, trim: true },
    actorRole: {
      type: String,
      enum: ["owner", "superadmin", "system"],
      default: "owner",
    },
    category: {
      type: String,
      enum: [
        "stock",
        "profile",
        "licence",
        "pharmacist",
        "document",
        "fields",
        "reminders",
        "users",
        "admin",
      ],
      default: "stock",
      index: true,
    },
    action: { type: String, required: true, trim: true },
    summary: { type: String, required: true, trim: true },
    details: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

ActivityLogSchema.index({ pharmacyId: 1, createdAt: -1 });

export type ActivityLogDocument = InferSchemaType<typeof ActivityLogSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
};

export const ActivityLog: Model<ActivityLogDocument> =
  (mongoose.models.ActivityLog as Model<ActivityLogDocument>) ||
  mongoose.model<ActivityLogDocument>("ActivityLog", ActivityLogSchema);
