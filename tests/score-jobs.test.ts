import { describe, expect, it } from "vitest";
import { displayedScoreCount, scoreLogCsv } from "../src/lib/score-store";
import { createScoreJob, finishScoreJob, readScoreJob, type ScoreJobReport } from "../src/lib/score-jobs";
import { sql } from "../src/lib/db";

const report: ScoreJobReport = {
  demo: false,
  stored: false,
  field: null,
  doi: null,
  study_type: "field survey",
  openness_evidence: "quote",
  sources: [],
  score: { rq: 104.2, out_of_scope: false },
};

describe("score jobs", () => {
  it("records the counter and log once even if the same job finishes twice", async () => {
    const before = await displayedScoreCount();
    const id = await createScoreJob();
    const columns = await sql<{ column_name: string }>(
      "select column_name from information_schema.columns where table_name = 'score_jobs'",
    );
    expect(columns.map((column) => column.column_name).sort()).toEqual(
      ["created_at", "error", "finished_at", "id", "recorded", "report", "status"].sort(),
    );

    expect(await finishScoreJob(id, report, { rq: 104.2, rubricVersion: "rq-blind-3" })).toBe(true);
    expect(await finishScoreJob(id, report, { rq: 99.1, rubricVersion: "rq-blind-3" })).toBe(false);
    expect(await displayedScoreCount()).toBe(before + 1);

    const csv = await scoreLogCsv();
    expect(csv).toContain(",104.2,rq-blind-3");
    expect(csv).not.toContain(",99.1,rq-blind-3");

    const first = await readScoreJob(id);
    expect(first?.status).toBe("done");
    expect(first?.report?.score).toEqual(report.score);
    const second = await readScoreJob(id);
    expect(second?.report).toBeNull();
  });
});
