import type { Metadata } from "next";
import { connectDB } from "@/lib/db";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
import { getComplianceStatus, getPharmacyPublicUrl } from "@/lib/tenant";
import {
  loadPublicPharmacyStockPage,
  serializePharmacy,
} from "@/lib/serializers";
import { normalizeDisplayImageUrl } from "@/lib/media-url";
import { PublicPharmacySite } from "@/components/PublicPharmacySite";
import type { MedicineDTO, PharmacyDTO } from "@/types/pharmacy";

export const dynamic = "force-dynamic";

const FALLBACK_SHOWCASE_PHARMACY: PharmacyDTO = {
  _id: "showcase",
  name: "Arogya Medical & Hospital Pharmacy",
  slug: "arogya-hospital",
  storeType: "hospital",
  isActive: true,
  themeColor: "#84D83B",
  themePreset: "lime",
  layoutVariant: "modern-cards",
  customPalette: null,
  logoUrl: "",
  tagline: "UP FSDA Circular 3208 Compliant • Public Open Portal",
  proprietorName: "Anil Kumar Verma",
  address: "Shop 4, Civil Lines Road, Near District Hospital",
  district: "Azamgarh",
  pincode: "276001",
  phone: "+91 9839000222",
  email: "hospital@demo.in",
  googleMapsUrl: "",
  licences: [
    {
      formType: "Form 20",
      licenceNumber: "UP-AZM-20-10482",
      validFrom: "01-Apr-2024",
      validUpto: "31-Mar-2029",
    },
    {
      formType: "Form 21",
      licenceNumber: "UP-AZM-21-10483",
      validFrom: "01-Apr-2024",
      validUpto: "31-Mar-2029",
    },
    {
      formType: "Form 20B",
      licenceNumber: "UP-AZM-20B-22014",
      validFrom: "01-Apr-2024",
      validUpto: "Wholesale Licence",
    },
  ],
  pharmacists: [
    {
      fullName: "Dr. Rajesh Kumar Sharma",
      qualification: "B.Pharm",
      uppcRegNumber: "UPPC-2024-88421",
      dutyTimings: "9:00 AM - 9:00 PM (Mon-Sun)",
      isOnDuty: true,
      photoUrl: "",
    },
  ],
  documents: [],
  medicineFields: [],
  lastStockUpdatedAt: "2026-12-24T09:30:00.000Z",
  reminderWhatsappNumber: "",
  reminderEmail: "",
  lastReminderSentAt: null,
};

