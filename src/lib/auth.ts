import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "fsda_session";

export type UserRole = "superadmin" | "owner" | "staff";
export type AccessLevel = "admin" | "stock_only";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  accessLevel: AccessLevel;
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
    const role: UserRole =
      payload.role === "superadmin"
        ? "superadmin"
        : payload.role === "staff"
          ? "staff"
          : "owner";
    const accessLevel: AccessLevel =
      payload.accessLevel === "stock_only" ? "stock_only" : "admin";

    return {
      userId: String(payload.userId),
      email: String(payload.email),
      name: String(payload.name),
      role,
      accessLevel,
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

export function canManagePharmacyUsers(
  session: SessionPayload | null,
  pharmacyId: string
): boolean {
  if (!session) return false;
  if (session.role === "superadmin") return true;
  return session.role === "owner" && session.pharmacyId === pharmacyId;
}

export function canEditPharmacyProfile(
  session: SessionPayload | null,
  pharmacyId: string
): boolean {
  if (!canAccessPharmacy(session, pharmacyId)) return false;
  if (session?.role === "superadmin") return true;
  return session?.accessLevel !== "stock_only";
}
