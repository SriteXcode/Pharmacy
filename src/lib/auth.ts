import crypto from "crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { connectDB } from "@/lib/db";
import { RefreshSession } from "@/models/RefreshSession";
import { User, type UserDocument } from "@/models/User";
import { redisGet, redisSet } from "@/lib/redis";

export const SESSION_COOKIE_NAME = "fsda_session";
export const REFRESH_COOKIE_NAME = "fsda_refresh";

export const ACCESS_TOKEN_TTL_SEC = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_SEC = 30 * 24 * 60 * 60; // 30 days

export type UserRole = "superadmin" | "owner" | "staff";
export type AccessLevel = "admin" | "stock_only";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  accessLevel: AccessLevel;
  pharmacyId: string | null;
  sid?: string;
}

interface RefreshJwtPayload {
  userId: string;
  familyId: string;
  jti: string;
  type: "refresh";
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "fallback-dev-secret-change-me";
  return new TextEncoder().encode(secret);
}

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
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
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SEC}s`)
    .sign(getJwtSecret());
}

async function signRefreshToken(payload: RefreshJwtPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TOKEN_TTL_SEC}s`)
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
      sid: payload.sid ? String(payload.sid) : undefined,
    };
  } catch {
    return null;
  }
}

async function verifyRefreshToken(
  token: string
): Promise<RefreshJwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (payload.type !== "refresh" || !payload.familyId || !payload.userId) {
      return null;
    }
    return {
      userId: String(payload.userId),
      familyId: String(payload.familyId),
      jti: String(payload.jti || ""),
      type: "refresh",
    };
  } catch {
    return null;
  }
}

export async function issueAuthTokens(
  user: SessionPayload,
  meta?: { userAgent?: string; ip?: string }
): Promise<{ accessToken: string; refreshToken: string; familyId: string }> {
  const familyId = crypto.randomUUID();
  const jti = crypto.randomUUID();

  const [accessToken, refreshToken] = await Promise.all([
    signSessionToken({ ...user, sid: familyId }),
    signRefreshToken({
      userId: user.userId,
      familyId,
      jti,
      type: "refresh",
    }),
  ]);

  await connectDB();
  await RefreshSession.create({
    familyId,
    userId: user.userId,
    tokenHash: sha256(refreshToken),
    previousTokenHash: "",
    isRevoked: false,
    userAgent: (meta?.userAgent || "").slice(0, 200),
    ip: (meta?.ip || "").slice(0, 64),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SEC * 1000),
  });

  return { accessToken, refreshToken, familyId };
}

/**
 * Rotates a refresh token with reuse/replay detection.
 * If an older (already-rotated) refresh token is presented again, the entire
 * session family is immediately revoked to block token theft.
 */
export async function rotateRefreshSession(
  rawRefreshToken: string,
  meta?: { userAgent?: string; ip?: string }
): Promise<{
  user: SessionPayload;
  accessToken: string;
  refreshToken: string;
} | null> {
  const decoded = await verifyRefreshToken(rawRefreshToken);
  if (!decoded) return null;

  const isBlacklisted = await redisGet<boolean>(
    `revoked_family:${decoded.familyId}`
  );
  if (isBlacklisted) return null;

  await connectDB();
  const sessionDoc = await RefreshSession.findOne({
    familyId: decoded.familyId,
  });
  if (!sessionDoc || sessionDoc.isRevoked) {
    return null;
  }
  if (new Date(sessionDoc.expiresAt).getTime() <= Date.now()) {
    return null;
  }

  const presentedHash = sha256(rawRefreshToken);

  // Reuse detection: older rotated token was replayed -> revoke whole family
  if (
    presentedHash !== sessionDoc.tokenHash ||
    (sessionDoc.previousTokenHash &&
      presentedHash === sessionDoc.previousTokenHash)
  ) {
    sessionDoc.isRevoked = true;
    await sessionDoc.save();
    await redisSet(
      `revoked_family:${decoded.familyId}`,
      true,
      REFRESH_TOKEN_TTL_SEC
    );
    return null;
  }

  const dbUser = await User.findById(decoded.userId).lean<UserDocument>();
  if (!dbUser || dbUser.isActive === false) {
    sessionDoc.isRevoked = true;
    await sessionDoc.save();
    return null;
  }

  const payload: SessionPayload = {
    userId: dbUser._id.toString(),
    email: dbUser.email,
    name: dbUser.name,
    role:
      dbUser.role === "superadmin"
        ? "superadmin"
        : dbUser.role === "staff"
          ? "staff"
          : "owner",
    accessLevel: dbUser.accessLevel === "stock_only" ? "stock_only" : "admin",
    pharmacyId: dbUser.pharmacyId ? dbUser.pharmacyId.toString() : null,
    sid: decoded.familyId,
  };

  const nextRefreshToken = await signRefreshToken({
    userId: payload.userId,
    familyId: decoded.familyId,
    jti: crypto.randomUUID(),
    type: "refresh",
  });
  const nextAccessToken = await signSessionToken(payload);

  sessionDoc.previousTokenHash = sessionDoc.tokenHash;
  sessionDoc.tokenHash = sha256(nextRefreshToken);
  sessionDoc.expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SEC * 1000);
  if (meta?.ip) sessionDoc.ip = meta.ip.slice(0, 64);
  if (meta?.userAgent) sessionDoc.userAgent = meta.userAgent.slice(0, 200);
  await sessionDoc.save();

  return {
    user: payload,
    accessToken: nextAccessToken,
    refreshToken: nextRefreshToken,
  };
}

export async function revokeRefreshSession(
  rawRefreshToken: string | undefined
): Promise<void> {
  if (!rawRefreshToken) return;
  const decoded = await verifyRefreshToken(rawRefreshToken);
  if (!decoded) return;

  await redisSet(
    `revoked_family:${decoded.familyId}`,
    true,
    REFRESH_TOKEN_TTL_SEC
  );
  await connectDB();
  await RefreshSession.updateOne(
    { familyId: decoded.familyId },
    { $set: { isRevoked: true } }
  );
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = await verifySessionToken(token);
  if (!payload) return null;

  if (payload.sid) {
    const revoked = await redisGet<boolean>(`revoked_family:${payload.sid}`);
    if (revoked) return null;
  }

  return payload;
}

export async function hasValidRefreshCookie(): Promise<boolean> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
  if (!raw) return false;
  const decoded = await verifyRefreshToken(raw);
  return Boolean(decoded);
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
