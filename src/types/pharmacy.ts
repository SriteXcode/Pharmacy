import type {
  LayoutVariantKey,
  ThemePalette,
  ThemePresetKey,
} from "@/lib/theme-presets";
import type { PlanStatusKey, PlanTierKey } from "@/lib/plans";

export type StoreType = "retail" | "hospital";

export interface LicenceItem {
  _id?: string;
  formType:
    | "Form 20"
    | "Form 21"
    | "Form 20B"
    | "Form 21B"
    | "Form 20C"
    | "Form 21C";
  licenceNumber: string;
  validFrom: string;
  validUpto: string;
  documentUrl?: string;
}

export interface PharmacistItem {
  _id?: string;
  fullName: string;
  qualification: string;
  uppcRegNumber: string;
  dutyTimings: string;
  isOnDuty: boolean;
  photoUrl: string;
  certificateUrl?: string;
}

export type ComplianceDocCategory =
  | "Drug Licence"
  | "Pharmacist Certificate"
  | "Premises / Shop Photo"
  | "Hospital Authorization"
  | "Other Compliance";

export interface ComplianceDocItem {
  _id?: string;
  title: string;
  category: ComplianceDocCategory;
  fileUrl: string;
  fileType: "image" | "pdf";
  uploadedAt?: string;
}

export interface CustomMedicineFieldItem {
  _id?: string;
  key: string;
  label: string;
  type: "text" | "number" | "date";
  required: boolean;
  showOnPublic: boolean;
}

export interface PharmacyDTO {
  _id: string;
  name: string;
  slug: string;
  customDomain?: string;
  storeType: StoreType;
  isActive: boolean;
  planTier: PlanTierKey;
  planStatus: PlanStatusKey;
  planValidUpto: string;
  planNotes: string;
  themeColor: string;
  themePreset: ThemePresetKey;
  layoutVariant: LayoutVariantKey;
  customPalette?: ThemePalette | null;
  logoUrl: string;
  tagline: string;
  proprietorName: string;
  address: string;
  district: string;
  pincode: string;
  phone: string;
  email: string;
  googleMapsUrl: string;
  licences: LicenceItem[];
  pharmacists: PharmacistItem[];
  documents: ComplianceDocItem[];
  medicineFields: CustomMedicineFieldItem[];
  lastStockUpdatedAt: string | null;
  reminderWhatsappNumber: string;
  reminderEmail: string;
  lastReminderSentAt: string | null;
}

export interface MedicineDTO {
  _id: string;
  pharmacyId: string;
  brandName: string;
  genericSalt: string;
  manufacturer: string;
  packSize: string;
  category: string;
  stockStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  quantity: number;
  ptr: number | null;
  ptc: number | null;
  mrp: number | null;
  customFields?: Record<string, string>;
  updatedAt?: string;
}

export interface StockLogDTO {
  _id: string;
  updatedBy: string;
  itemCount: number;
  source: "csv" | "manual" | "seed";
  notes: string;
  createdAt: string;
}

export type ActivityCategory =
  | "stock"
  | "profile"
  | "licence"
  | "pharmacist"
  | "document"
  | "fields"
  | "reminders"
  | "users"
  | "admin";

export interface StoreUserDTO {
  _id: string;
  name: string;
  email: string;
  role: "owner" | "staff";
  accessLevel: "admin" | "stock_only";
  isActive: boolean;
  createdBy: string;
  createdAt: string;
}

export interface ActivityLogDTO {
  _id: string;
  pharmacyId: string;
  actorEmail: string;
  actorRole: "owner" | "superadmin" | "system";
  category: ActivityCategory;
  action: string;
  summary: string;
  details?: Record<string, unknown> | null;
  createdAt: string;
}

export interface OnboardingLeadDTO {
  _id: string;
  storeName: string;
  storeType: StoreType;
  district: string;
  contactName: string;
  phone: string;
  email: string;
  plan: PlanTierKey;
  requestType: "preview" | "onboarding";
  notes: string;
  status: "new" | "contacted" | "trial_launched" | "onboarded";
  linkedPharmacySlug: string;
  createdAt: string;
}

export type ReviewStatus = "pending" | "approved" | "hidden";

export interface ReviewDTO {
  _id: string;
  pharmacyId: string | null;
  pharmacyName?: string;
  reviewerName: string;
  reviewerSubtitle: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  createdAt: string;
}
