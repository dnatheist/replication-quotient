import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "yaml";
import normsJson from "../src/generated/norms.json" with { type: "json" };
import { scorePaper } from "../src/lib/rq/score";
import type { Answer, CheckAnswer, Norms, Rubric } from "../src/lib/rq/types";
import {
  agreedAnswer,
  checksToReask,
  estimateCost,
  estimateTokens,
  majorityAnswer,
  nearLevelBoundary,
  type CheckSnapshot,
  type PriorReading,
} from "./rescore-lib";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const norms = normsJson as Norms;

interface Args {
  pilot: boolean;
  maxCost: number;
  cacheDir: string;
  outDir: string;
}

interface PaperRef {
  id: string;
  title: string;
  field: string;
  round: "round2" | "round4";
  oldRq: number;
  oldCore: number;
  adjudicated: boolean;
}

interface Reading {
  descriptive_or_inferential: "descriptive" | "inferential";
  checks: Record<string, CheckAnswer>;
  confidence: { rating: "high" | "medium" | "low"; reason: string };
  notes?: string;
}

const PILOT_IDS = ["23", "115", "188", "71", "21555"];

function parseArgs(argv: string[]): Args {
  const args: Args = {
    pilot: false,
    maxCost: 10,
    cacheDir: path.join(root, "data/rescore-cache"),
    outDir: path.join(root, "data/rescore"),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--pilot") args.pilot = true;
    else if (arg === "--max-cost") args.maxCost = Number(argv[++i]);
    else if (arg === "--cache") args.cacheDir = path.resolve(argv[++i]);
    else if (arg === "--out") args.outDir = path.resolve(argv[++i]);
  }
  if (!Number.isFinite(args.maxCost) || args.maxCost <= 0) {
    throw new Error("--max-cost must be a positive number of US dollars.");
  }
  return args;
}

function readCsv(file: string): Record<string, string>[] {
  const text = fs.readFileSync(file, "utf8").trim();
  const lines = text.split(/\r?\n/);
  const headers = splitCsv(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = splitCsv(line);
    return Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""]));
  });
}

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

function benchmarkPapers(): PaperRef[] {
  const round2 = readCsv(path.join(root, "data/benchmark/round2_v2_medians.csv")).map((row) => ({
    id: row.id,
    title: row.title,
    field: row.field,
    round: "round2" as const,
    oldRq: Number(row.rq_median),
    oldCore: Number(row.core_median),
    adjudicated: false,
  }));
  const titles = new Map(
    readCsv(path.join(root, "data/benchmark/papers_batch3.csv")).map((row) => [row.id, row.title]),
  );
  const round4 = readCsv(path.join(root, "data/benchmark/round4_papers.csv")).map((row) => ({
    id: row.paper,
    title: titles.get(row.paper) ?? row.paper,
    field: "environmental science",
    round: "round4" as const,
    oldRq: Number(row.adjudicated_rq),
    oldCore: Number(row.adjudicated_core),
    adjudicated: row.flagged_round3 === "True",
  }));
  return [...round2, ...round4];
}

function apiKey(): string | undefined {
  return process.env.RQ_MODEL_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY;
}

function usingGemini(key: string): boolean {
  if (process.env.RQ_MODEL_PROVIDER === "gemini") return true;
  if (process.env.RQ_MODEL_BASE_URL?.includes("generativelanguage.googleapis.com")) return true;
  if (process.env.RQ_MODEL_PROVIDER) return false;
  return key.startsWith("AIza");
}

function modelName(gemini: boolean): string {
  if (process.env.RQ_MODEL_NAME) return process.env.RQ_MODEL_NAME;
  return gemini ? "gemini-3.5-flash-lite" : "gpt-4o-mini";
}

