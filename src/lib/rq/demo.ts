import rubricJson from "@/generated/rubric.json";
import normsJson from "@/generated/norms.json";
import { scorePaper } from "./score";
import type { CheckAnswer, Norms, Rubric, ScoreResult } from "./types";

const rubric = rubricJson as Rubric;
const norms = normsJson as Norms;

export const DEMO_TITLE = "Worked example: a short field survey with a few missing details";

export const DEMO_TEXT = `Materials and Methods
We surveyed freshwater macroinvertebrates at four stream sites in the Cotter catchment, Australian Capital Territory, in March 2024. At each site we took three Surber samples (0.09 m2, 250 µm mesh) from riffles. Samples were preserved in 70% ethanol and identified to family using a regional key. We compared family richness between the two upstream sites and the two downstream sites with a Mann-Whitney test in R 4.3.2.

Results
Family richness was lower downstream (median 8 families, n = 2 sites) than upstream (median 14 families, n = 2 sites). The difference was significant (Mann-Whitney U = 0, p = 0.33 reported without the rank sums). No data or code repository is named.`;

const evidence = (quote: string): CheckAnswer => ({ answer: "yes", evidence: quote, evidence_type: "quote" });

export function demoChecks(): Record<string, CheckAnswer> {
  return {
    C1a: evidence("We compared family richness between the two upstream sites and the two downstream sites"),
    C1b: evidence("four stream sites in the Cotter catchment, Australian Capital Territory"),
    C1c: evidence("in March 2024"),
    C1d: evidence("At each site we took three Surber samples"),
    C1e: {
      answer: "partial",
      evidence: "The comparison uses two sites per group, while three Surber samples were taken at each site.",
      evidence_type: "quote",
    },
    C2a: evidence("freshwater macroinvertebrates"),
    C2b: evidence("Surber samples (0.09 m2, 250 µm mesh)"),
    C2c: evidence("Samples were preserved in 70% ethanol and identified to family"),
    C2d: {
      answer: "partial",
      evidence: "identified to family using a regional key",
      evidence_type: "quote",
    },
    C3a: evidence("Mann-Whitney test"),
    C3b: evidence("R 4.3.2"),
    C3c: { answer: "na", evidence: "No transformation, standardisation or filtering is described or required.", evidence_type: "quote" },
    C3d: { answer: "na", evidence: "No model was fitted; the Results report a two-group comparison.", evidence_type: "quote" },
    C3e: evidence("compared family richness ... with a Mann-Whitney test"),
    C4a: evidence("Family richness was lower downstream"),
    C4b: evidence("n = 2 sites"),
    C4c: {
      answer: "partial",
      evidence: "Mann-Whitney U = 0, p = 0.33",
      evidence_type: "quote",
    },
    C5a: {
      answer: "partial",
      evidence: "identified to family using a regional key",
      evidence_type: "quote",
    },
    C5b: {
      answer: "partial",
      evidence: "The regional key is cited without a summary and was not opened.",
      evidence_type: "none",
    },
    C5c: {
      answer: "partial",
      evidence: "The regional key was not opened, and the paper gives no usable summary.",
      evidence_type: "none",
    },
    C6a: evidence("n = 2 sites"),
    C6b: {
      answer: "no",
      evidence: "The significant comparison rests on 2 independent sites per group.",
      evidence_type: "quote",
    },
    C6c: {
      answer: "no",
      evidence: "No SD, SE, CI or range is reported with the richness comparison.",
      evidence_type: "none",
    },
  };
}

export function demoScore(): ScoreResult {
  return scorePaper(
    {
      checks: demoChecks(),
      descriptiveOrInferential: "inferential",
      openness: { data: 0, code: 0, open_access: 3 },
      field: "freshwater biology",
      notes: [
        "This is a worked example scored by the same deterministic engine as a live submission.",
        "The regional identification key was treated as a cited method that could not be opened, so the link checks are partial.",
      ],
    },
    rubric,
    norms,
  );
}
