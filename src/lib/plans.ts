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
  setupFeeInr: number;
  setupFeeLabel?: string;
  kitBadgeText?: string;
  showKitBadge?: boolean;
  priceInr: number;
  billingCycle: string;
  tagline: string;
  recommendedFor: string;
  ctaLabel?: string;
  tableCtaLabel?: string;
  tableSetupLabel?: string;
  isPopular: boolean;
  isVisible?: boolean;
  showSetupFee?: boolean;
  showHighlights?: boolean;
  showTagline?: boolean;
  highlights: string[];
  features: PlanFeaturesMap;
}

export interface CoreComparisonRow {
  id: string;
  label: string;
  visible: boolean;
}

export interface PricingDisplaySettingsDTO {
  showSection: boolean;
  showPricingCards: boolean;
  showComparisonTable: boolean;
  showCoreRows: boolean;
  showProRows: boolean;
  showFeatureDescriptions: boolean;
  showTableFooterCta: boolean;
  showSetupCharges?: boolean;
  sectionBadgeText?: string;
  sectionTitle?: string;
  sectionSubtitle?: string;
  tableFeatureHeading?: string;
  coreFeatures: CoreComparisonRow[];
  hiddenProFeatureKeys: PlanFeatureKey[];
}

export const DEFAULT_CORE_COMPARISON_ROWS: CoreComparisonRow[] = [
  {
    id: "core_open_web",
    label: "Open Public Webpage (No Login / EN + HI)",
    visible: true,
  },
  {
    id: "core_licence_profile",
    label: "Drug Licence, Premises & Pharmacist Profile",
    visible: true,
  },
  {
    id: "core_weekly_stock",
    label: "Weekly Medicine Stock & Standard Excel Import",
    visible: true,
  },
  {
    id: "core_physical_qr",
    label: "Physical Counter QR Kit (Standee + Stickers) + Printable QR",
    visible: true,
  },
  {
    id: "core_push_email",
    label: "Free Phone Push (VAPID) & Email Reminders",
    visible: true,
  },
  {
    id: "core_activity_log",
    label: "Owner Activity Log & Profile Management",
    visible: true,
  },
];

export const DEFAULT_PRICING_DISPLAY_SETTINGS: PricingDisplaySettingsDTO = {
  showSection: true,
  showPricingCards: true,
  showComparisonTable: true,
  showCoreRows: true,
  showProRows: true,
  showFeatureDescriptions: true,
  showTableFooterCta: true,
  showSetupCharges: true,
  sectionBadgeText: "Monthly Plans + Physical QR Kit",
  sectionTitle: "Simple Monthly Plans",
  sectionSubtitle:
    "One-time onboarding setup (includes Physical QR Kit) + affordable monthly billing. Upgrade anytime.",
  tableFeatureHeading: "Feature Comparison",
  coreFeatures: DEFAULT_CORE_COMPARISON_ROWS,
  hiddenProFeatureKeys: [],
};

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
    setupFeeInr: 1999,
    setupFeeLabel: "one-time setup • Physical QR Kit included",
    kitBadgeText: "Physical QR Kit included",
    showKitBadge: true,
    priceInr: 199,
    billingCycle: "per month",
    tagline: "Essential UP FSDA Circular 3208 compliance with Physical QR Kit",
    recommendedFor: "Single Retail Medical Store",
    ctaLabel: "Choose Retail Basic",
    tableCtaLabel: "Select Retail Basic",
    tableSetupLabel: "setup",
    isPopular: false,
    isVisible: true,
    showSetupFee: true,
    showHighlights: true,
    showTagline: true,
    highlights: [
      "Physical QR Kit (Counter Standee + QR Sticker) included",
      "Zero-login public webpage (English + हिन्दी)",
      "Dedicated subdomain (store.yourdomain.in)",
      "Drug Licence, Premises & UPPC Pharmacist display",
      "Weekly Medicine Stock Portal + standard Excel import",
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
    setupFeeInr: 1999,
    setupFeeLabel: "one-time setup • Physical QR Kit included",
    kitBadgeText: "Physical QR Kit included",
    showKitBadge: true,
    priceInr: 349,
    billingCycle: "per month",
    tagline: "Custom domain, documents vault, staff access & WhatsApp reminders",
    recommendedFor: "Growing Retail Pharmacies & Busy Counters",
    ctaLabel: "Choose Retail Pro",
    tableCtaLabel: "Select Retail Pro",
    tableSetupLabel: "setup",
    isPopular: true,
    isVisible: true,
    showSetupFee: true,
    showHighlights: true,
    showTagline: true,
    highlights: [
      "Everything in Retail Basic + Physical QR Kit",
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
    setupFeeInr: 1999,
    setupFeeLabel: "one-time setup • Physical QR Kit included",
    kitBadgeText: "Physical QR Kit included",
    showKitBadge: true,
    priceInr: 599,
    billingCycle: "per month",
    tagline: "Complete UP FSDA Rule 6 PTR/PTC/MRP disclosure & custom branding",
    recommendedFor: "Hospital & Nursing Home Indoor Pharmacies",
    ctaLabel: "Choose Hospital Compliance Pro",
    tableCtaLabel: "Select Hospital",
    tableSetupLabel: "setup",
    isPopular: false,
    isVisible: true,
    showSetupFee: true,
    showHighlights: true,
    showTagline: true,
    highlights: [
      "Everything in Retail Pro + Physical QR Kit",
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
