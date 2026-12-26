import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const OnboardingLeadSchema = new Schema(
  {
    storeName: { type: String, required: true, trim: true },
    storeType: {
      type: String,
      enum: ["retail", "hospital"],
      default: "retail",
    },
    district: { type: String, required: true, trim: true },
    contactName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    plan: {
      type: String,
      enum: ["retail_basic", "retail_pro", "hospital_pro"],
      default: "retail_basic",
    },
    requestType: {
      type: String,
      enum: ["preview", "onboarding"],
      default: "preview",
    },
    notes: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["new", "contacted", "trial_launched", "onboarded"],
      default: "new",
    },
    linkedPharmacySlug: { type: String, default: "", trim: true },
  },
  { timestamps: true }
);

export type OnboardingLeadDocument = InferSchemaType<
  typeof OnboardingLeadSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const OnboardingLead: Model<OnboardingLeadDocument> =
  (mongoose.models.OnboardingLead as Model<OnboardingLeadDocument>) ||
  mongoose.model<OnboardingLeadDocument>(
    "OnboardingLead",
    OnboardingLeadSchema
  );
