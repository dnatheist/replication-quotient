import { describe, expect, it } from "vitest";
import rubricJson from "../src/generated/rubric.json";
import previous from "../rubric/rq-blind-2-checks.json";
import { agreedAnswer, checksToReask, estimateCost, majorityAnswer } from "../scripts/rescore-lib";
import type { Rubric } from "../src/lib/rq/types";
import { liveScoringEnabled, modelConfigured } from "../src/lib/rq/model";

const rubric = rubricJson as Rubric;

describe("rescore rules", () => {
  it("re-asks checks whose wording changed and the named checks", () => {
    const ids = checksToReask(rubric, previous.checks);
    expect(ids).toContain("C2b");
    expect(ids).toContain("C5b");
    expect(ids).toContain("C5c");
    expect(ids).not.toContain("C1e");
    expect(ids).not.toContain("C3e");
    expect(ids).not.toContain("C6b");
  });

  it("carries forward only a unanimous earlier answer", () => {
    const readings = [
      { checks: { C1e: "yes" as const } },
      { checks: { C1e: "yes" as const } },
      { checks: { C1e: "yes" as const } },
    ];
    expect(agreedAnswer(readings, "C1e")).toBe("yes");
    readings[2].checks.C1e = "partial";
    expect(agreedAnswer(readings, "C1e")).toBeNull();
  });

  it("takes the majority answer", () => {
    expect(majorityAnswer(["yes", "partial", "yes"])).toBe("yes");
  });

  it("prices a batch call at half the standard rate", () => {
    const standard = estimateCost("gemini-3.5-flash-lite", 1_000_000, 1_000_000, false);
    const batch = estimateCost("gemini-3.5-flash-lite", 1_000_000, 1_000_000, true);
    expect(batch).toBeCloseTo(standard / 2);
  });
});

describe("live scoring gate", () => {
  it("stays off unless RQ_LIVE_SCORING is set", () => {
    const previousFlag = process.env.RQ_LIVE_SCORING;
    delete process.env.RQ_LIVE_SCORING;
    expect(liveScoringEnabled()).toBe(false);
    expect(modelConfigured()).toBe(false);
    if (previousFlag === undefined) delete process.env.RQ_LIVE_SCORING;
    else process.env.RQ_LIVE_SCORING = previousFlag;
  });
});
