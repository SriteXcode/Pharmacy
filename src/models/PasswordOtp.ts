import crypto from "crypto";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const PasswordOtpSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  { timestamps: true }
);

export type PasswordOtpDocument = InferSchemaType<typeof PasswordOtpSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PasswordOtp: Model<PasswordOtpDocument> =
  (mongoose.models.PasswordOtp as Model<PasswordOtpDocument>) ||
  mongoose.model<PasswordOtpDocument>("PasswordOtp", PasswordOtpSchema);

export function hashPasswordOtp(userId: string, otp: string): string {
  const secret =
    process.env.JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "dev-otp-fallback-secret";
  return crypto
    .createHmac("sha256", secret)
    .update(`${userId}:${otp.trim()}`)
    .digest("hex");
}

export function verifyOtpHash(
  userId: string,
  otpInput: string,
  storedHash: string
): boolean {
  const candidate = hashPasswordOtp(userId, otpInput);
  const bufA = Buffer.from(candidate, "hex");
  const bufB = Buffer.from(storedHash, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
