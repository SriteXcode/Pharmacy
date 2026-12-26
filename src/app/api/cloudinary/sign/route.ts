import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  createSignedUploadParams,
  isCloudinaryConfigured,
} from "@/lib/cloudinary";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit({
    namespace: "cloudinary_sign",
    identifier: `${session.userId}:${getClientIp(request)}`,
    limit: 25,
    windowSeconds: 300,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl, "Upload limit reached. Please wait a few minutes.");
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      {
        error:
          "Cloudinary is not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to .env.local, or paste a direct image URL.",
      },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const folder =
    typeof body.folder === "string" && body.folder.trim()
      ? body.folder.trim()
      : "up-fsda-pharmacies";

  const params = createSignedUploadParams(folder);
  return NextResponse.json(params);
}
