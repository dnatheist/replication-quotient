import { randomUUID } from "node:crypto";
import { sql, withTransaction } from "@/lib/db";

import { recordLiveScore } from "@/lib/score-store";

export const SCORE_JOB_TTL_MS = 60 * 60 * 1000;
export const SCORE_JOB_STALE_MS = 6 * 60 * 1000;

export type ScoreJobStatus = "queued" | "running" | "done" | "failed";

export interface ScoreJobReport {
  demo: false;
  stored: false;
  field: string | null;
  doi: string | null;
  study_type: string;
  openness_evidence: string;
  sources: { url: string; kind: string; status: string; note?: string }[];
  score: unknown;
}

const JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isScoreJobId(value: string): boolean {
  return JOB_ID.test(value);
}

export async function sweepScoreJobs(now = new Date()): Promise<void> {
  const staleBefore = new Date(now.getTime() - SCORE_JOB_STALE_MS).toISOString();
  const expiredBefore = new Date(now.getTime() - SCORE_JOB_TTL_MS).toISOString();
  await sql(
    `update score_jobs
     set status = 'failed', error = $2, finished_at = $3, report = null
     where status in ('queued', 'running') and created_at < $1`,
    [staleBefore, "Scoring took too long. The uploaded text was not stored.", now.toISOString()],
  );
  await sql("delete from score_jobs where created_at < $1", [expiredBefore]);
}

export async function createScoreJob(now = new Date()): Promise<string> {
  await sweepScoreJobs(now);
  const id = randomUUID();
  await sql("insert into score_jobs (id, status, created_at) values ($1, 'queued', $2)", [id, now.toISOString()]);
  return id;
}

export async function claimScoreJob(id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    "update score_jobs set status = 'running' where id = $1 and status = 'queued' returning id",
    [id],
  );
  return rows.length === 1;
}

export async function finishScoreJob(
  id: string,
  report: ScoreJobReport,
  record: { rq: number; rubricVersion: string } | null,
  now = new Date(),
): Promise<boolean> {
  return withTransaction(async (query) => {
    const rows = await query<{ id: string; recorded: boolean }>(
      `update score_jobs
       set status = 'done', report = $2::jsonb, error = null, finished_at = $3
       where id = $1 and status in ('queued', 'running')
       returning id, recorded`,
      [id, JSON.stringify(report), now.toISOString()],
    );
    if (rows.length !== 1) return false;
    if (record && !rows[0].recorded) {
      await recordLiveScore(record.rq, record.rubricVersion, now, query);
      await query("update score_jobs set recorded = true where id = $1 and recorded = false", [id]);
    }
    return true;
  });
}

export async function failScoreJob(id: string, message: string, now = new Date()): Promise<void> {
  await sql(
    `update score_jobs
     set status = 'failed', error = $2, report = null, finished_at = $3
     where id = $1 and status in ('queued', 'running')`,
    [id, message, now.toISOString()],
  );
}

export async function readScoreJob(id: string): Promise<{
  status: ScoreJobStatus;
  error: string | null;
  report: ScoreJobReport | null;
} | null> {
  await sweepScoreJobs();
  const rows = await sql<{ status: ScoreJobStatus; error: string | null; report: ScoreJobReport | string | null }>(
    "select status, error, report from score_jobs where id = $1",
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  if (row.status !== "done" || row.report == null) {
    return { status: row.status, error: row.error, report: null };
  }
  const report = await withTransaction(async (query) => {
    const held = await query<{ report: ScoreJobReport | string | null }>(
      "select report from score_jobs where id = $1 and status = 'done' and report is not null for update",
      [id],
    );
    if (!held[0]?.report) return null;
    await query("update score_jobs set report = null where id = $1 and report is not null", [id]);
    return parseReport(held[0].report);
  });
  return { status: "done", error: null, report };
}

function parseReport(report: ScoreJobReport | string | null): ScoreJobReport | null {
  if (report == null) return null;
  if (typeof report === "string") return JSON.parse(report) as ScoreJobReport;
  return report;
}
