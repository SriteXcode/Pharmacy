import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  getComplianceStatus,
  getPharmacyPublicUrl,
} from "@/lib/tenant";
import {
  getCachedPharmacyByHost,
  getCachedPharmacyReviews,
  getCachedPublicStockPage,
} from "@/lib/cached-data";
import { normalizeDisplayImageUrl } from "@/lib/media-url";
import { PublicPharmacySite } from "@/components/PublicPharmacySite";
import { PharmacyPublicLoadingSkeleton } from "@/components/PharmacySkeleton";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ mode: string; hostKey: string }>;
}): Promise<Metadata> {
  const { mode, hostKey } = await params;
  if (mode !== "sub" && mode !== "domain") return {};

  const pharmacy = await getCachedPharmacyByHost(mode, hostKey);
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

async function TenantPublicContent({
  params,
}: {
  params: Promise<{ mode: string; hostKey: string }>;
}) {
  await connection();
  const { mode, hostKey } = await params;
  if (mode !== "sub" && mode !== "domain") {
    notFound();
  }

  const pharmacy = await getCachedPharmacyByHost(mode, hostKey);
  if (!pharmacy) {
    notFound();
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
      dashboardHref="/dashboard"
      complianceState={getComplianceStatus(pharmacy.lastStockUpdatedAt).state}
    />
  );
}

export default function TenantPublicPage({
  params,
}: {
  params: Promise<{ mode: string; hostKey: string }>;
}) {
  return (
    <Suspense fallback={<PharmacyPublicLoadingSkeleton />}>
      <TenantPublicContent params={params} />
    </Suspense>
  );
}
