import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "fsda_session";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: "superadmin" | "owner";
  pharmacyId: string | null;
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "fallback-dev-secret-change-me";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return {
      userId: String(payload.userId),
      email: String(payload.email),
      name: String(payload.name),
      role: payload.role === "superadmin" ? "superadmin" : "owner",
      pharmacyId: payload.pharmacyId ? String(payload.pharmacyId) : null,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function canAccessPharmacy(
  session: SessionPayload | null,
  pharmacyId: string
): boolean {
  if (!session) return false;
  if (session.role === "superadmin") return true;
  return session.pharmacyId === pharmacyId;
}
