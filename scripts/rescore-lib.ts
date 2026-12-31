import type { Answer, CheckAnswer, Rubric } from "../src/lib/rq/types";
import { levelForShare, shareOf } from "../src/lib/rq/score";

export const NAMED_REASK = ["C2b", "C2d", "C4b", "C5a", "C5b", "C5c"];

export interface CheckSnapshot {
  id: string;
  prompt: string;
  rules: string;
  na_when: string;
}

export interface PriorReading {
  checks: Record<string, Answer>;
  descriptive_or_inferential?: "descriptive" | "inferential";
  openness?: { data: number; code: number; open_access: number };
}

export function checksToReask(rubric: Rubric, previous: CheckSnapshot[]): string[] {
  const before = new Map(previous.map((check) => [check.id, check]));
  const ids: string[] = [];
  for (const criterion of rubric.criteria) {
    for (const check of criterion.checks) {
      const old = before.get(check.id);
      const wordingChanged =
        !old ||
        old.prompt !== check.prompt ||
        (old.rules || "") !== (check.rules || "") ||
        (old.na_when || "") !== (check.na_when || "");
      if (NAMED_REASK.includes(check.id) || wordingChanged) ids.push(check.id);
    }
  }
  return ids;
}

export function agreedAnswer(readings: PriorReading[], checkId: string): Answer | null {
  if (readings.length < 3) return null;
  const answers = readings.map((reading) => reading.checks[checkId]);
  if (answers.some((answer) => !answer)) return null;
  return answers.every((answer) => answer === answers[0]) ? answers[0] : null;
}

export function majorityAnswer(answers: Answer[]): Answer {
  const counts = new Map<Answer, number>();
  for (const answer of answers) counts.set(answer, (counts.get(answer) ?? 0) + 1);
  let best: Answer = answers[0];
  let bestCount = 0;
  for (const [answer, count] of counts) {
    if (count > bestCount) {
      best = answer;
      bestCount = count;
    }
  }
  if (bestCount >= 2 || answers.length === 1) return best;
  const rank: Record<Answer, number> = { no: 0, partial: 1, yes: 2, na: 3 };
  return [...answers].sort((a, b) => rank[a] - rank[b])[1];
}

export function nearLevelBoundary(rubric: Rubric, checks: Record<string, CheckAnswer>): boolean {
  for (const criterion of rubric.criteria) {
    const answers = criterion.checks.map((check) => checks[check.id]?.answer ?? "no");
    const share = shareOf(answers, rubric);
    const level = levelForShare(share, rubric);
    for (const threshold of rubric.level_thresholds) {
      if (threshold.label === "zero") continue;
      if (Math.abs(share - threshold.min_share) <= 0.05) return true;
    }
    if (level !== "full" && share >= 0.85 - 0.05) return true;
  }
  return false;
}

export function estimateCost(model: string, inputTokens: number, outputTokens: number, batch: boolean): number {
  const prices: Record<string, { input: number; output: number }> = {
    "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
    "gemini-3.8-flash": { input: 0.3, output: 2.5 },
    "gpt-4o-mini": { input: 0.15, output: 0.6 },
  };
  const price = prices[model] ?? { input: 0.3, output: 2.5 };
  const factor = batch ? 0.5 : 1;
  return ((inputTokens * price.input + outputTokens * price.output) / 1_000_000) * factor;
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
