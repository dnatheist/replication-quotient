import { MAX_PASTE_CHARS } from "./limits";

const METHOD_MARKERS = [
  "method",
  "materials",
  "procedure",
  "participant",
  "sample",
  "measured",
  "measurement",
  "protocol",
  "experiment",
  "analysis",
  "analysed",
  "analyzed",
  "results",
  "we used",
  "data were",
  "data was",
];

export function clientIp(request: Request): string {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = request.headers.get("x-forwarded-for");
  const hops = forwarded?.split(",").map((part) => part.trim()).filter(Boolean) ?? [];
  return hops.at(-1) || "unknown";
}

export function plausibilityProblem(text: string): "too_short" | "too_long" | "not_methods" | null {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length < 400) return "too_short";
  if (cleaned.length > MAX_PASTE_CHARS) return "too_long";
  const lower = cleaned.toLowerCase();
  const hits = METHOD_MARKERS.filter((marker) => lower.includes(marker)).length;
  if (hits < 2) return "not_methods";
  return null;
}

export function botProblem(input: {
  honeypot: string;
  startedAt: string;
  turnstileToken: string;
  turnstileRequired: boolean;
  now?: number;
}): "honeypot" | "timing" | "bot_check" | null {
  if (input.honeypot.trim()) return "honeypot";
  const started = Date.parse(input.startedAt);
  const now = input.now ?? Date.now();
  if (!Number.isFinite(started) || now - started < 3000 || now - started > 2 * 60 * 60 * 1000) return "timing";
  if (input.turnstileRequired && !input.turnstileToken.trim()) return "bot_check";
  return null;
}

export async function turnstileOk(token: string, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim() ?? "";
  if (!secret) return true;
  const body = new URLSearchParams({ secret, response: token, remoteip: ip });
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body,
  });
  if (!response.ok) return false;
  const result = (await response.json()) as { success?: boolean };
  return result.success === true;
}

export function turnstileSiteKey(): string {
  return process.env.TURNSTILE_SITE_KEY?.trim() ?? "";
}
