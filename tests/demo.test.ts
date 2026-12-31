import { describe, expect, it } from "vitest";
import { demoScore } from "../src/lib/rq/demo";

describe("worked example", () => {
  it("scores the demo text with the deterministic engine", () => {
    const score = demoScore();
    expect(score.out_of_scope).toBe(false);
    expect(score.core).toBeGreaterThan(0);
    expect(score.rq).toBeGreaterThan(0);
    expect(score.openness.score).toBe(3);
    expect(score.low_n.applies).toBe(true);
    expect(score.suggestions.length).toBeGreaterThan(0);
    expect(score.criteria).toHaveLength(6);
  });
});
