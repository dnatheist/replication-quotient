import { GLOBAL_MODEL_CALLS_PER_HOUR, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS } from "./limits";

type Bucket = { count: number; resetAt: number };

const ipBuckets = new Map<string, Bucket>();
let globalBucket: Bucket = { count: 0, resetAt: Date.now() + 60 * 60 * 1000 };

function take(map: Map<string, Bucket>, key: string, max: number, windowMs: number, now: number): boolean {
  const current = map.get(key);
  if (!current || current.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= max) return false;
  current.count += 1;
  return true;
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "unknown";
}

export function allowScoreRequest(key: string, now = Date.now()): { ok: boolean; retryAfterSec: number } {
  const allowed = take(ipBuckets, key, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS, now);
  if (allowed) return { ok: true, retryAfterSec: 0 };
  const bucket = ipBuckets.get(key);
  const retryAfterSec = bucket ? Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) : 60;
  return { ok: false, retryAfterSec };
}

export function allowModelCall(now = Date.now()): boolean {
  if (globalBucket.resetAt <= now) {
    globalBucket = { count: 0, resetAt: now + 60 * 60 * 1000 };
  }
  if (globalBucket.count >= GLOBAL_MODEL_CALLS_PER_HOUR) return false;
  globalBucket.count += 1;
  return true;
}