const FALLBACK_SHOWCASE_MEDICINES: MedicineDTO[] = [
  {
    _id: "m1",
    pharmacyId: "showcase",
    brandName: "Dolo 650",
    genericSalt: "Paracetamol (650mg)",
    manufacturer: "Micro Labs Ltd",
    packSize: "Strip of 15 tablets",
    category: "Fever & Pain",
    stockStatus: "IN_STOCK",
    quantity: 140,
    ptr: 22.8,
    ptc: 29.0,
    mrp: 33.76,
    updatedAt: "2026-12-24T09:30:00.000Z",
  },
  {
    _id: "m2",
    pharmacyId: "showcase",
    brandName: "Augmentin 625 Duo",
    genericSalt: "Amoxycillin (500mg) + Clavulanic Acid (125mg)",
    manufacturer: "GSK Pharmaceuticals",
    packSize: "Strip of 10 tablets",
    category: "Antibiotics",
    stockStatus: "IN_STOCK",
    quantity: 68,
    ptr: 142.5,
    ptc: 178.0,
    mrp: 201.71,
    updatedAt: "2026-12-24T09:30:00.000Z",
  },
  {
    _id: "m3",
    pharmacyId: "showcase",
    brandName: "Glycomet-GP 1",
    genericSalt: "Glimepiride (1mg) + Metformin (500mg)",
    manufacturer: "USV Pvt Ltd",
    packSize: "Strip of 15 tablets",
    category: "Diabetes Care",
    stockStatus: "IN_STOCK",
    quantity: 92,
    ptr: 88.2,
    ptc: 112.0,
    mrp: 124.5,
    updatedAt: "2026-12-24T09:30:00.000Z",
  },
  {
    _id: "m4",
    pharmacyId: "showcase",
    brandName: "Pan-D",
    genericSalt: "Pantoprazole (40mg) + Domperidone (30mg)",
    manufacturer: "Alkem Laboratories",
    packSize: "Strip of 15 capsules",
    category: "Fever & Pain",
    stockStatus: "IN_STOCK",
    quantity: 74,
    ptr: 135.0,
    ptc: 168.0,
    mrp: 199.0,
    updatedAt: "2026-12-24T09:30:00.000Z",
  },
  {
    _id: "m5",
    pharmacyId: "showcase",
    brandName: "Azithral 500",
    genericSalt: "Azithromycin (500mg)",
    manufacturer: "Alembic Pharmaceuticals",
    packSize: "Strip of 5 tablets",
    category: "Antibiotics",
    stockStatus: "LOW_STOCK",
    quantity: 7,
    ptr: 94.0,
    ptc: 118.0,
    mrp: 132.45,
    updatedAt: "2026-12-24T09:30:00.000Z",
  },
  {
    _id: "m6",
    pharmacyId: "showcase",
    brandName: "Shelcal 500",
    genericSalt: "Calcium (500mg) + Vitamin D3 (250IU)",
    manufacturer: "Torrent Pharmaceuticals",
    packSize: "Strip of 15 tablets",
    category: "Cardiac",
    stockStatus: "IN_STOCK",
    quantity: 52,
    ptr: 98.4,
    ptc: 124.0,
    mrp: 138.6,
    updatedAt: "2026-12-24T09:30:00.000Z",
  },
  {
    _id: "m7",
    pharmacyId: "showcase",
    brandName: "Montair-LC",
    genericSalt: "Montelukast (10mg) + Levocetirizine (5mg)",
    manufacturer: "Cipla Ltd",
    packSize: "Strip of 10 tablets",
    category: "Respiratory",
    stockStatus: "IN_STOCK",
    quantity: 45,
    ptr: 151.0,
    ptc: 190.0,
    mrp: 215.0,
    updatedAt: "2026-12-24T09:30:00.000Z",
  },
  {
    _id: "m8",
    pharmacyId: "showcase",
    brandName: "Moxicip Eye Drops",
    genericSalt: "Moxifloxacin (0.5% w/v)",
    manufacturer: "Cipla Ltd",
    packSize: "Bottle of 5 ml",
    category: "Eye Care",
    stockStatus: "OUT_OF_STOCK",
    quantity: 0,
    ptr: 78.0,
    ptc: 98.0,
    mrp: 110.5,
    updatedAt: "2026-12-24T09:30:00.000Z",
  },
  {
    _id: "m9",
    pharmacyId: "showcase",
    brandName: "Telma 40",
    genericSalt: "Telmisartan (40mg)",
    manufacturer: "Glenmark Pharmaceuticals",
    packSize: "Strip of 15 tablets",
    category: "Cardiac",
    stockStatus: "IN_STOCK",
    quantity: 55,
    ptr: 152.0,
    ptc: 192.0,
    mrp: 224.0,
    updatedAt: "2026-12-24T09:30:00.000Z",
  },
  {
    _id: "m10",
    pharmacyId: "showcase",
    brandName: "Ecosprin 75",
    genericSalt: "Aspirin (75mg)",
    manufacturer: "USV Pvt Ltd",
    packSize: "Strip of 14 tablets",
    category: "Cardiac",
    stockStatus: "IN_STOCK",
    quantity: 110,
    ptr: 3.9,
    ptc: 4.8,
    mrp: 5.5,
    updatedAt: "2026-12-24T09:30:00.000Z",
  },
  {
    _id: "m11",
    pharmacyId: "showcase",
    brandName: "Asthalin Inhaler",
    genericSalt: "Salbutamol (100mcg)",
    manufacturer: "Cipla Ltd",
    packSize: "200 MDI Inhaler",
    category: "Respiratory",
    stockStatus: "IN_STOCK",
    quantity: 26,
    ptr: 112.0,
    ptc: 140.0,
    mrp: 162.8,
    updatedAt: "2026-12-24T09:30:00.000Z",
  },
  {
    _id: "m12",
    pharmacyId: "showcase",
    brandName: "Metolar XR 50",
    genericSalt: "Metoprolol Succinate (50mg)",
    manufacturer: "Cipla Ltd",
    packSize: "Strip of 15 tablets",
    category: "Cardiac",
    stockStatus: "LOW_STOCK",
    quantity: 5,
    ptr: 68.0,
    ptc: 86.0,
    mrp: 102.0,
    updatedAt: "2026-12-24T09:30:00.000Z",
  },
];

