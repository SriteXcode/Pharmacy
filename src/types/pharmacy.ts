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
  themeColor: string;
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
