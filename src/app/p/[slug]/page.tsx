import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  getComplianceStatus,
  getPharmacyPublicUrl,
} from "@/lib/tenant";
import {
  getCachedPharmacyBySlug,
  getCachedPharmacyReviews,
  getCachedPublicStockPage,
} from "@/lib/cached-data";
import { getSession } from "@/lib/auth";
import { normalizeDisplayImageUrl } from "@/lib/media-url";
import { PublicPharmacySite } from "@/components/PublicPharmacySite";
import { PharmacyPublicLoadingSkeleton } from "@/components/PharmacySkeleton";
import type {
  LayoutVariantKey,
  ThemePalette,
  ThemePresetKey,
} from "@/lib/theme-presets";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const pharmacy = await getCachedPharmacyBySlug(slug);
  if (!pharmacy) return {};

  const iconUrl = pharmacy.logoUrl
    ? normalizeDisplayImageUrl(pharmacy.logoUrl)
    : "/icon.svg";

  return {
    title: `${pharmacy.name} | UP FSDA Public Portal`,
    description: `Public UP FSDA Circular FSDA/OC/2026-27/3208 compliance portal for ${pharmacy.name}, ${pharmacy.district}, UP.`,
    icons: {
      icon: iconUrl,
      shortcut: iconUrl,
      apple: iconUrl,
    },
  };
}

async function PreviewPharmacyContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    previewTheme?: string;
    previewLayout?: string;
    previewPalette?: string;
  }>;
}) {
  await connection();
  const { slug } = await params;
  const cachedPharmacy = await getCachedPharmacyBySlug(slug);
  if (!cachedPharmacy) {
    notFound();
  }

  let pharmacy = cachedPharmacy;
  const sp = await searchParams;
  if (sp.previewTheme || sp.previewLayout || sp.previewPalette) {
    const session = await getSession();
    if (session?.role === "superadmin") {
      const validThemes = new Set<ThemePresetKey>([
        "lime",
        "clinical-blue",
        "emerald-care",
        "royal-indigo",
        "warm-amber",
        "custom",
      ]);
      const validLayouts = new Set<LayoutVariantKey>([
        "modern-cards",
        "clinical-table",
        "compact-mobile",
      ]);
      let parsedPalette: ThemePalette | null | undefined =
        pharmacy.customPalette;
      if (sp.previewPalette) {
        try {
          parsedPalette = JSON.parse(sp.previewPalette) as ThemePalette;
        } catch {
          // ignore invalid preview JSON
        }
      }
      pharmacy = {
        ...pharmacy,
        themePreset: validThemes.has(sp.previewTheme as ThemePresetKey)
          ? (sp.previewTheme as ThemePresetKey)
          : pharmacy.themePreset,
        layoutVariant: validLayouts.has(sp.previewLayout as LayoutVariantKey)
          ? (sp.previewLayout as LayoutVariantKey)
          : pharmacy.layoutVariant,
        customPalette: parsedPalette,
      };
    }
  }

  const [{ medicines, totalMedicines, categories }, storeReviews] =
    await Promise.all([
      getCachedPublicStockPage(pharmacy._id, 8),
      getCachedPharmacyReviews(pharmacy._id),
    ]);

  return (
    <PublicPharmacySite
      key={pharmacy._id}
      pharmacy={pharmacy}
      initialMedicines={medicines}
      initialTotalMedicines={totalMedicines}
      initialCategories={categories}
      initialReviews={storeReviews}
      pageSize={8}
      officialUrl={getPharmacyPublicUrl(pharmacy)}
      dashboardHref={`/p/${pharmacy.slug}/dashboard`}
      complianceState={getComplianceStatus(pharmacy.lastStockUpdatedAt).state}
    />
  );
}

export default function PreviewPharmacyPublicPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    previewTheme?: string;
    previewLayout?: string;
    previewPalette?: string;
  }>;
}) {
  return (
    <Suspense fallback={<PharmacyPublicLoadingSkeleton />}>
      <PreviewPharmacyContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