function loadPrior(cacheDir: string): Record<string, PriorReading[]> | null {
  const files = [1, 2, 3].map((n) => path.join(cacheDir, "prior", `rater${n}.json`));
  if (files.some((file) => !fs.existsSync(file))) return null;
  const byId: Record<string, PriorReading[]> = {};
  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as {
      papers?: Array<{
        id: string;
        descriptive_or_inferential?: "descriptive" | "inferential";
        openness?: { data?: number; code?: number; open_access?: number; data_points?: number };
        criteria?: Record<string, { checks?: Record<string, { answer: Answer }> }>;
        checks?: Record<string, { answer: Answer } | Answer>;
      }>;
    };
    for (const paper of raw.papers ?? []) {
      const checks: Record<string, Answer> = {};
      if (paper.checks) {
        for (const [id, value] of Object.entries(paper.checks)) {
          checks[id] = typeof value === "string" ? value : value.answer;
        }
      }
      if (paper.criteria) {
        for (const criterion of Object.values(paper.criteria)) {
          for (const [id, value] of Object.entries(criterion.checks ?? {})) checks[id] = value.answer;
        }
      }
      byId[paper.id] ??= [];
      byId[paper.id].push({
        checks,
        descriptive_or_inferential: paper.descriptive_or_inferential,
        openness: paper.openness
          ? {
              data: Number(paper.openness.data ?? paper.openness.data_points ?? 0),
              code: Number(paper.openness.code ?? 0),
              open_access: Number(paper.openness.open_access ?? 0),
            }
          : undefined,
      });
    }
  }
  return byId;
}

function buildPrompt(rubric: Rubric, paper: PaperRef, text: string, sourceLog: string, reask: string[]): string {
  const checks = rubric.criteria
    .flatMap((criterion) => criterion.checks)
    .filter((check) => reask.includes(check.id))
    .map((check) => {
      const na = check.na_allowed ? ` na allowed: ${check.na_when}` : " na not allowed.";
      return `- ${check.id}: ${check.prompt}${check.rules ? " " + check.rules : ""}${na}`;
    })
    .join("\n");
  return `You score selected checks for one paper under rubric ${rubric.rubric_version}.
Question: ${rubric.question}

Rules:
${rubric.rules
  .filter((rule) => rule.id !== "disagreement-note" && rule.id !== "integrity")
  .map((rule) => `- ${rule.text}`)
  .join("\n")}

Use only the paper text and the source log below. Do not open, fetch, or invent any other source.
A source marked could not open stays unopened. Score that check partial, not no, unless the paper itself shows the detail is missing.
Method links stop at one level.

Answer only these checks: ${reask.join(", ")}.
yes, partial, no, or na only where na is allowed.
Every yes or partial needs a short verbatim quote. If you cannot quote it, answer no.
Also say whether the Results are descriptive or inferential.
Descriptive means the Results report no test outcomes.
Give a confidence rating for the reading, and a confidence for each check.
Do not compute the core score or RQ.

Checks:
${checks}

Source log:
${sourceLog}

Return only JSON with this shape:
{
  "descriptive_or_inferential": "inferential",
  "checks": { "C2b": { "answer": "partial", "evidence": "quote", "evidence_type": "quote", "confidence": "medium" } },
  "confidence": { "rating": "medium", "reason": "one line" },
  "notes": ""
}

Paper id: ${paper.id}
Title: ${paper.title}

Paper text:
${text}`;
}

function parseReading(raw: string, reask: string[]): Reading {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The model did not return JSON.");
  const parsed = JSON.parse(raw.slice(start, end + 1)) as Partial<Reading>;
  const checks: Record<string, CheckAnswer> = {};
  for (const id of reask) {
    const given = parsed.checks?.[id];
    const answer = given?.answer;
    checks[id] = {
      answer: answer === "yes" || answer === "partial" || answer === "no" || answer === "na" ? answer : "no",
      evidence: typeof given?.evidence === "string" ? given.evidence.slice(0, 500) : "",
      evidence_type: given?.evidence_type === "url" || given?.evidence_type === "none" ? given.evidence_type : "quote",
    };
  }
  const rating = parsed.confidence?.rating;
  return {
    descriptive_or_inferential: parsed.descriptive_or_inferential === "descriptive" ? "descriptive" : "inferential",
    checks,
    confidence: {
      rating: rating === "high" || rating === "low" ? rating : "medium",
      reason: parsed.confidence?.reason ?? "",
    },
    notes: parsed.notes,
  };
}

