export type Answer = "yes" | "partial" | "no" | "na";

export type LevelLabel = "full" | "two_thirds" | "third" | "zero";

export interface RubricCheck {
  id: string;
  prompt: string;
  na_allowed?: boolean;
  na_when?: string;
  detail_check?: boolean;
  rules?: string;
}

export interface RubricCriterion {
  id: string;
  key: string;
  name: string;
  max: number;
  levels: { zero: number; third: number; two_thirds: number; full: number };
  anchors: string;
  checks: RubricCheck[];
}

export interface Rubric {
  rubric_version: string;
  title: string;
  question: string;
  updated?: string;
  formula: {
    name: "iq-style";
    mean: number;
    sd: number;
    expression: string;
    rounding: number;
    core_mean: number;
    core_sd: number;
    calibrated: string;
    calibration_n: number;
    previous_core_mean: number;
    previous_core_sd: number;
    previous_note: string;
  };
  check_points: { yes: number; partial: number; no: number };
  level_thresholds: { min_share: number; label: LevelLabel }[];
  criteria: RubricCriterion[];
  openness: {
    max: number;
    note: string;
    data: OpennessScale;
    code: OpennessScale;
    open_access: OpennessScale;
  };
  rules: { id: string; text: string }[];
  study_types: string[];
  modules: Record<string, { label: string; items: { id: string; prompt: string }[] }>;
  suggestions: Record<string, { partial: string; no: string }>;
  out_of_scope?: string[];
}

export interface OpennessScale {
  label: string;
  choices: { points: number; label: string }[];
}

export interface CheckAnswer {
  answer: Answer;
  evidence: string;
  evidence_type?: "quote" | "url" | "none";
}

export interface Norms {
  generated_at: string;
  rubric_version: string;
  calibration: {
    source: string;
    n: number;
    core_mean: number;
    core_sd: number;
    note: string;
  };
  position: {
    source: string;
    n: number;
    rq_values: number[];
    summary: DistributionSummary;
    by_field: Record<string, DistributionSummary & { rq_values: number[] }>;
    papers: BenchmarkPaper[];
  };
}

export interface BenchmarkPaper {
  id: string;
  title: string;
  field: string;
  source: string;
  rq: number;
  core: number;
  rq_range: number;
  readings: number;
  one_reading: boolean;
}

export interface DistributionSummary {
  n: number;
  mean: number;
  sd: number;
  median: number;
  q1: number;
  q3: number;
  min: number;
  max: number;
}

export interface CriterionScore {
  id: string;
  key: string;
  name: string;
  max: number;
  share: number;
  level: LevelLabel;
  points: number;
  checks: {
    id: string;
    prompt: string;
    answer: Answer;
    evidence: string;
    applied: boolean;
    note?: string;
  }[];
}

export interface Suggestion {
  check: string;
  criterion: string;
  priority: number;
  answer: "partial" | "no";
  tip: string;
}

export interface ScoreResult {
  rubric_version: string;
  out_of_scope: boolean;
  out_of_scope_reason?: string;
  descriptive_or_inferential: "descriptive" | "inferential";
  low_n: {
    applies: boolean;
    exempt: boolean;
    answer: Answer;
    summary: string;
  };
  criteria: CriterionScore[];
  core: number;
  rq: number;
  openness: {
    data: number;
    code: number;
    open_access: number;
    score: number;
    max: number;
    note: string;
  };
  position: {
    percentile: number;
    papers_at_or_below: number;
    benchmark_n: number;
    field: string;
    field_percentile: number | null;
    field_n: number | null;
    summary: string;
  };
  suggestions: Suggestion[];
  notes: string[];
}
