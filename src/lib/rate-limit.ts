interface Bucket {
  timestamps: number[];
  lastSeen: number;
}

const MAX_BUCKETS = 10_000;

const globalRateStore = globalThis as typeof globalThis & {
  __skillswapRateBuckets?: Map<string, Bucket>;
};

export function getClientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "local";
}

function pruneBuckets(store: Map<string, Bucket>, now: number, windowMs: number): void {
  const cutoff = now - windowMs;
  for (const [k, b] of store.entries()) {
    if (b.lastSeen <= cutoff) {
      store.delete(k);
    }
  }
  // Hard cap protection so 50k unique IPs cannot exhaust memory
  if (store.size >= MAX_BUCKETS) {
    const overflow = store.size - Math.floor(MAX_BUCKETS * 0.8);
    let removed = 0;
    for (const k of store.keys()) {
      store.delete(k);
      removed++;
      if (removed >= overflow) break;
    }
  }
}

export function checkRateLimit(
  key: string,
  maxRequests = 20,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  if (!globalRateStore.__skillswapRateBuckets) {
    globalRateStore.__skillswapRateBuckets = new Map<string, Bucket>();
  }
  const store = globalRateStore.__skillswapRateBuckets;
  const now = Date.now();
  const cutoff = now - windowMs;

  if (store.size >= MAX_BUCKETS) {
    pruneBuckets(store, now, windowMs);
  }

  const bucket = store.get(key) ?? { timestamps: [], lastSeen: now };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);
  bucket.lastSeen = now;

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(key, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);
  return { allowed: true, retryAfterSec: 0 };
}
