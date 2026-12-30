import type {
  Answer,
  CheckAnswer,
  CriterionScore,
  LevelLabel,
  Norms,
  Rubric,
  ScoreResult,
  Suggestion,
} from "./types";

const LEVEL_KEY: Record<LevelLabel, keyof Rubric["criteria"][number]["levels"]> = {
  full: "full",
  two_thirds: "two_thirds",
  third: "third",
  zero: "zero",
};

export function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function rqFromCore(core: number, norms: Norms, rubric: Rubric): number {
  const { core_mean: mean, core_sd: sd } = norms.calibration;
  const raw = rubric.formula.mean + rubric.formula.sd * ((core - mean) / sd);
  return roundTo(raw, rubric.formula.rounding);
}

export function shareOf(answers: Answer[], rubric: Rubric): number {
  const applied = answers.filter((answer) => answer !== "na");
  if (applied.length === 0) return 1;
  const points = applied.reduce((sum, answer) => {
    if (answer === "yes") return sum + rubric.check_points.yes;
    if (answer === "partial") return sum + rubric.check_points.partial;
    return sum + rubric.check_points.no;
  }, 0);
  return points / applied.length;
}

export function levelForShare(share: number, rubric: Rubric): LevelLabel {
  const thresholds = [...rubric.level_thresholds].sort((a, b) => b.min_share - a.min_share);
  for (const threshold of thresholds) {
    if (share + 1e-9 >= threshold.min_share) return threshold.label;
  }
  return "zero";
}

function allowedPoints(scale: Rubric["openness"]["data"], points: number): number {
  return scale.choices.some((choice) => choice.points === points) ? points : 0;
}

function percentileOf(value: number, values: number[]): { percentile: number; atOrBelow: number } {
  if (values.length === 0) return { percentile: 0, atOrBelow: 0 };
  const atOrBelow = values.filter((item) => item <= value + 1e-9).length;
  return {
    atOrBelow,
    percentile: roundTo((100 * atOrBelow) / values.length, 1),
  };
}

export interface ScoreInput {
  checks: Record<string, CheckAnswer>;
  descriptiveOrInferential: "descriptive" | "inferential";
  openness: { data: number; code: number; open_access: number };
  field?: string;
  taxonomy?: boolean;
  notes?: string[];
}

