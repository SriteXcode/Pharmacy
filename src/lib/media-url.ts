export const OFFICIAL_ORDER_PDF_URL =
  process.env.NEXT_PUBLIC_OFFICIAL_ORDER_PDF_URL ||
  "https://res.cloudinary.com/dtjkpcuy9/image/upload/v1798314469/up-fsda-official/Pharmacy_Order.pdf";

export const NPPA_CIRCULAR_PDF_URL =
  process.env.NEXT_PUBLIC_NPPA_CIRCULAR_PDF_URL ||
  "https://www.nppaipdms.gov.in/HIS/hisglobal/newassets/documents/guidelines/O.M.%20dt%2004-02-2025on%20para%2024%20and%2025.pdf";

/**
 * Ensures Cloudinary image URLs (including iPhone .heic/.jpg/.png) are delivered
 * in compressed `.webp` format (`f_webp,q_auto`).
 */
export function normalizeDisplayImageUrl(url: string): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  if (
    trimmed.includes("res.cloudinary.com/") &&
    trimmed.includes("/image/upload/") &&
    !trimmed.toLowerCase().includes(".pdf") &&
    !trimmed.toLowerCase().includes(".svg")
  ) {
    if (trimmed.includes("/image/upload/f_auto,q_auto/")) {
      return trimmed.replace(
        "/image/upload/f_auto,q_auto/",
        "/image/upload/f_webp,q_auto/"
      );
    }
    if (!trimmed.includes("/image/upload/f_") && !trimmed.toLowerCase().endsWith(".webp")) {
      return trimmed.replace("/image/upload/", "/image/upload/f_webp,q_auto/");
    }
  }
  return trimmed;
}

/**
 * Routes Cloudinary PDF URLs and the official NPPA circular PDF through our
 * server proxy so browsers can render them inline without CORS/X-Frame blocks.
 */
export function toViewableDocumentUrl(url: string, download = false): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  if (
    trimmed === NPPA_CIRCULAR_PDF_URL ||
    (trimmed.includes("res.cloudinary.com/") &&
      trimmed.toLowerCase().includes(".pdf"))
  ) {
    return `/api/documents/view?url=${encodeURIComponent(trimmed)}${download ? "&download=1" : ""}`;
  }
  return normalizeDisplayImageUrl(trimmed);
}
