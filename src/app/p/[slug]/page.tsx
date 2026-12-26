import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getComplianceStatus,
  getPharmacyPublicUrl,
  resolvePharmacyBySlug,
} from "@/lib/tenant";
import {
  loadPublicPharmacyStockPage,
  serializePharmacy,
} from "@/lib/serializers";
import { getSession } from "@/lib/auth";
import { normalizeDisplayImageUrl } from "@/lib/media-url";
import { PublicPharmacySite } from "@/components/PublicPharmacySite";
import type { LayoutVariantKey, ThemePalette, ThemePresetKey } from "@/lib/theme-presets";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const pharmacyDoc = await resolvePharmacyBySlug(slug);
  if (!pharmacyDoc) return {};

  const iconUrl = pharmacyDoc.logoUrl
    ? normalizeDisplayImageUrl(pharmacyDoc.logoUrl)
    : "/icon.svg";

  return {
    title: `${pharmacyDoc.name} | UP FSDA Public Portal`,
    description: `Public UP FSDA Circular FSDA/OC/2026-27/3208 compliance portal for ${pharmacyDoc.name}, ${pharmacyDoc.district}, UP.`,
    icons: {
      icon: iconUrl,
      shortcut: iconUrl,
      apple: iconUrl,
    },
  };
}

export default async function PreviewPharmacyPublicPage({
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
  const { slug } = await params;
  const pharmacyDoc = await resolvePharmacyBySlug(slug);
  if (!pharmacyDoc) {
    notFound();
  }

  let pharmacy = serializePharmacy(pharmacyDoc);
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
      let parsedPalette: ThemePalette | null | undefined = pharmacy.customPalette;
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

  const { medicines, totalMedicines, categories } =
    await loadPublicPharmacyStockPage(pharmacy._id, 8);

  return (
    <PublicPharmacySite
      pharmacy={pharmacy}
      initialMedicines={medicines}
      initialTotalMedicines={totalMedicines}
      initialCategories={categories}
      pageSize={8}
      officialUrl={getPharmacyPublicUrl(pharmacy)}
      dashboardHref={`/p/${pharmacy.slug}/dashboard`}
      complianceState={getComplianceStatus(pharmacy.lastStockUpdatedAt).state}
    />
  );
}
