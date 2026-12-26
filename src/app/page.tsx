import type { Metadata } from "next";
import { connectDB } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";
import { ensureDefaultPlans } from "@/models/PlanConfig";
import { PlatformLandingPage } from "@/components/PlatformLandingPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "DigitalPharmacy | UP FSDA Circular 3208 Pharmacy Websites & QR Portals",
  description:
    "24-hour UP FSDA Circular FSDA/OC/2026-27/3208 compliance portal for retail medical stores and hospital pharmacies across all 75 districts of Uttar Pradesh.",
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },
};

export default async function HomePage() {
  const plans = await ensureDefaultPlans();

  let retailDemoSlug = "sharma-medical";
  let hospitalDemoSlug = "arogya-hospital";

  try {
    await connectDB();
    const [retailDoc, hospitalDoc] = await Promise.all([
      Pharmacy.findOne({ isActive: true, storeType: "retail" })
        .sort({ createdAt: 1 })
        .select("slug")
        .lean(),
      Pharmacy.findOne({ isActive: true, storeType: "hospital" })
        .sort({ createdAt: 1 })
        .select("slug")
        .lean(),
    ]);

    if (retailDoc?.slug) retailDemoSlug = retailDoc.slug;
    if (hospitalDoc?.slug) hospitalDemoSlug = hospitalDoc.slug;
  } catch {
    // Keep default demo slugs if DB is not seeded yet
  }

  return (
    <PlatformLandingPage
      plans={plans}
      retailDemoSlug={retailDemoSlug}
      hospitalDemoSlug={hospitalDemoSlug}
    />
  );
}
