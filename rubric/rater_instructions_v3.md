# Replication Quotient (RQ): blind rater instructions, version 3

You are one of three independent raters. Read the live rubric in `rubric/rq-rubric.v1.yaml` before you start. Do not look for, or use, any earlier scores of these papers. Score each paper on its own. Version 3 keeps the same weights, level thresholds, formula, frozen M and S, and openness score as rq-blind-2, and adds the yes / partial / no rules now in the rubric.

## What you are scoring

RQ asks whether an honest reader could reproduce this paper's Results from its Materials and Methods and its supplements. It does not judge whether the finding is true, important or novel.

Answer every core check as yes, partial, no, or na only where na is allowed. Yes counts 1, partial counts 0.5, and no counts 0. Every yes or partial needs a verbatim quote or a source you opened. No evidence means no credit.

You do not compute RQ. The final RQ for a paper is the median of the three raters' RQs. If the three RQs differ, record the range as a note beside that median. The paper stays in the benchmark. Disagreement does not change the score and does not exclude the paper.

## Sources

Follow a cited method at most one level. If a supplement or cited method that may hold a detail cannot be opened, score the check partial, not no, unless the paper itself shows the detail is missing. A cited method that was not opened, and is not summarised, scores partial on C2d, C5a, C5b and C5c. Do not open a new source to fill a gap after the source set for the round has been fixed.

## Decision rules

Use the rules on each check in the rubric file. They cover C1a to C1d, C2a to C2d, C3a to C3e, C4a to C4c, C5a to C5c and C6a to C6c. Existing rules for C1e, C3e and C6b stay in force.

Analysis software is scored under C3b. C2b covers measurement tools and, for a study that only analyses an existing dataset, the data fields used. C3d is not applied to a named simple test, such as a t-test or one-way ANOVA, when the groups are already named under C3a.

Descriptive studies that make no significance claims get yes on C6b. Descriptive taxonomy papers are out of scope.