function lowConfidence(reading: Reading): boolean {
  if (reading.confidence.rating === "low") return true;
  return Object.values(reading.checks).some((check) => (check as CheckAnswer & { confidence?: string }).confidence === "low");
}

async function callGemini(key: string, model: string, prompt: string): Promise<{ text: string; input: number; output: number }> {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0, responseMimeType: "application/json" },
    }),
  });
  if (!response.ok) throw new Error(`The scoring model returned HTTP ${response.status}.`);
  const body = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };
  const text = body.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  if (!text) throw new Error("The scoring model returned an empty answer.");
  return {
    text,
    input: body.usageMetadata?.promptTokenCount ?? estimateTokens(prompt),
    output: body.usageMetadata?.candidatesTokenCount ?? estimateTokens(text),
  };
}

async function callOpenAi(key: string, model: string, prompt: string): Promise<{ text: string; input: number; output: number }> {
  const base = (process.env.RQ_MODEL_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Return only valid JSON." },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!response.ok) throw new Error(`The scoring model returned HTTP ${response.status}.`);
  const body = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const text = body.choices?.[0]?.message?.content ?? "";
  if (!text) throw new Error("The scoring model returned an empty answer.");
  return {
    text,
    input: body.usage?.prompt_tokens ?? estimateTokens(prompt),
    output: body.usage?.completion_tokens ?? estimateTokens(text),
  };
}

async function callBatchGemini(
  key: string,
  model: string,
  jobs: { key: string; prompt: string }[],
): Promise<Map<string, { text: string; input: number; output: number }>> {
  const created = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:batchGenerateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      batch: {
        display_name: "rq-rescore",
        input_config: {
          requests: {
            requests: jobs.map((job) => ({
              request: {
                contents: [{ role: "user", parts: [{ text: job.prompt }] }],
                generationConfig: { temperature: 0, responseMimeType: "application/json" },
              },
              metadata: { key: job.key },
            })),
          },
        },
      },
    }),
  });
  if (!created.ok) throw new Error(`Batch submit returned HTTP ${created.status}.`);
  const job = (await created.json()) as { name?: string };
  if (!job.name) throw new Error("Batch submit returned no job name.");
  const deadline = Date.now() + 20 * 60 * 1000;
  let state = "";
  let payload: {
    state?: string;
    dest?: { inlinedResponses?: { metadata?: { key?: string }; response?: { candidates?: { content?: { parts?: { text?: string }[] } }[]; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number } } }[] };
    response?: { inlinedResponses?: { metadata?: { key?: string }; response?: { candidates?: { content?: { parts?: { text?: string }[] } }[]; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number } } }[] };
  } = {};
  while (Date.now() < deadline) {
    const poll = await fetch(`https://generativelanguage.googleapis.com/v1beta/${job.name}`, {
      headers: { "x-goog-api-key": key },
    });
    if (!poll.ok) throw new Error(`Batch poll returned HTTP ${poll.status}.`);
    payload = (await poll.json()) as typeof payload;
    state = payload.state ?? "";
    if (["JOB_STATE_SUCCEEDED", "JOB_STATE_FAILED", "JOB_STATE_CANCELLED", "JOB_STATE_EXPIRED"].includes(state)) break;
    await new Promise((resolve) => setTimeout(resolve, 15000));
  }
  if (state !== "JOB_STATE_SUCCEEDED") throw new Error(`Batch job ended in ${state || "timeout"}.`);
  const rows = payload.dest?.inlinedResponses ?? payload.response?.inlinedResponses ?? [];
  const out = new Map<string, { text: string; input: number; output: number }>();
  for (const row of rows) {
    const id = row.metadata?.key;
    const text = row.response?.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
    if (!id || !text) continue;
    out.set(id, {
      text,
      input: row.response?.usageMetadata?.promptTokenCount ?? 0,
      output: row.response?.usageMetadata?.candidatesTokenCount ?? 0,
    });
  }
  if (out.size !== jobs.length) throw new Error(`Batch returned ${out.size} of ${jobs.length} readings.`);
  return out;
}

