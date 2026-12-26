export type PlanTierKey = "retail_basic" | "retail_pro" | "hospital_pro";
export type PlanStatusKey = "active" | "trial" | "expired";

export type PlanFeatureKey =
  | "customDomain"
  | "documentVault"
  | "customMedicineFields"
  | "teamAccess"
  | "whatsappReminders"
  | "presetThemes"
  | "customPalette"
  | "hospitalMode";

export interface PlanFeaturesMap {
  customDomain: boolean;
  documentVault: boolean;
  customMedicineFields: boolean;
  teamAccess: boolean;
  whatsappReminders: boolean;
  presetThemes: boolean;
  customPalette: boolean;
  hospitalMode: boolean;
}

export interface PlanDTO {
  _id?: string;
  tier: PlanTierKey;
  name: string;
  priceInr: number;
  billingCycle: string;
  tagline: string;
  recommendedFor: string;
  isPopular: boolean;
  highlights: string[];
  features: PlanFeaturesMap;
}

export const PLAN_FEATURE_META: {
  key: PlanFeatureKey;
  label: string;
  description: string;
  minSuggestedPlan: string;
}[] = [
  {
    key: "customDomain",
    label: "Custom Domain Connection",
    description: "Connect store's own domain (e.g. yourstore.in) with SSL.",
    minSuggestedPlan: "Retail Pro",
  },
  {
    key: "documentVault",
    label: "Official Compliance Document Vault",
    description:
      "Upload Form 20/21 PDFs, UPPC certificates & shop photos for public inspection.",
    minSuggestedPlan: "Retail Pro",
  },
  {
    key: "customMedicineFields",
    label: "Custom Medicine Fields & Excel Template",
    description:
      "Add custom columns (Batch, Expiry, Rack, Schedule) to dashboard & Excel upload.",
    minSuggestedPlan: "Retail Pro",
  },
  {
    key: "teamAccess",
    label: "Team & Staff Access Control",
    description:
      "Create Store Admin & Staff logins with Stock-Only or Full Store permissions.",
    minSuggestedPlan: "Retail Pro",
  },
  {
    key: "whatsappReminders",
    label: "Weekly WhatsApp Reminders",
    description:
      "Automated Day-5 & Day-7 stock update alerts via WhatsApp Cloud API.",
    minSuggestedPlan: "Retail Pro",
  },
  {
    key: "presetThemes",
    label: "Theme Presets & Layout Variants",
    description:
      "Switch between curated color presets & Modern Cards / Clinical Table / Compact Quick-Scan layouts.",
    minSuggestedPlan: "Retail Pro",
  },
  {
    key: "customPalette",
    label: "Custom 7-Color Brand Palette",
    description: "Bespoke 7-color hex palette tailored to the pharmacy brand.",
    minSuggestedPlan: "Hospital Compliance Pro",
  },
  {
    key: "hospitalMode",
    label: "Hospital / Indoor Pharmacy Pricing (PTR / PTC / MRP)",
    description:
      "Mandatory UP FSDA Rule 6 PTR, PTC & MRP pricing columns and multi-shift pharmacists.",
    minSuggestedPlan: "Hospital Compliance Pro",
  },
];

export const DEFAULT_PLANS: PlanDTO[] = [
  {
    tier: "retail_basic",
    name: "Retail Basic",
    priceInr: 1999,
    billingCycle: "per year",
    tagline: "Essential UP FSDA Circular 3208 compliance for retail stores",
    recommendedFor: "Single Retail Medical Store",
    isPopular: false,
    highlights: [
      "Zero-login public webpage (English + हिन्दी)",
      "Dedicated subdomain (store.yourdomain.in)",
      "Drug Licence, Premises & UPPC Pharmacist display",
      "Weekly Medicine Stock Portal + standard Excel import",
      "Printable A4/A5 Billing Counter QR Standee",
      "Free Phone Push (VAPID) & Email weekly reminders",
      "1 Owner Dashboard login + Store Activity Log",
    ],
    features: {
      customDomain: false,
      documentVault: false,
      customMedicineFields: false,
      teamAccess: false,
      whatsappReminders: false,
      presetThemes: false,
      customPalette: false,
      hospitalMode: false,
    },
  },
  {
    tier: "retail_pro",
    name: "Retail Pro",
    priceInr: 3499,
    billingCycle: "per year",
    tagline: "Custom domain, documents vault, staff access & WhatsApp reminders",
    recommendedFor: "Growing Retail Pharmacies & Busy Counters",
    isPopular: true,
    highlights: [
      "Everything in Retail Basic included",
      "Custom Domain support (yourstore.in) with SSL",
      "Full Compliance Document Vault (PDF & images)",
      "Custom Medicine Columns & Saved Excel Template",
      "Team Access: Store Admin & Stock-Only Staff logins",
      "Weekly WhatsApp + Phone Push + Email reminders",
      "Choice of Theme Preset & Layout Variant",
    ],
    features: {
      customDomain: true,
      documentVault: true,
      customMedicineFields: true,
      teamAccess: true,
      whatsappReminders: true,
      presetThemes: true,
      customPalette: false,
      hospitalMode: false,
    },
  },
  {
    tier: "hospital_pro",
    name: "Hospital Compliance Pro",
    priceInr: 5999,
    billingCycle: "per year",
    tagline: "Complete UP FSDA Rule 6 PTR/PTC/MRP disclosure & custom branding",
    recommendedFor: "Hospital & Nursing Home Indoor Pharmacies",
    isPopular: false,
    highlights: [
      "Everything in Retail Pro included",
      "Hospital Mode: Manufacturer, Brand, Salt, PTR, PTC & MRP",
      "Multi-Pharmacist on-duty shift switcher",
      "Custom 7-Color Brand Palette crafted by support",
      "Clinical Inspector Table & Quick-Scan layouts",
      "Priority onboarding & inspection support",
    ],
    features: {
      customDomain: true,
      documentVault: true,
      customMedicineFields: true,
      teamAccess: true,
      whatsappReminders: true,
      presetThemes: true,
      customPalette: true,
      hospitalMode: true,
    },
  },
];

export function formatInr(amount: number): string {
  return `₹${Math.max(0, Math.round(amount)).toLocaleString("en-IN")}`;
}

export function getPlanDisplayName(tier?: string): string {
  const found = DEFAULT_PLANS.find((p) => p.tier === tier);
  return found ? found.name : "Retail Basic";
}

export function hasPlanFeature(
  plan: PlanDTO | null | undefined,
  featureKey: PlanFeatureKey,
  planStatus?: string
): boolean {
  if (planStatus === "expired") return false;
  const resolved = plan || DEFAULT_PLANS[0];
  return Boolean(resolved.features?.[featureKey]);
}
