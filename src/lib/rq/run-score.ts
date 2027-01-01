import rubricJson from "@/generated/rubric.json";
import normsJson from "@/generated/norms.json";
import { looksLikeTaxonomy } from "@/lib/rq/extract";
import { followMethodLinks } from "@/lib/rq/links";
import { buildPrompt, readPaperWithModel } from "@/lib/rq/model";
import { scorePaper } from "@/lib/rq/score";
import type { Norms, Rubric } from "@/lib/rq/types";
import { claimScoreJob, failScoreJob, finishScoreJob, type ScoreJobReport } from "@/lib/score-jobs";

const rubric = rubricJson as Rubric;
const norms = normsJson as Norms;

export async function runScoreJob(id: string, text: string, field: string, doi: string): Promise<void> {
  const claimed = await claimScoreJob(id);
  if (!claimed) return;
  try {
    const links = await followMethodLinks(text);
    const reading = await readPaperWithModel(buildPrompt(text, links, field, doi));
    const taxonomy = reading.taxonomy || looksLikeTaxonomy(text);
    const score = scorePaper(
      {
        checks: reading.checks,
        descriptiveOrInferential: reading.descriptive_or_inferential,
        openness: reading.openness,
        field,
        taxonomy,
        notes: [
          reading.notes,
          `Study type read as ${reading.study_type}.`,
          `Confidence: ${reading.confidence.rating}. ${reading.confidence.reason}`,
          "This is one automated reading, not the three-rater median used in the benchmark. Use it to improve a draft.",
        ].filter(Boolean),
      },
      rubric,
      norms,
    );
    const report: ScoreJobReport = {
      demo: false,
      stored: false,
      field: field || null,
      doi: doi || null,
      study_type: reading.study_type,
      openness_evidence: reading.openness.evidence,
      sources: links.map(({ url, kind, status, note }) => ({ url, kind, status, note })),
      score,
    };
    await finishScoreJob(
      id,
      report,
      score.out_of_scope ? null : { rq: score.rq, rubricVersion: rubric.rubric_version },
    );
  } catch {
    await failScoreJob(id, "The paper could not be scored. The uploaded text was not stored. Please try again.");
  }
}