function missingInputs(cacheDir: string, papers: PaperRef[]): string[] {
  const missing: string[] = [];
  for (const paper of papers) {
    const text = path.join(cacheDir, "papers", `${paper.id}.md`);
    const log = path.join(cacheDir, "source-logs", `${paper.id}.md`);
    if (!fs.existsSync(text)) missing.push(text);
    if (!fs.existsSync(log)) missing.push(log);
  }
  for (const n of [1, 2, 3]) {
    const file = path.join(cacheDir, "prior", `rater${n}.json`);
    if (!fs.existsSync(file)) missing.push(file);
  }
  return missing;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rubric = yaml.parse(fs.readFileSync(path.join(root, "rubric/rq-rubric.v1.yaml"), "utf8")) as Rubric;
  const previous = JSON.parse(fs.readFileSync(path.join(root, "rubric/rq-blind-2-checks.json"), "utf8")) as {
    checks: CheckSnapshot[];
  };
  const reaskBase = checksToReask(rubric, previous.checks);
  const allPapers = benchmarkPapers();
  const papers = args.pilot ? allPapers.filter((paper) => PILOT_IDS.includes(paper.id)) : allPapers;
  if (args.pilot && papers.length !== PILOT_IDS.length) {
    throw new Error("Pilot paper ids were not all found in the benchmark.");
  }

  console.log(`Benchmark papers: ${allPapers.length}. This run: ${papers.length}.`);
  console.log(`Checks to re-ask when earlier readings agreed: ${reaskBase.join(", ")}`);

  const missing = missingInputs(args.cacheDir, papers);
  if (missing.length > 0) {
    console.error("Cached inputs are missing. Nothing was downloaded.");
    for (const file of missing.slice(0, 12)) console.error(`- ${file}`);
    if (missing.length > 12) console.error(`- and ${missing.length - 12} more`);
    process.exit(2);
  }

  const key = apiKey();
  if (!key) {
    console.error("RQ_MODEL_API_KEY is not available to this process. No model calls were made.");
    process.exit(2);
  }

  const gemini = usingGemini(key);
  const model = modelName(gemini);
  const prior = loadPrior(args.cacheDir);
  fs.mkdirSync(args.outDir, { recursive: true });

  let spent = 0;
  const results = [];
  for (const paper of papers) {
    const text = fs.readFileSync(path.join(args.cacheDir, "papers", `${paper.id}.md`), "utf8");
    const sourceLog = fs.readFileSync(path.join(args.cacheDir, "source-logs", `${paper.id}.md`), "utf8");
    const earlier = prior?.[paper.id] ?? [];
    const carried: Record<string, CheckAnswer> = {};
    const reask = [...reaskBase];
    for (const criterion of rubric.criteria) {
      for (const check of criterion.checks) {
        if (reask.includes(check.id)) continue;
        const agreed = agreedAnswer(earlier, check.id);
        if (agreed) carried[check.id] = { answer: agreed, evidence: "Carried forward from three agreeing earlier readings.", evidence_type: "none" };
        else reask.push(check.id);
      }
    }
    const prompt = buildPrompt(rubric, paper, text, sourceLog, reask);
    const projected = estimateCost(model, estimateTokens(prompt), 1200, gemini);
    if (spent + projected > args.maxCost) {
      console.error(`Stopping before paper ${paper.id}: estimated cost would pass USD ${args.maxCost}. Spent about USD ${spent.toFixed(4)}.`);
      break;
    }

    const readings: Reading[] = [];
    const runOne = async (label: string) => {
      const answer = gemini ? await callGemini(key, model, prompt) : await callOpenAi(key, model, prompt);
      const cost = estimateCost(model, answer.input, answer.output, false);
      spent += cost;
      console.log(`${paper.id} ${label}: input ${answer.input}, output ${answer.output}, estimated USD ${cost.toFixed(4)}, running USD ${spent.toFixed(4)}`);
      readings.push(parseReading(answer.text, reask));
    };

    if (gemini) {
      try {
        const batch = await callBatchGemini(key, model, [{ key: `${paper.id}-1`, prompt }]);
        const answer = batch.get(`${paper.id}-1`);
        if (!answer) throw new Error("Batch reading missing.");
        const cost = estimateCost(model, answer.input || estimateTokens(prompt), answer.output || 1200, true);
        spent += cost;
        console.log(`${paper.id} reading 1 batch: input ${answer.input}, output ${answer.output}, estimated USD ${cost.toFixed(4)}, running USD ${spent.toFixed(4)}`);
        readings.push(parseReading(answer.text, reask));
      } catch (error) {
        console.log(`${paper.id}: batch unavailable (${error instanceof Error ? error.message : "error"}). Using one direct reading.`);
        await runOne("reading 1");
      }
    } else {
      await runOne("reading 1");
    }

    const mergedFirst = { ...carried, ...readings[0].checks };
    const needsMore = lowConfidence(readings[0]) || nearLevelBoundary(rubric, mergedFirst);
    if (needsMore) {
      if (spent + projected * 2 > args.maxCost) {
        console.error(`Stopping before extra readings for ${paper.id}: estimated cost would pass USD ${args.maxCost}.`);
        break;
      }
      await runOne("reading 2");
      await runOne("reading 3");
    }

    const finalChecks: Record<string, CheckAnswer> = { ...carried };
    for (const id of reask) {
      const answers = readings.map((reading) => reading.checks[id]?.answer ?? "no");
      const answer = majorityAnswer(answers);
      const chosen = readings.find((reading) => reading.checks[id]?.answer === answer) ?? readings[0];
      finalChecks[id] = chosen.checks[id];
    }
    const descriptiveVotes = readings.map((reading) => reading.descriptive_or_inferential);
    const descriptive = descriptiveVotes.filter((vote) => vote === "descriptive").length > descriptiveVotes.length / 2 ? "descriptive" : "inferential";
    const openness = earlier.find((reading) => reading.openness)?.openness ?? { data: 0, code: 0, open_access: 3 };
    const score = scorePaper(
      {
        checks: finalChecks,
        descriptiveOrInferential: descriptive,
        openness,
        field: paper.field,
        notes: [`Rescored under ${rubric.rubric_version}.`, readings.length > 1 ? "Three readings; majority answer per re-asked check." : "One reading."],
      },
      rubric,
      norms,
    );
    results.push({
      id: paper.id,
      round: paper.round,
      old_rq: paper.oldRq,
      new_rq: score.rq,
      old_core: paper.oldCore,
      new_core: score.core,
      readings: readings.length,
      reasked: reask,
      carried: Object.keys(carried),
    });
    if (spent > args.maxCost) {
      console.error(`Stopping: estimated cost USD ${spent.toFixed(4)} passed USD ${args.maxCost}.`);
      break;
    }
  }

  const outFile = path.join(args.outDir, args.pilot ? "pilot.json" : "full.json");
  fs.writeFileSync(outFile, JSON.stringify({ model, spent_usd: Number(spent.toFixed(4)), papers: results }, null, 2));
  console.log(`Wrote ${outFile}`);
  console.log(`Estimated cost USD ${spent.toFixed(4)}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
