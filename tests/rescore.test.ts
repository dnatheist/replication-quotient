import { describe, expect, it } from "vitest";
import rubricJson from "../src/generated/rubric.json";
import previous from "../rubric/rq-blind-2-checks.json";
import { agreedAnswer, backoffMs, checksToReask, chooseFlashModel, estimateCost, majorityAnswer } from "../scripts/rescore-lib";
import { renderSourceLog, sourceItems } from "../scripts/rescore-cache";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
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

  it("picks the current Flash model and backs off after a rate limit", () => {
    expect(chooseFlashModel(["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash", "gemini-helium"])).toBe(
      "gemini-3.8-flash",
    );
    expect(backoffMs(0, null)).toBe(8000);
    expect(backoffMs(2, "12")).toBe(12000);
  });

  it("lets a check use a supplement only when its converted text is present", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rq-cache-"));
    fs.mkdirSync(path.join(dir, "prefetch"));
    fs.mkdirSync(path.join(dir, "supplements", "21555"), { recursive: true });
    fs.writeFileSync(
      path.join(dir, "prefetch", "supp_rows.csv"),
      "paper_id,supplement,peerj_supp_id,caption,text_file,status\n21555,S1,,ARRIVE,peerj-14-21555-s001.pdf,prefetched\n21555,S2,,figure,,not prefetched\n",
    );
    fs.writeFileSync(
      path.join(dir, "supplements", "_conversion_log.csv"),
      "paper_id,file,status\n21555,peerj-14-21555-s001.pdf,converted\n21555,peerj-14-21555-s002.png,not converted (png)\n",
    );
    fs.writeFileSync(path.join(dir, "supplements", "21555", "peerj-14-21555-s001.pdf.txt"), "ARRIVE checklist text");
    const items = sourceItems(dir, "21555");
    expect(items.find((item) => item.source.includes("S1"))?.status).toBe("opened");
    expect(items.find((item) => item.source.includes("s002.png"))?.status).toBe("could not open");
    const log = renderSourceLog("21555", "## Supplemental Information\n\nS1\n", items);
    expect(log).toContain("converted text present");
    expect(log).toContain("not converted (png)");
    expect(log).toContain("only when this log says its converted text is present");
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