export function scorePaper(input: ScoreInput, rubric: Rubric, norms: Norms): ScoreResult {
  const notes = [...(input.notes ?? [])];
  if (input.taxonomy) {
    return {
      rubric_version: rubric.rubric_version,
      out_of_scope: true,
      out_of_scope_reason:
        "Descriptive taxonomy papers are out of scope for RQ. The rubric scores whether Results can be reproduced from the Methods, not species descriptions.",
      descriptive_or_inferential: input.descriptiveOrInferential,
      low_n: {
        applies: false,
        exempt: true,
        answer: "na",
        summary: "No RQ was calculated.",
      },
      criteria: [],
      core: 0,
      rq: 0,
      openness: emptyOpenness(rubric),
      position: emptyPosition(norms, input.field),
      suggestions: [],
      notes,
    };
  }

  const criteria: CriterionScore[] = [];
  const suggestions: Suggestion[] = [];
  let core = 0;

  for (const criterion of rubric.criteria) {
    const checks = criterion.checks.map((check) => {
      const given = input.checks[check.id];
      let answer: Answer = given?.answer ?? "no";
      let evidence = given?.evidence?.trim() ?? "";
      let note: string | undefined;

      if (!given) {
        answer = "no";
        evidence = "No answer was returned for this check.";
        note = "Missing answer scored as no.";
      }

      if (answer === "na" && !check.na_allowed) {
        answer = "no";
        note = "na is not allowed for this check, so it was scored as no.";
        notes.push(`${check.id}: ${note}`);
      }

      if (check.id === "C6b" && input.descriptiveOrInferential === "descriptive") {
        answer = "yes";
        note = "Descriptive study: exempt from the low-n check.";
        if (!evidence) evidence = "Results make no significance claim, so the low-n check does not apply.";
      }

      if ((answer === "yes" || answer === "partial") && evidence.length === 0) {
        answer = "no";
        note = "No evidence was given, so the check received no credit.";
        evidence = "No quote or opened source was recorded.";
        notes.push(`${check.id}: ${note}`);
      }

      const applied = answer !== "na";
      if (applied && (answer === "partial" || answer === "no")) {
        const tip = rubric.suggestions[check.id]?.[answer];
        if (tip) {
          suggestions.push({
            check: check.id,
            criterion: criterion.id,
            priority: criterion.max * (answer === "no" ? 2 : 1),
            answer,
            tip,
          });
        }
      }

      return {
        id: check.id,
        prompt: check.prompt,
        answer,
        evidence,
        applied,
        note,
      };
    });

    const share = shareOf(
      checks.map((check) => check.answer),
      rubric,
    );
    const level = levelForShare(share, rubric);
    const points = criterion.levels[LEVEL_KEY[level]];
    core += points;
    criteria.push({
      id: criterion.id,
      key: criterion.key,
      name: criterion.name,
      max: criterion.max,
      share: roundTo(share, 3),
      level,
      points,
      checks,
    });
  }

  const rq = rqFromCore(core, norms, rubric);
  const fieldKey = normaliseField(input.field);
  const pooled = percentileOf(rq, norms.position.rq_values);
  const fieldNorm = fieldKey ? norms.position.by_field[fieldKey] : undefined;
  const fieldPlace = fieldNorm ? percentileOf(rq, fieldNorm.rq_values) : null;
  const c6 = criteria.find((criterion) => criterion.id === "C6");
  const c6b = c6?.checks.find((check) => check.id === "C6b");
  const exempt = input.descriptiveOrInferential === "descriptive";

  suggestions.sort((a, b) => b.priority - a.priority || a.check.localeCompare(b.check));

  return {
    rubric_version: rubric.rubric_version,
    out_of_scope: false,
    descriptive_or_inferential: input.descriptiveOrInferential,
    low_n: {
      applies: !exempt,
      exempt,
      answer: c6b?.answer ?? "no",
      summary: exempt
        ? "This study is descriptive, so the low-n check does not reduce criterion 6."
        : lowNSummary(c6b?.answer ?? "no"),
    },
    criteria,
    core,
    rq,
    openness: {
      data: allowedPoints(rubric.openness.data, input.openness.data),
      code: allowedPoints(rubric.openness.code, input.openness.code),
      open_access: allowedPoints(rubric.openness.open_access, input.openness.open_access),
      score:
        allowedPoints(rubric.openness.data, input.openness.data) +
        allowedPoints(rubric.openness.code, input.openness.code) +
        allowedPoints(rubric.openness.open_access, input.openness.open_access),
      max: rubric.openness.max,
      note: rubric.openness.note,
    },
    position: {
      percentile: pooled.percentile,
      papers_at_or_below: pooled.atOrBelow,
      benchmark_n: norms.position.n,
      field: fieldKey ?? "all fields",
      field_percentile: fieldPlace?.percentile ?? null,
      field_n: fieldNorm?.n ?? null,
      summary: positionSummary(rq, pooled.percentile, norms.position.n, fieldKey, fieldPlace?.percentile ?? null),
    },
    suggestions,
    notes,
  };
}

function lowNSummary(answer: Answer): string {
  if (answer === "yes") {
    return "Key significance claims rest on enough independent observations, or the design is otherwise adequate on this check.";
  }
  if (answer === "partial") {
    return "A key significance claim rests on a small number of independent observations, or the design is limited but the limitation is acknowledged.";
  }
  return "A key significance claim rests on very few independent observations, or on pseudoreplication, without acknowledgement.";
}

function positionSummary(
  rq: number,
  percentile: number,
  n: number,
  field: string | null,
  fieldPercentile: number | null,
): string {
  const base = `RQ ${rq.toFixed(1)} is at or above ${percentile.toFixed(1)}% of the ${n} benchmark papers. Norms are pooled across fields.`;
  if (field && fieldPercentile !== null) {
    return `${base} Within ${field}, it is at or above ${fieldPercentile.toFixed(1)}% of that field's benchmark papers.`;
  }
  return base;
}

function normaliseField(field?: string): string | null {
  if (!field) return null;
  const value = field.trim().toLowerCase();
  if (value.includes("fresh")) return "freshwater";
  if (value.includes("ecosystem")) return "ecosystem science";
  if (value.includes("environment")) return "environmental science";
  return null;
}

function emptyOpenness(rubric: Rubric): ScoreResult["openness"] {
  return {
    data: 0,
    code: 0,
    open_access: 0,
    score: 0,
    max: rubric.openness.max,
    note: rubric.openness.note,
  };
}

function emptyPosition(norms: Norms, field?: string): ScoreResult["position"] {
  return {
    percentile: 0,
    papers_at_or_below: 0,
    benchmark_n: norms.position.n,
    field: field?.trim() || "all fields",
    field_percentile: null,
    field_n: null,
    summary: "No position was calculated.",
  };
}
