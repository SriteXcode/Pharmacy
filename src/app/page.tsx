import type { Metadata } from "next";
import {
  getCachedHomeDemoSlugs,
  getCachedPlans,
  getCachedPlatformReviews,
  getCachedPricingDisplaySettings,
} from "@/lib/cached-data";
import { PlatformLandingPage } from "@/components/PlatformLandingPage";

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
  const [
    plans,
    pricingDisplaySettings,
    { retailDemoSlug, hospitalDemoSlug },
    platformReviews,
  ] = await Promise.all([
    getCachedPlans(),
    getCachedPricingDisplaySettings(),
    getCachedHomeDemoSlugs(),
    getCachedPlatformReviews(),
  ]);

  return (
    <PlatformLandingPage
      plans={plans}
      pricingDisplaySettings={pricingDisplaySettings}
      retailDemoSlug={retailDemoSlug}
      hospitalDemoSlug={hospitalDemoSlug}
      initialReviews={platformReviews}
    />
  );
}
