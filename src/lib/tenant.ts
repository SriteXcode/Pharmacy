import { connectDB } from "@/lib/db";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";

export type ComplianceState = "compliant" | "due_soon" | "overdue" | "never_updated";

export interface ComplianceStatus {
  state: ComplianceState;
  daysSinceUpdate: number | null;
  daysRemaining: number | null;
}

export function getComplianceStatus(
  lastStockUpdatedAt: Date | string | null | undefined
): ComplianceStatus {
  if (!lastStockUpdatedAt) {
    return { state: "never_updated", daysSinceUpdate: null, daysRemaining: 0 };
  }

  const updated = new Date(lastStockUpdatedAt);
  const diffMs = Math.max(0, Date.now() - updated.getTime());
  const daysSinceUpdate = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const daysRemaining = Math.max(0, 7 - daysSinceUpdate);

  if (daysSinceUpdate >= 7) {
    return { state: "overdue", daysSinceUpdate, daysRemaining: 0 };
  }
  if (daysSinceUpdate >= 5) {
    return { state: "due_soon", daysSinceUpdate, daysRemaining };
  }
  return { state: "compliant", daysSinceUpdate, daysRemaining };
}

export function getRootDomain(): string {
  return (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000").toLowerCase();
}

export function getPharmacyPublicUrl(pharmacy: {
  slug: string;
  customDomain?: string | null;
}): string {
  if (pharmacy.customDomain) {
    const clean = pharmacy.customDomain.replace(/^https?:\/\//, "").trim();
    return `https://${clean}`;
  }
  const root = getRootDomain();
  const protocol = root.includes("localhost") || root.startsWith("127.") ? "http" : "https";
  // Shared .vercel.app domains do not support sub-subdomains; fall back to /p/<slug> until a custom root domain is linked
  if (root.endsWith(".vercel.app")) {
    return `${protocol}://${root}/p/${pharmacy.slug}`;
  }
  return `${protocol}://${pharmacy.slug}.${root}`;
}

export function getPharmacyPreviewUrl(slug: string): string {
  const root = getRootDomain();
  const protocol = root.includes("localhost") || root.startsWith("127.") ? "http" : "https";
  return `${protocol}://${root}/p/${slug}`;
}

export async function resolvePharmacyByHost(
  mode: "sub" | "domain",
  hostKey: string
): Promise<PharmacyDocument | null> {
  await connectDB();
  const normalized = decodeURIComponent(hostKey).toLowerCase().trim();

  if (mode === "sub") {
    return Pharmacy.findOne({ slug: normalized, isActive: true }).lean<PharmacyDocument>();
  }

  const bareDomain = normalized.replace(/^www\./, "");
  return Pharmacy.findOne({
    customDomain: { $in: [bareDomain, `www.${bareDomain}`] },
    isActive: true,
  }).lean<PharmacyDocument>();
}

export async function resolvePharmacyBySlug(
  slug: string
): Promise<PharmacyDocument | null> {
  await connectDB();
  return Pharmacy.findOne({
    slug: slug.toLowerCase().trim(),
    isActive: true,
  }).lean<PharmacyDocument>();
}
