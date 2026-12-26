import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || "").toLowerCase().trim();
    const password = String(body.password || "");
    const scopedPharmacyId = body.pharmacyId ? String(body.pharmacyId) : null;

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
        { status: 401 }
      );
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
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

    const token = await signSessionToken({
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      accessLevel: user.accessLevel === "stock_only" ? "stock_only" : "admin",
      pharmacyId: userPharmacyId,
    });

    const response = NextResponse.json({
      user: {
        userId: user._id.toString(),
        email: user.email,
        name: user.name,
        role: user.role,
        accessLevel: user.accessLevel === "stock_only" ? "stock_only" : "admin",
        pharmacyId: userPharmacyId,
      },
    });

    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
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
