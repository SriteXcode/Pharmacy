import { NextResponse } from "next/server";
import { getSignedCloudinaryPdfDownloadUrl } from "@/lib/cloudinary";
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
  const rawUrl = searchParams.get("url") || "";
  const download = searchParams.get("download") === "1";

  const signedUrl = getSignedCloudinaryPdfDownloadUrl(rawUrl);
  if (!signedUrl) {
    return NextResponse.json(
      { error: "Invalid or unauthorized document URL." },
      { status: 400 }
    );
  }

  const upstream = await fetch(signedUrl);
  if (!upstream.ok) {
    return NextResponse.json(
      { error: `Failed to fetch document (${upstream.status}).` },
      { status: upstream.status }
    );
  }

  const buffer = await upstream.arrayBuffer();
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": download
        ? 'attachment; filename="compliance-document.pdf"'
        : 'inline; filename="compliance-document.pdf"',
      "Cache-Control": "public, max-age=300",
    },
  });
}
