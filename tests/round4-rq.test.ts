import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import rubricJson from "../src/generated/rubric.json";
import normsJson from "../src/generated/norms.json";
import { levelForShare, rqFromCore, scorePaper, shareOf } from "../src/lib/rq/score";
import type { Answer, Norms, Rubric } from "../src/lib/rq/types";

const rubric = rubricJson as Rubric;
const norms = normsJson as Norms;

function splitCsv(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else quoted = !quoted;
    } else if (char === "," && !quoted) {
      cells.push(current);
      current = "";
    } else current += char;
  }
  cells.push(current);
  return cells;
}

function readCsv(file: string): Record<string, string>[] {
  const text = fs.readFileSync(path.join(process.cwd(), file), "utf8").trim();
  const lines = text.split(/\r?\n/);
  const headers = splitCsv(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = splitCsv(line);
    return Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""]));
  });
}

describe("round 4 benchmark", () => {
  it("keeps the published criterion weights", () => {
    expect(rubric.criteria.map((criterion) => [criterion.id, criterion.max])).toEqual([
      ["C1", 20],
      ["C2", 20],
      ["C3", 20],
      ["C4", 15],
      ["C5", 10],
      ["C6", 15],
    ]);
  });

  it("keeps the earlier round 4 RQ values on the previous frozen calibration", () => {
    const rows = readCsv("data/benchmark/round4_papers.csv");
    expect(rows).toHaveLength(50);
    expect(rubric.formula.previous_core_mean).toBe(78.5417);
    expect(rubric.formula.previous_core_sd).toBe(7.9015);
    for (const row of rows) {
      const core = Number(row.adjudicated_core);
      const expected = Number(row.adjudicated_rq);
      const previous = Math.round((100 + 15 * ((core - 78.5417) / 7.9015)) * 10) / 10;
      expect(previous, row.paper).toBe(expected);
    }
  });

  it("recomputes every recentred rq-blind-3 benchmark RQ", () => {
    const rows = readCsv("data/benchmark/rq_blind_3_papers.csv");
    expect(rows).toHaveLength(200);
    expect(norms.calibration.core_mean).toBe(rubric.formula.core_mean);
    expect(norms.calibration.core_sd).toBe(rubric.formula.core_sd);
    expect(norms.calibration.n).toBe(200);
    expect(norms.position.n).toBe(200);
    expect(norms.rubric_version).toBe("rq-blind-3");
    expect(norms.position.summary.mean).toBe(100);
    for (const row of rows) {
      expect(rqFromCore(Number(row.core), norms, rubric), row.id).toBe(Number(row.rq));
    }
    expect(rows.filter((row) => row.one_reading === "yes")).toHaveLength(25);
    expect(norms.position.papers).toHaveLength(200);
    expect(norms.position.papers.some((paper) => paper.one_reading)).toBe(true);
    expect(norms.position.papers.some((paper) => paper.rq_range > 0)).toBe(true);
  });

  it("keeps the earlier round 2 median RQ values on the previous frozen calibration", () => {
    const rows = readCsv("data/benchmark/round2_v2_medians.csv");
    expect(rows).toHaveLength(24);
    for (const row of rows) {
      const core = Number(row.core_median);
      const expected = Number(row.rq_median);
      const previous = Math.round((100 + 15 * ((core - 78.5417) / 7.9015)) * 10) / 10;
      expect(previous, row.id).toBe(expected);
    }
  });

  it("maps check shares onto the four published levels", () => {
    const cases: { answers: Answer[]; share: number; level: string; points: number; maxKey: "C1" | "C4" | "C5" }[] = [
      { answers: ["yes", "yes", "yes", "yes", "yes"], share: 1, level: "full", points: 20, maxKey: "C1" },
      { answers: ["yes", "yes", "yes", "partial", "no"], share: 0.7, level: "two_thirds", points: 13, maxKey: "C1" },
      { answers: ["yes", "partial", "no", "no", "no"], share: 0.3, level: "third", points: 7, maxKey: "C1" },
      { answers: ["partial", "no", "no", "no", "no"], share: 0.1, level: "zero", points: 0, maxKey: "C1" },
    ];
    for (const item of cases) {
      const share = shareOf(item.answers, rubric);
      expect(share).toBeCloseTo(item.share, 5);
      expect(levelForShare(share, rubric)).toBe(item.level);
    }
    expect(levelForShare(0.85, rubric)).toBe("full");
    expect(levelForShare(0.849, rubric)).toBe("two_thirds");
    expect(levelForShare(0.6, rubric)).toBe("two_thirds");
    expect(levelForShare(0.599, rubric)).toBe("third");
    expect(levelForShare(0.3, rubric)).toBe("third");
    expect(levelForShare(0.299, rubric)).toBe("zero");
  });

  it("does not let openness change RQ, and exempts descriptive studies from the low-n check", () => {
    const checks = Object.fromEntries(
      rubric.criteria.flatMap((criterion) =>
        criterion.checks.map((check) => [check.id, { answer: "yes" as const, evidence: "quoted" }]),
      ),
    );
    checks.C6b = { answer: "no", evidence: "model tried to fail a descriptive study" };
    const closed = scorePaper(
      {
        checks,
        descriptiveOrInferential: "descriptive",
        openness: { data: 0, code: 0, open_access: 0 },
      },
      rubric,
      norms,
    );
    const open = scorePaper(
      {
        checks,
        descriptiveOrInferential: "descriptive",
        openness: { data: 6, code: 4, open_access: 3 },
      },
      rubric,
      norms,
    );
    expect(closed.core).toBe(100);
    expect(closed.rq).toBe(open.rq);
    expect(closed.openness.score).toBe(0);
    expect(open.openness.score).toBe(13);
    expect(closed.low_n.exempt).toBe(true);
    expect(closed.criteria.find((criterion) => criterion.id === "C6")?.checks.find((check) => check.id === "C6b")?.answer).toBe(
      "yes",
    );
  });

  it("refuses taxonomy papers", () => {
    const result = scorePaper(
      {
        checks: {},
        descriptiveOrInferential: "descriptive",
        openness: { data: 0, code: 0, open_access: 0 },
        taxonomy: true,
      },
      rubric,
      norms,
    );
    expect(result.out_of_scope).toBe(true);
    expect(result.rq).toBe(0);
  });
});
