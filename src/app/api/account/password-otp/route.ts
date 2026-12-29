import crypto from "crypto";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { User } from "@/models/User";
import { PasswordOtp, hashPasswordOtp } from "@/models/PasswordOtp";
import { sendPasswordChangeOtpEmail } from "@/lib/mailer";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  if (!domain) return email;
  const head = local.slice(0, Math.min(2, local.length));
  return `${head}***@${domain}`;
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ip = getClientIp(request);
    const rl = await checkRateLimit({
      namespace: "pwd-otp",
      identifier: `${session.userId}:${ip}`,
      limit: 5,
      windowSeconds: 600,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl,
        "Too many OTP requests. Please wait a few minutes and try again."
      );
    }

    await connectDB();
    const user = await User.findById(session.userId).lean();
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const expiresMinutes = 10;
    const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000);
    const otpHash = hashPasswordOtp(user._id.toString(), otp);

    await PasswordOtp.findOneAndUpdate(
      { userId: user._id },
      {
        $set: {
          email: user.email,
          otpHash,
          attempts: 0,
          expiresAt,
        },
      },
      { upsert: true }
    );

    const emailRes = await sendPasswordChangeOtpEmail({
      to: user.email,
      recipientName: user.name,
      otp,
      expiresMinutes,
    });

    if (!emailRes.sent) {
      await PasswordOtp.deleteOne({ userId: user._id });
      return NextResponse.json(
        {
          error:
            emailRes.skippedReason === "SMTP not configured"
              ? "Email delivery (SMTP) is not configured on the server yet."
              : `Could not send OTP email: ${emailRes.skippedReason || "SMTP error"}`,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      maskedEmail: maskEmail(user.email),
      expiresInMinutes: expiresMinutes,
    });
  } catch (err) {
    console.error("POST /api/account/password-otp error:", err);
    return NextResponse.json(
      { error: "Could not generate OTP." },
      { status: 500 }
    );
  }
}
