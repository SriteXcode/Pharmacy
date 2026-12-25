import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const LicenceSchema = new Schema(
  {
    formType: {
      type: String,
      enum: ["Form 20", "Form 21", "Form 20B", "Form 21B", "Form 20C", "Form 21C"],
      required: true,
    },
    licenceNumber: { type: String, required: true, trim: true },
    validFrom: { type: String, default: "" },
    validUpto: { type: String, required: true, trim: true },
    documentUrl: { type: String, default: "" },
  },
  { _id: true }
);

const PharmacistSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true },
    qualification: { type: String, required: true, trim: true },
    uppcRegNumber: { type: String, required: true, trim: true },
    dutyTimings: { type: String, default: "09:00 AM - 09:00 PM" },
    isOnDuty: { type: Boolean, default: true },
    photoUrl: { type: String, default: "" },
    certificateUrl: { type: String, default: "" },
  },
  { _id: true }
);

const CustomMedicineFieldSchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["text", "number", "date"],
      default: "text",
    },
    required: { type: Boolean, default: false },
    showOnPublic: { type: Boolean, default: true },
  },
  { _id: true }
);

const ComplianceDocumentSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        "Drug Licence",
        "Pharmacist Certificate",
        "Premises / Shop Photo",
        "Hospital Authorization",
        "Other Compliance",
      ],
      default: "Drug Licence",
    },
    fileUrl: { type: String, required: true, trim: true },
    fileType: {
      type: String,
      enum: ["image", "pdf"],
      default: "image",
    },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const PharmacySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    customDomain: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    storeType: {
      type: String,
      enum: ["retail", "hospital"],
      default: "retail",
      required: true,
    },
    isActive: { type: Boolean, default: true },
    themeColor: { type: String, default: "#0f766e" },
    logoUrl: { type: String, default: "" },
    tagline: { type: String, default: "" },
    proprietorName: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    pincode: { type: String, default: "", trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    googleMapsUrl: { type: String, default: "" },
    licences: { type: [LicenceSchema], default: [] },
    pharmacists: { type: [PharmacistSchema], default: [] },
    documents: { type: [ComplianceDocumentSchema], default: [] },
    medicineFields: { type: [CustomMedicineFieldSchema], default: [] },
    lastStockUpdatedAt: { type: Date, default: null },
    reminderWhatsappNumber: { type: String, default: "", trim: true },
    reminderEmail: { type: String, default: "", lowercase: true, trim: true },
    lastReminderSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export type PharmacyDocument = InferSchemaType<typeof PharmacySchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const Pharmacy: Model<PharmacyDocument> =
  (mongoose.models.Pharmacy as Model<PharmacyDocument>) ||
  mongoose.model<PharmacyDocument>("Pharmacy", PharmacySchema);
