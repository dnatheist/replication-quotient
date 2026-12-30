import { describe, expect, it } from "vitest";
import rubricJson from "../src/generated/rubric.json";
import type { Rubric } from "../src/lib/rq/types";

const rubric = rubricJson as Rubric;

describe("rq-blind-3 decision rules", () => {
  it("keeps the weights and adds the check rules", () => {
    expect(rubric.rubric_version).toBe("rq-blind-3");
    expect(rubric.criteria.map((criterion) => criterion.max)).toEqual([20, 20, 20, 15, 10, 15]);
    const checks = rubric.criteria.flatMap((criterion) => criterion.checks);
    const byId = Object.fromEntries(checks.map((check) => [check.id, check]));
    expect(byId.C2b.rules).toMatch(/Analysis software is scored under C3b/);
    expect(byId.C3d.rules).toMatch(/t-test or one-way ANOVA/);
    expect(byId.C5a.rules).toMatch(/could not be opened/);
    expect(byId.C6c.rules).toMatch(/any ± is defined/);
  });

  it("records rater disagreement as a note", () => {
    const rule = rubric.rules.find((item) => item.id === "disagreement-note");
    expect(rule?.text).toMatch(/stays in the benchmark/);
    expect(rule?.text).toMatch(/does not exclude the paper/);
  });
});
