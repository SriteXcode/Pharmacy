import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getComplianceStatus,
  getPharmacyPublicUrl,
  resolvePharmacyByHost,
} from "@/lib/tenant";
import {
  loadPublicPharmacyStockPage,
  serializePharmacy,
} from "@/lib/serializers";
import { normalizeDisplayImageUrl } from "@/lib/media-url";
import { PublicPharmacySite } from "@/components/PublicPharmacySite";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ mode: string; hostKey: string }>;
}): Promise<Metadata> {
  const { mode, hostKey } = await params;
  if (mode !== "sub" && mode !== "domain") return {};

  const pharmacyDoc = await resolvePharmacyByHost(mode, hostKey);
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

export default async function TenantPublicPage({
  params,
}: {
  params: Promise<{ mode: string; hostKey: string }>;
}) {
  const { mode, hostKey } = await params;
  if (mode !== "sub" && mode !== "domain") {
    notFound();
  }

  const pharmacyDoc = await resolvePharmacyByHost(mode, hostKey);
  if (!pharmacyDoc) {
    notFound();
  }

  const pharmacy = serializePharmacy(pharmacyDoc);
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
      dashboardHref="/dashboard"
      complianceState={getComplianceStatus(pharmacy.lastStockUpdatedAt).state}
    />
  );
}
