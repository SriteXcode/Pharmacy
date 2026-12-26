export const OFFICIAL_ORDER_PDF_URL =
  process.env.NEXT_PUBLIC_OFFICIAL_ORDER_PDF_URL ||
  "https://res.cloudinary.com/dtjkpcuy9/image/upload/v1798314469/up-fsda-official/Pharmacy_Order.pdf";

/**
 * Ensures Cloudinary image URLs (including iPhone .heic) are delivered with
 * browser-compatible format and quality (`f_auto,q_auto`).
 */
export function normalizeDisplayImageUrl(url: string): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  if (
    trimmed.includes("res.cloudinary.com/") &&
    trimmed.includes("/image/upload/") &&
    !trimmed.includes("/image/upload/f_") &&
    !trimmed.toLowerCase().includes(".pdf")
  ) {
    return trimmed.replace("/image/upload/", "/image/upload/f_auto,q_auto/");
  }
  return trimmed;
}

/**
 * Routes Cloudinary PDF URLs through our signed server proxy so browsers can
 * view/embed them inline even when Cloudinary restricts direct PDF CDN delivery.
 */
export function toViewableDocumentUrl(url: string, download = false): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  if (
    trimmed.includes("res.cloudinary.com/") &&
    trimmed.toLowerCase().includes(".pdf")
  ) {
    return `/api/documents/view?url=${encodeURIComponent(trimmed)}${download ? "&download=1" : ""}`;
  }
  return normalizeDisplayImageUrl(trimmed);
}
