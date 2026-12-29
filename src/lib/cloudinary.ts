import { v2 as cloudinary } from "cloudinary";

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export function createSignedUploadParams(folder = "up-fsda-pharmacies") {
  if (!isCloudinaryConfigured()) {
    throw new Error("Cloudinary environment variables are not configured.");
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  const timestamp = Math.round(Date.now() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    process.env.CLOUDINARY_API_SECRET!
  );

  return {
    timestamp,
    signature,
    folder,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME!,
    apiKey: process.env.CLOUDINARY_API_KEY!,
  };
}

/**
 * Ensures Cloudinary image URLs (including iPhone .heic) are delivered with
 * automatic browser-compatible format and quality (`f_auto,q_auto`).
 */
export function normalizeDisplayImageUrl(url: string): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  if (
    trimmed.includes("res.cloudinary.com/") &&
    trimmed.includes("/image/upload/") &&
    !trimmed.toLowerCase().endsWith(".pdf") &&
    !trimmed.toLowerCase().endsWith(".svg")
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
 * Routes Cloudinary PDF URLs through our signed server proxy so browsers can
 * render them inline even when Cloudinary restricts direct PDF CDN delivery.
 */
export function toViewableDocumentUrl(url: string): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  if (
    trimmed.includes("res.cloudinary.com/") &&
    trimmed.toLowerCase().includes(".pdf")
  ) {
    return `/api/documents/view?url=${encodeURIComponent(trimmed)}`;
  }
  return normalizeDisplayImageUrl(trimmed);
}

export function getSignedCloudinaryPdfDownloadUrl(
  cloudinaryUrl: string
): string | null {
  if (!isCloudinaryConfigured()) return null;

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
  let parsed: URL;
  try {
    parsed = new URL(cloudinaryUrl);
  } catch {
    return null;
  }

  if (
    parsed.hostname !== "res.cloudinary.com" ||
    !parsed.pathname.startsWith(`/${cloudName}/`)
  ) {
    return null;
  }

  const uploadMarker = "/upload/";
  const idx = parsed.pathname.indexOf(uploadMarker);
  if (idx === -1) return null;

  const resourceType = parsed.pathname.includes("/raw/upload/")
    ? "raw"
    : "image";
  let rest = parsed.pathname.slice(idx + uploadMarker.length);
  // Strip version prefix like v1798234011/
  rest = rest.replace(/^v\d+\//, "");
  const publicId = rest.replace(/\.pdf$/i, "");
  if (!publicId) return null;

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  return cloudinary.utils.private_download_url(publicId, "pdf", {
    resource_type: resourceType,
    type: "upload",
  });
}
