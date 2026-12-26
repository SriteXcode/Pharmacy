import { NextResponse } from "next/server";
import { redisIncrWithWindow } from "@/lib/redis";

export interface RateLimitOptions {
  namespace: string;
  identifier: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetSeconds: number;
}

export function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export async function checkRateLimit(
  opts: RateLimitOptions
): Promise<RateLimitResult> {
  const cleanId = opts.identifier.toLowerCase().replace(/[^a-z0-9.:_-]/g, "_");
  const key = `rl:${opts.namespace}:${cleanId}`;
  const { count, ttlRemaining } = await redisIncrWithWindow(
    key,
    opts.windowSeconds
  );

  const remaining = Math.max(0, opts.limit - count);
  return {
    allowed: count <= opts.limit,
    limit: opts.limit,
    remaining,
    resetSeconds: ttlRemaining,
  };
}

export function rateLimitHeaders(res: RateLimitResult): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(res.limit),
    "X-RateLimit-Remaining": String(res.remaining),
    "X-RateLimit-Reset": String(res.resetSeconds),
  };
}

export function rateLimitExceededResponse(
  res: RateLimitResult,
  message = "Too many requests. Please try again later."
) {
  return NextResponse.json(
    { error: message, retryAfterSeconds: res.resetSeconds },
    {
      status: 429,
      headers: {
        ...rateLimitHeaders(res),
        "Retry-After": String(res.resetSeconds),
      },
    }
  );
}
