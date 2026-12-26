interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

declare global {
  var upFsdaMemoryRedis: Map<string, MemoryEntry> | undefined;
}

const memStore: Map<string, MemoryEntry> =
  globalThis.upFsdaMemoryRedis ?? new Map<string, MemoryEntry>();
globalThis.upFsdaMemoryRedis = memStore;

function getUpstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

export function isRedisConfigured(): boolean {
  return Boolean(getUpstashConfig());
}

async function upstashPipeline(
  commands: (string | number)[][]
): Promise<{ result: unknown }[] | null> {
  const cfg = getUpstashConfig();
  if (!cfg) return null;

  try {
    const res = await fetch(`${cfg.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result: unknown }[];
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function purgeIfExpired(key: string): MemoryEntry | null {
  const entry = memStore.get(key);
  if (!entry) return null;
  if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
    memStore.delete(key);
    return null;
  }
  return entry;
}

export async function redisGet<T = unknown>(key: string): Promise<T | null> {
  const piped = await upstashPipeline([["GET", key]]);
  if (piped) {
    const raw = piped[0]?.result;
    if (typeof raw !== "string" || !raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as unknown as T;
    }
  }

  const entry = purgeIfExpired(key);
  if (!entry) return null;
  try {
    return JSON.parse(entry.value) as T;
  } catch {
    return entry.value as unknown as T;
  }
}

export async function redisSet(
  key: string,
  value: unknown,
  ttlSeconds = 300
): Promise<void> {
  const serialized = typeof value === "string" ? value : JSON.stringify(value);
  const piped = await upstashPipeline([
    ttlSeconds > 0
      ? ["SET", key, serialized, "EX", ttlSeconds]
      : ["SET", key, serialized],
  ]);
  if (piped) return;

  memStore.set(key, {
    value: serialized,
    expiresAt: ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
  });
}

export async function redisDel(...keys: string[]): Promise<void> {
  const clean = keys.filter(Boolean);
  if (clean.length === 0) return;

  await upstashPipeline([["DEL", ...clean]]);
  for (const k of clean) {
    memStore.delete(k);
  }
}

/** Atomically increments a counter with TTL for fixed-window rate limiting. */
export async function redisIncrWithWindow(
  key: string,
  windowSeconds: number
): Promise<{ count: number; ttlRemaining: number }> {
  const piped = await upstashPipeline([
    ["INCR", key],
    ["TTL", key],
  ]);
  if (piped) {
    const count = Number(piped[0]?.result ?? 1);
    let ttl = Number(piped[1]?.result ?? -1);
    if (count === 1 || ttl < 0) {
      await upstashPipeline([["EXPIRE", key, windowSeconds]]);
      ttl = windowSeconds;
    }
    return { count, ttlRemaining: Math.max(1, ttl) };
  }

  const now = Date.now();
  const existing = purgeIfExpired(key);
  if (!existing) {
    memStore.set(key, {
      value: "1",
      expiresAt: now + windowSeconds * 1000,
    });
    return { count: 1, ttlRemaining: windowSeconds };
  }

  const next = (Number(existing.value) || 0) + 1;
  memStore.set(key, {
    value: String(next),
    expiresAt: existing.expiresAt,
  });
  const remaining =
    existing.expiresAt !== null
      ? Math.max(1, Math.ceil((existing.expiresAt - now) / 1000))
      : windowSeconds;

  return { count: next, ttlRemaining: remaining };
}
