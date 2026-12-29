import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import {
  ACCESS_TOKEN_TTL_SEC,
  getSession,
  hashPassword,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { User } from "@/models/User";
import { PasswordOtp, verifyOtpHash } from "@/models/PasswordOtp";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user: session });
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const nextName =
      typeof body.name === "string" ? body.name.trim() : session.name;
    const currentPassword =
      typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword =
      typeof body.newPassword === "string" ? body.newPassword : "";
    const otp = typeof body.otp === "string" ? body.otp.trim() : "";

    if (!nextName) {
      return NextResponse.json(
        { error: "Name cannot be empty." },
        { status: 400 }
      );
    }

    await connectDB();
    const user = await User.findById(session.userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      if (!/^\d{6}$/.test(otp)) {
        return NextResponse.json(
          {
            error:
              "Please generate and enter the 6-digit OTP sent to your email.",
          },
          { status: 400 }
        );
      }
      const valid = await verifyPassword(currentPassword, user.passwordHash);
      if (!valid) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }

      const otpRecord = await PasswordOtp.findOne({ userId: user._id });
      if (!otpRecord || otpRecord.expiresAt.getTime() < Date.now()) {
        if (otpRecord) {
          await PasswordOtp.deleteOne({ _id: otpRecord._id });
        }
        return NextResponse.json(
          {
            error:
              "OTP expired or not generated. Please click Send OTP to receive a new code.",
          },
          { status: 400 }
        );
      }

      if (otpRecord.attempts >= 5) {
        await PasswordOtp.deleteOne({ _id: otpRecord._id });
        return NextResponse.json(
          { error: "Too many wrong OTP attempts. Please request a new OTP." },
          { status: 429 }
        );
      }

      if (!verifyOtpHash(user._id.toString(), otp, otpRecord.otpHash)) {
        otpRecord.attempts += 1;
        await otpRecord.save();
        return NextResponse.json(
          { error: "Invalid email OTP. Please check your inbox and retry." },
          { status: 400 }
        );
      }

      await PasswordOtp.deleteOne({ _id: otpRecord._id });
      user.passwordHash = await hashPassword(newPassword);
    }

    user.name = nextName;
    await user.save();

    const updatedPayload = {
      ...session,
      name: user.name,
    };
    const token = await signSessionToken(updatedPayload);
    const response = NextResponse.json({ user: updatedPayload });

    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: ACCESS_TOKEN_TTL_SEC,
    });

    return response;
  } catch (err) {
    console.error("PATCH /api/auth/me error:", err);
    return NextResponse.json(
      { error: "Could not update profile." },
      { status: 500 }
    );
  }
}
