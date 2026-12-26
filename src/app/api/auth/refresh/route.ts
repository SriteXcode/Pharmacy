import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ACCESS_TOKEN_TTL_SEC,
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_TTL_SEC,
  rotateRefreshSession,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

function isSecureRequest(request: Request): boolean {
  return (
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https://")
  );
}

function clearAuthCookies(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  response.cookies.set(REFRESH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

function setRotatedCookies(
  response: NextResponse,
  accessToken: string,
  refreshToken: string,
  isHttps: boolean
) {
  response.cookies.set(SESSION_COOKIE_NAME, accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: ACCESS_TOKEN_TTL_SEC,
  });
  response.cookies.set(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: REFRESH_TOKEN_TTL_SEC,
  });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({
    namespace: "auth_refresh",
    identifier: ip,
    limit: 30,
    windowSeconds: 900,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl);
  }

  const cookieStore = await cookies();
  const rawRefresh = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
  if (!rawRefresh) {
    const res = NextResponse.json(
      { error: "No active refresh token" },
      { status: 401 }
    );
    clearAuthCookies(res);
    return res;
  }

  const rotated = await rotateRefreshSession(rawRefresh, {
    ip,
    userAgent: request.headers.get("user-agent") || "",
  });
  if (!rotated) {
    const res = NextResponse.json(
      { error: "Refresh session expired or revoked. Please sign in again." },
      { status: 401 }
    );
    clearAuthCookies(res);
    return res;
  }

  const res = NextResponse.json({ ok: true, user: rotated.user });
  setRotatedCookies(
    res,
    rotated.accessToken,
    rotated.refreshToken,
    isSecureRequest(request)
  );
  return res;
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({
    namespace: "auth_refresh",
    identifier: ip,
    limit: 30,
    windowSeconds: 900,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl);
  }

  const url = new URL(request.url);
  const rawNext = url.searchParams.get("next") || "/dashboard";
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/dashboard";

  const cookieStore = await cookies();
  const rawRefresh = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
  if (!rawRefresh) {
    const res = NextResponse.redirect(new URL("/login", request.url));
    clearAuthCookies(res);
    return res;
  }

  const rotated = await rotateRefreshSession(rawRefresh, {
    ip,
    userAgent: request.headers.get("user-agent") || "",
  });
  if (!rotated) {
    const res = NextResponse.redirect(new URL("/login", request.url));
    clearAuthCookies(res);
    return res;
  }

  const res = NextResponse.redirect(new URL(safeNext, request.url));
  setRotatedCookies(
    res,
    rotated.accessToken,
    rotated.refreshToken,
    isSecureRequest(request)
  );
  return res;
}
