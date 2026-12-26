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

const CustomPaletteSchema = new Schema(
  {
    heroFrom: { type: String, default: "#A7EC68" },
    heroTo: { type: String, default: "#84D83B" },
    heroText: { type: String, default: "#0D2709" },
    darkAccent: { type: String, default: "#143310" },
    softBg: { type: String, default: "#F7FEE7" },
    softBorder: { type: String, default: "#BBF7D0" },
    badgeText: { type: String, default: "#15803D" },
  },
  { _id: false }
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
    planTier: {
      type: String,
      enum: ["retail_basic", "retail_pro", "hospital_pro"],
      default: "retail_basic",
    },
    planStatus: {
      type: String,
      enum: ["active", "trial", "expired"],
      default: "active",
    },
    planValidUpto: { type: String, default: "", trim: true },
    planNotes: { type: String, default: "", trim: true },
    themeColor: { type: String, default: "#84D83B" },
    themePreset: {
      type: String,
      enum: [
        "lime",
        "clinical-blue",
        "emerald-care",
        "royal-indigo",
        "warm-amber",
        "custom",
      ],
      default: "lime",
    },
    layoutVariant: {
      type: String,
      enum: ["modern-cards", "clinical-table", "compact-mobile"],
      default: "modern-cards",
    },
    customPalette: {
      type: CustomPaletteSchema,
      default: null,
    },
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

const existingPharmacyModel = mongoose.models.Pharmacy as
  | Model<PharmacyDocument>
  | undefined;

// Re-register in dev/HMR if new schema paths were added to PharmacySchema
if (
  existingPharmacyModel &&
  (!existingPharmacyModel.schema.path("themePreset") ||
    !existingPharmacyModel.schema.path("layoutVariant") ||
    !existingPharmacyModel.schema.path("customPalette") ||
    !existingPharmacyModel.schema.path("planTier") ||
    !existingPharmacyModel.schema.path("planStatus"))
) {
  mongoose.deleteModel("Pharmacy");
}

export const Pharmacy: Model<PharmacyDocument> =
  (mongoose.models.Pharmacy as Model<PharmacyDocument>) ||
  mongoose.model<PharmacyDocument>("Pharmacy", PharmacySchema);
