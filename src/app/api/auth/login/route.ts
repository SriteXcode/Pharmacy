import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import {
  ACCESS_TOKEN_TTL_SEC,
  issueAuthTokens,
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_TTL_SEC,
  SESSION_COOKIE_NAME,
  type SessionPayload,
  verifyPassword,
} from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  rateLimitHeaders,
} from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const body = await request.json();
    const email = String(body.email || "").toLowerCase().trim();
    const password = String(body.password || "");
    const scopedPharmacyId = body.pharmacyId ? String(body.pharmacyId) : null;

    const rl = await checkRateLimit({
      namespace: "auth_login",
      identifier: `${ip}:${email || "anon"}`,
      limit: 10,
      windowSeconds: 900,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl,
        "Too many login attempts. Please wait a few minutes before retrying."
      );
    }

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    await connectDB();
    const user = await User.findOne({ email });
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401, headers: rateLimitHeaders(rl) }
      );
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401, headers: rateLimitHeaders(rl) }
      );
    }

    if (user.isActive === false) {
      return NextResponse.json(
        { error: "Your access has been disabled by the store owner." },
        { status: 403 }
      );
    }

    const userPharmacyId = user.pharmacyId ? user.pharmacyId.toString() : null;
    if (
      scopedPharmacyId &&
      user.role !== "superadmin" &&
      userPharmacyId !== scopedPharmacyId
    ) {
      return NextResponse.json(
        { error: "This account does not belong to this pharmacy." },
        { status: 403 }
      );
    }

    const sessionUser: SessionPayload = {
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      accessLevel: user.accessLevel === "stock_only" ? "stock_only" : "admin",
      pharmacyId: userPharmacyId,
    };

    const { accessToken, refreshToken, familyId } = await issueAuthTokens(
      sessionUser,
      {
        ip,
        userAgent: request.headers.get("user-agent") || "",
      }
    );

    const response = NextResponse.json({
      user: { ...sessionUser, sid: familyId },
    });

    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");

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

    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Failed to process login." },
      { status: 500 }
    );
  }
}
