import { NextResponse } from "next/server";
import { getSignedCloudinaryPdfDownloadUrl } from "@/lib/cloudinary";
import { NPPA_CIRCULAR_PDF_URL } from "@/lib/media-url";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

export async function GET(request: Request) {
  const rl = await checkRateLimit({
    namespace: "doc_view",
    identifier: getClientIp(request),
    limit: 60,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl);
  }

  const { searchParams } = new URL(request.url);
  const rawUrl = (searchParams.get("url") || "").trim();
  const download = searchParams.get("download") === "1";

  const isNppaCircular = rawUrl === NPPA_CIRCULAR_PDF_URL;
  const targetUrl = isNppaCircular
    ? NPPA_CIRCULAR_PDF_URL
    : getSignedCloudinaryPdfDownloadUrl(rawUrl);

  if (!targetUrl) {
    return NextResponse.json(
      { error: "Invalid or unauthorized document URL." },
      { status: 400 }
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl);
  } catch {
    return NextResponse.json(
      { error: "Failed to reach upstream document server." },
      { status: 502 }
    );
  }

  if (!upstream.ok) {
    return NextResponse.json(
      { error: `Failed to fetch document (${upstream.status}).` },
      { status: upstream.status }
    );
  }

  const filename = isNppaCircular
    ? "nppa-om-04-02-2025.pdf"
    : "compliance-document.pdf";
  const buffer = await upstream.arrayBuffer();
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": download
        ? `attachment; filename="${filename}"`
        : `inline; filename="${filename}"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
