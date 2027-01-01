import { createHash, timingSafeEqual } from "node:crypto";
import { sql, type SqlQuery } from "@/lib/db";

export const BENCHMARK_SCORE_BASE = 200;

export interface ScoreLogRow {
  scored_at: string;
  rq: string;
  rubric_version: string;
}

function dailyCap(): number {
  const raw = Number(process.env.RQ_DAILY_SCORE_CAP || "100");
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 100;
}

function ipHourlyLimit(): number {
  const raw = Number(process.env.RQ_IP_HOURLY_LIMIT || "3");
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 3;
}

function ipDailyLimit(): number {
  const raw = Number(process.env.RQ_IP_DAILY_LIMIT || "10");
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 10;
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex");
}

export async function displayedScoreCount(): Promise<number> {
  const rows = await sql<{ live_scores: number }>("select live_scores from score_counter where id = 1");
  return BENCHMARK_SCORE_BASE + Number(rows[0]?.live_scores ?? 0);
}

export async function recordLiveScore(
  rq: number,
  rubricVersion: string,
  scoredAt = new Date(),
  query: SqlQuery = sql,
): Promise<void> {
  await query(
    "insert into score_log (scored_at, rq, rubric_version) values ($1, $2, $3)",
    [scoredAt.toISOString(), rq.toFixed(1), rubricVersion],
  );
  await query("update score_counter set live_scores = live_scores + 1 where id = 1");
}

export async function scoreLogCsv(): Promise<string> {
  const rows = await sql<{ scored_at: Date | string; rq: string | number; rubric_version: string }>(
    "select scored_at, rq, rubric_version from score_log order by scored_at asc, id asc",
  );
  const lines = ["utc_timestamp,rq,rubric_version"];
  for (const row of rows) {
    const stamp = new Date(row.scored_at).toISOString();
    lines.push(`${stamp},${Number(row.rq).toFixed(1)},${row.rubric_version}`);
  }
  return `${lines.join("\n")}\n`;
}

export function scoreLogTokenOk(provided: string | null): boolean {
  const expected = process.env.RQ_SCORE_LOG_TOKEN?.trim() ?? "";
  if (!expected || !provided) return false;
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function countRejection(reason: string): Promise<void> {
  await sql(
    `insert into rejection_counts (reason, count) values ($1, 1)
     on conflict (reason) do update set count = rejection_counts.count + 1`,
    [reason],
  );
}

function windowStart(kind: "hour" | "day", now: Date): Date {
  const start = new Date(now);
  start.setUTCMinutes(0, 0, 0);
  if (kind === "day") start.setUTCHours(0, 0, 0, 0);
  return start;
}

async function bumpRate(ipHash: string, kind: "hour" | "day", now: Date): Promise<number> {
  const start = windowStart(kind, now).toISOString();
  const rows = await sql<{ count: number }>(
    `insert into score_rate (ip_hash, window_kind, window_start, count)
     values ($1, $2, $3, 1)
     on conflict (ip_hash, window_kind, window_start)
     do update set count = score_rate.count + 1
     returning count`,
    [ipHash, kind, start],
  );
  return Number(rows[0]?.count ?? 1);
}

export async function liveScoresToday(now = new Date()): Promise<number> {
  const start = windowStart("day", now).toISOString();
  const rows = await sql<{ count: string }>(
    "select count(*)::text as count from score_log where scored_at >= $1",
    [start],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function checkLiveScoreLimits(ip: string, now = new Date()): Promise<{ ok: true } | { ok: false; reason: string; message: string }> {
  if ((await liveScoresToday(now)) >= dailyCap()) {
    return {
      ok: false,
      reason: "daily_cap",
      message: "The site has reached today's scoring limit. Please try again tomorrow.",
    };
  }
  const ipHash = hashIp(ip);
  const hourly = await bumpRate(ipHash, "hour", now);
  if (hourly > ipHourlyLimit()) {
    return {
      ok: false,
      reason: "rate_ip_hour",
      message: "Too many scores from this network in the past hour. Please wait and try again.",
    };
  }
  const daily = await bumpRate(ipHash, "day", now);
  if (daily > ipDailyLimit()) {
    return {
      ok: false,
      reason: "rate_ip_day",
      message: "Too many scores from this network today. Please try again tomorrow.",
    };
  }
  return { ok: true };
}
