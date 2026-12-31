import { describe, expect, it } from "vitest";
import { displayedScoreCount, recordLiveScore, scoreLogCsv, scoreLogTokenOk } from "../src/lib/score-store";

describe("score store", () => {
  it("starts the public count at the benchmark and records only the score fields", async () => {
    const before = await displayedScoreCount();
    expect(before).toBeGreaterThanOrEqual(200);
    await recordLiveScore(101.2, "rq-blind-3", new Date("2027-01-01T00:00:00.000Z"));
    expect(await displayedScoreCount()).toBe(before + 1);
    const csv = await scoreLogCsv();
    expect(csv.startsWith("utc_timestamp,rq,rubric_version\n")).toBe(true);
    expect(csv).toContain("2027-01-01T00:00:00.000Z,101.2,rq-blind-3");
    expect(csv).not.toMatch(/doi|openness|title/i);
  });

  it("rejects a missing download token", () => {
    const previous = process.env.RQ_SCORE_LOG_TOKEN;
    process.env.RQ_SCORE_LOG_TOKEN = "owner-token";
    expect(scoreLogTokenOk(null)).toBe(false);
    expect(scoreLogTokenOk("wrong")).toBe(false);
    expect(scoreLogTokenOk("owner-token")).toBe(true);
    if (previous === undefined) delete process.env.RQ_SCORE_LOG_TOKEN;
    else process.env.RQ_SCORE_LOG_TOKEN = previous;
  });
});