async function getHomeShowcase(requestedSlug?: string) {
  try {
    await connectDB();
    const stores = await Pharmacy.find({ isActive: true })
      .sort({ createdAt: 1 })
      .lean<PharmacyDocument[]>();

    if (stores.length === 0) {
      return {
        pharmacy: FALLBACK_SHOWCASE_PHARMACY,
        medicines: FALLBACK_SHOWCASE_MEDICINES,
        stores: [] as PharmacyDTO[],
        isSeeded: false,
      };
    }

    const active =
      (requestedSlug && stores.find((s) => s.slug === requestedSlug)) ||
      stores.find((s) => s.storeType === "hospital") ||
      stores[0];

    const serialized = serializePharmacy(active);
    const { medicines, totalMedicines, categories } =
      await loadPublicPharmacyStockPage(serialized._id, 8);

    return {
      pharmacy: serialized,
      medicines,
      totalMedicines,
      categories,
      stores: stores.map(serializePharmacy),
      isSeeded: true,
    };
  } catch {
    return {
      pharmacy: FALLBACK_SHOWCASE_PHARMACY,
      medicines: FALLBACK_SHOWCASE_MEDICINES,
      totalMedicines: FALLBACK_SHOWCASE_MEDICINES.length,
      categories: [
        "Fever & Pain",
        "Antibiotics",
        "Diabetes Care",
        "Cardiac",
        "Respiratory",
        "Eye Care",
      ],
      stores: [] as PharmacyDTO[],
      isSeeded: false,
    };
  }
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ store?: string }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const { pharmacy } = await getHomeShowcase(sp.store);
  const iconUrl = pharmacy.logoUrl
    ? normalizeDisplayImageUrl(pharmacy.logoUrl)
    : "/icon.svg";

  return {
    title: `${pharmacy.name} | UP FSDA Public Portal`,
    icons: {
      icon: iconUrl,
      shortcut: iconUrl,
      apple: iconUrl,
    },
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ store?: string; mode?: string }>;
}) {
  const sp = await searchParams;
  const {
    pharmacy,
    medicines,
    totalMedicines,
    categories,
    isSeeded,
  } = await getHomeShowcase(sp.store);

  // Allow instant Retail vs Hospital preview toggle on root showcase when unseeded
  const effectivePharmacy: PharmacyDTO =
    !isSeeded && sp.mode === "retail"
      ? { ...pharmacy, storeType: "retail" }
      : pharmacy;

  const officialUrl = isSeeded
    ? getPharmacyPublicUrl(effectivePharmacy)
    : "https://arogya-hospital.fsdacomply.in";

  const dashboardHref = isSeeded
    ? `/p/${effectivePharmacy.slug}/dashboard`
    : "/login";

  return (
    <PublicPharmacySite
      pharmacy={effectivePharmacy}
      initialMedicines={medicines}
      initialTotalMedicines={totalMedicines}
      initialCategories={categories}
      pageSize={8}
      officialUrl={officialUrl}
      dashboardHref={dashboardHref}
      complianceState={
        isSeeded
          ? getComplianceStatus(effectivePharmacy.lastStockUpdatedAt).state
          : "compliant"
      }
    />
  );
}
