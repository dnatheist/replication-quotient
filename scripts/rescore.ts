import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "yaml";
import normsJson from "../src/generated/norms.json" with { type: "json" };
import { scorePaper } from "../src/lib/rq/score";
import type { Answer, CheckAnswer, Norms, Rubric } from "../src/lib/rq/types";
import {
  loadPrior,
  loadReferenceAnswers,
  missingBenchmarkTexts,
  openedMethodText,
  openedSupplementText,
  readCsv,
  sourceItems,
  writeSourceLogs,
} from "./rescore-cache";
import {
  agreedAnswer,
  backoffMs,
  checksToReask,
  chooseFlashModel,
  estimateCost,
  estimateTokens,
  majorityAnswer,
  nearLevelBoundary,
  type CheckSnapshot,
} from "./rescore-lib";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const norms = normsJson as Norms;
const GEMINI_OPENAI_BASE = "https://generativelanguage.googleapis.com/v1beta/openai";

interface Args {
  pilot: boolean;
  extra: boolean;
  batch200: boolean;
  checkCache: boolean;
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
}

interface Reading {
  descriptive_or_inferential: "descriptive" | "inferential";
  checks: Record<string, CheckAnswer>;
  confidence: { rating: "high" | "medium" | "low"; reason: string };
  notes?: string;
}

interface CallResult {
  text: string;
  input: number;
  output: number;
}

const PILOT_IDS = ["23", "115", "188", "71", "21555"];

function parseArgs(argv: string[]): Args {
  const args: Args = {
    pilot: false,
    extra: false,
    batch200: false,
    checkCache: false,
    maxCost: 10,
    cacheDir: path.join(root, "data/rescore-cache"),
    outDir: path.join(root, "data/rescore-cache/runs"),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--pilot") args.pilot = true;
    else if (arg === "--extra") args.extra = true;
    else if (arg === "--batch200") args.batch200 = true;
    else if (arg === "--check-cache") args.checkCache = true;
    else if (arg === "--max-cost") args.maxCost = Number(argv[++i]);
    else if (arg === "--cache") args.cacheDir = path.resolve(argv[++i]);
    else if (arg === "--out") args.outDir = path.resolve(argv[++i]);
  }
  if (!Number.isFinite(args.maxCost) || args.maxCost <= 0) {
    throw new Error("--max-cost must be a positive number of US dollars.");
  }
  return args;
}

function benchmarkPapers(): PaperRef[] {
  const round2 = readCsv(path.join(root, "data/benchmark/round2_v2_medians.csv")).map((row) => ({
    id: row.id,
    title: row.title,
    field: row.field,
    round: "round2" as const,
    oldRq: Number(row.rq_median),
    oldCore: Number(row.core_median),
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
  }));
  return [...round2, ...round4];
}

function batch200Papers(cacheDir: string): PaperRef[] {
  const file = path.join(cacheDir, "batch200.json");
  const rows = JSON.parse(fs.readFileSync(file, "utf8")) as Array<{
    id: string;
    title: string;
    journal: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    field: row.journal,
    round: "round4",
    oldRq: 0,
    oldCore: 0,
  }));
}

function extraPapers(cacheDir: string): PaperRef[] {
  const file = path.join(cacheDir, "extra26.json");
  const rows = JSON.parse(fs.readFileSync(file, "utf8")) as Array<{
    id: string;
    title: string;
    journal: string;
    old_rq: number;
    old_core: number;
  }>;
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    field: row.journal,
    round: "round4",
    oldRq: Number(row.old_rq),
    oldCore: Number(row.old_core),
  }));
}

function apiKey(): string | undefined {
  return process.env.RQ_MODEL_API_KEY || process.env.GEMINI_API_KEY;
}

function baseUrl(): string {
  return (process.env.RQ_MODEL_BASE_URL || `${GEMINI_OPENAI_BASE}/`).replace(/\/$/, "");
}

function buildPrompt(
  rubric: Rubric,
  paper: PaperRef,
  text: string,
  sourceLog: string,
  methodText: string,
  supplementText: string,
  reask: string[],
): string {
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

Use only the paper text, the source log, any supplement text below, and any cited-method text below. Do not open, fetch, or invent any other source.
Use a supplement only when the source log says its converted text is present. A source marked could not open stays unopened. Score that check partial, not no, unless the paper itself shows the detail is missing.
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
${text}
${supplementText ? `\nSupplement text present:\n${supplementText}` : ""}
${methodText ? `\nCited-method text already opened:\n${methodText}` : ""}`;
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function dailyQuotaExhausted(status: number, detail: string): boolean {
  return status === 429 && /per day|requests per day|GenerateRequestsPerDay/i.test(detail);
}

async function fetchWithBackoff(url: string, init: RequestInit): Promise<Response> {
  let lastStatus = 0;
  let lastDetail = "";
  for (let attempt = 0; attempt < 7; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(url, init);
    } catch (error) {
      lastDetail = error instanceof Error ? error.message : String(error);
      if (attempt === 6) throw new Error(`The scoring model request failed. ${lastDetail}`);
      const wait = backoffMs(attempt, null);
      console.log(`Network error (${lastDetail}). Waiting ${Math.round(wait / 1000)}s before retry ${attempt + 1}.`);
      await sleep(wait);
      continue;
    }
    if (response.ok) return response;
    lastStatus = response.status;
    lastDetail = (await response.text()).slice(0, 800);
    if (dailyQuotaExhausted(response.status, lastDetail)) {
      throw new Error(`The scoring model returned HTTP ${response.status}. ${lastDetail}`);
    }
    const retryable = response.status === 429 || response.status === 500 || response.status === 503;
    if (!retryable || attempt === 6) {
      throw new Error(`The scoring model returned HTTP ${response.status}. ${lastDetail}`);
    }
    const wait = backoffMs(attempt, response.headers.get("retry-after"));
    console.log(`Rate limit or temporary error HTTP ${response.status}. Waiting ${Math.round(wait / 1000)}s before retry ${attempt + 1}.`);
    await sleep(wait);
  }
  throw new Error(`The scoring model returned HTTP ${lastStatus}. ${lastDetail}`);
}

async function listModels(key: string): Promise<string[]> {
  const response = await fetchWithBackoff(`${baseUrl()}/models`, {
    headers: { authorization: `Bearer ${key}` },
  });
  const body = (await response.json()) as { data?: Array<{ id?: string }> };
  return (body.data ?? []).map((row) => row.id ?? "").filter(Boolean);
}

async function callModel(key: string, model: string, prompt: string): Promise<CallResult> {
  const response = await fetchWithBackoff(`${baseUrl()}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0,
      reasoning_effort: "low",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Return only valid JSON." },
        { role: "user", content: prompt },
      ],
    }),
  });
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

function agreement(finalChecks: Record<string, CheckAnswer>, reference: Record<string, Answer>) {
  const ids = Object.keys(reference);
  let matched = 0;
  const mismatches: Array<{ check: string; model: Answer; reference: Answer }> = [];
  for (const id of ids) {
    const model = finalChecks[id]?.answer;
    if (model === reference[id]) matched += 1;
    else mismatches.push({ check: id, model: model ?? "no", reference: reference[id] });
  }
  return { compared: ids.length, matched, mismatches };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rubric = yaml.parse(fs.readFileSync(path.join(root, "rubric/rq-rubric.v1.yaml"), "utf8")) as Rubric;
  const previous = JSON.parse(fs.readFileSync(path.join(root, "rubric/rq-blind-2-checks.json"), "utf8")) as {
    checks: CheckSnapshot[];
  };
  const reaskBase = checksToReask(rubric, previous.checks);
  const allPapers = benchmarkPapers();
  const extra = args.extra ? extraPapers(args.cacheDir) : [];
  const batch = args.batch200 ? batch200Papers(args.cacheDir) : [];
  const papers = args.batch200 ? batch : args.extra ? extra : args.pilot ? allPapers.filter((paper) => PILOT_IDS.includes(paper.id)) : allPapers;
  if (args.pilot && papers.length !== PILOT_IDS.length) {
    throw new Error("Pilot paper ids were not all found in the benchmark.");
  }
  if (args.extra && papers.length !== 26) {
    throw new Error("The extra open-access set does not contain 26 papers.");
  }
  if (args.batch200 && papers.length !== 100) {
    throw new Error("The new open-access batch does not contain 100 papers.");
  }

  console.log(`Benchmark papers: ${allPapers.length}. This run: ${papers.length}.`);
  const scoped = args.extra || args.batch200;
  const textIds = scoped ? papers.map((paper) => paper.id) : allPapers.map((paper) => paper.id);
  const missing = missingBenchmarkTexts(args.cacheDir, textIds);
  if (missing.length > 0) {
    console.error("Cached paper texts are missing. Nothing was downloaded.");
    for (const id of missing) console.error(`- ${id}`);
    process.exit(2);
  }
  console.log(scoped ? `All ${papers.length} paper texts for this run are in the cache.` : "All benchmark paper texts for this run are in the cache.");

  writeSourceLogs(args.cacheDir, textIds);
  const prior = loadPrior(args.cacheDir);
  const missingPrior = papers.filter((paper) => (prior[paper.id] ?? []).length < 3).map((paper) => paper.id);
  if (missingPrior.length > 0 && !scoped) {
    console.error("Earlier rater readings are missing for:");
    for (const id of missingPrior) console.error(`- ${id}`);
    process.exit(2);
  }
  if (missingPrior.length > 0 && scoped) {
    console.log(`Earlier rater readings are missing for ${missingPrior.length} papers. Every check will be asked.`);
  } else {
    console.log("Earlier readings cover the papers in this run.");
  }
  for (const id of scoped ? [] : ["23", "71"]) {
    const items = sourceItems(args.cacheDir, id).filter((item) => item.kind === "supplement");
    const present = items.filter((item) => item.status === "opened" && item.textFile);
    console.log(`Paper ${id}: ${present.length} of ${items.length} supplements have converted text.`);
    if (present.length === 0) {
      console.error(`Paper ${id} has no supplement text.`);
      process.exit(2);
    }
  }

  if (args.checkCache) {
    console.log("Cache check finished. No model calls were made.");
    return;
  }

  const key = apiKey();
  if (!key) {
    console.error("RQ_MODEL_API_KEY is not available to this process. No model calls were made.");
    process.exit(2);
  }

  const listed = await listModels(key);
  const flashIds = listed.filter((id) => /flash/i.test(id));
  console.log(`Gemini models listed: ${listed.length}. Flash ids: ${flashIds.join(", ") || "none"}.`);
  const model = chooseFlashModel(listed, process.env.RQ_MODEL_NAME);
  console.log(`Using ${model} at ${baseUrl()} with temperature 0.`);

  const reference = loadReferenceAnswers(args.cacheDir);
  fs.mkdirSync(args.outDir, { recursive: true });

  const started = Date.now();
  let spent = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  const results: Array<Record<string, unknown>> = [];
  const outFile = path.join(args.outDir, args.pilot ? "pilot.json" : args.batch200 ? "batch200.json" : args.extra ? "extra.json" : "full.json");
  const pilotFile = path.join(args.outDir, "pilot.json");
  if (!args.pilot && !args.extra && !args.batch200 && !fs.existsSync(outFile) && fs.existsSync(pilotFile)) {
    fs.copyFileSync(pilotFile, outFile);
    console.log(`Seeded ${outFile} from the pilot results.`);
  }
  if (fs.existsSync(outFile)) {
    const previousRun = JSON.parse(fs.readFileSync(outFile, "utf8")) as {
      papers?: Array<Record<string, unknown>>;
      paid_equivalent_usd?: number;
      input_tokens?: number;
      output_tokens?: number;
      calls?: number;
    };
    for (const row of previousRun.papers ?? []) {
      if (typeof row.id === "string" && papers.some((paper) => paper.id === row.id)) results.push(row);
    }
    spent = results.reduce((sum, row) => sum + Number(row.paid_equivalent_usd ?? 0), 0);
    inputTokens = results.reduce((sum, row) => sum + Number(row.input_tokens ?? 0), 0);
    outputTokens = results.reduce((sum, row) => sum + Number(row.output_tokens ?? 0), 0);
    if (results.length > 0) {
      console.log(`Resuming with ${results.length} paper(s) already scored.`);
    }
  }
  if (args.extra) {
    const fullFile = path.join(args.outDir, "full.json");
    if (fs.existsSync(fullFile)) {
      const fullRun = JSON.parse(fs.readFileSync(fullFile, "utf8")) as { paid_equivalent_usd?: number };
      spent += Number(fullRun.paid_equivalent_usd ?? 0);
      console.log(`Overall spend includes the 74-paper run: USD ${spent.toFixed(4)}.`);
    }
  }
  const done = new Set(results.map((row) => String(row.id)));

  const writeRun = (elapsedSeconds: number) => {
    const compared = results.reduce((sum, row) => sum + Number((row.agreement as { compared?: number } | undefined)?.compared ?? 0), 0);
    const matched = results.reduce((sum, row) => sum + Number((row.agreement as { matched?: number } | undefined)?.matched ?? 0), 0);
    const savedCalls = results.reduce((sum, row) => sum + Number(row.readings ?? 0), 0);
    const savedInput = results.reduce((sum, row) => sum + Number(row.input_tokens ?? 0), 0);
    const savedOutput = results.reduce((sum, row) => sum + Number(row.output_tokens ?? 0), 0);
    const savedSpent = results.reduce((sum, row) => sum + Number(row.paid_equivalent_usd ?? 0), 0);
    fs.writeFileSync(
      outFile,
      JSON.stringify(
        {
          model,
          base_url: baseUrl(),
          free_tier: true,
          elapsed_seconds: elapsedSeconds,
          calls: savedCalls,
          input_tokens: savedInput,
          output_tokens: savedOutput,
          paid_equivalent_usd: Number(savedSpent.toFixed(4)),
          agreement: { compared, matched, rate: compared ? Number((matched / compared).toFixed(3)) : null },
          papers: results,
        },
        null,
        2,
      ),
    );
  };

  for (const paper of papers) {
    if (done.has(paper.id)) {
      console.log(`Skipping paper ${paper.id}; already scored in ${outFile}.`);
      continue;
    }
    const text = fs.readFileSync(path.join(args.cacheDir, "papers", `${paper.id}.md`), "utf8");
    const items = sourceItems(args.cacheDir, paper.id);
    const sourceLog = fs.readFileSync(path.join(args.cacheDir, "source-logs", `${paper.id}.md`), "utf8");
    const methodText = openedMethodText(args.cacheDir, items);
    const supplementText = openedSupplementText(args.cacheDir, items);
    const earlier = prior[paper.id] ?? [];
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
    const prompt = buildPrompt(rubric, paper, text, sourceLog, methodText, supplementText, reask);
    const projected = estimateCost(model, estimateTokens(prompt), 1200, false);
    if (spent + projected > args.maxCost) {
      console.error(`Stopping before paper ${paper.id}: estimated cost would pass USD ${args.maxCost}. Spent about USD ${spent.toFixed(4)}.`);
      break;
    }

    const readings: Reading[] = [];
    const paperStarted = Date.now();
    let paperInput = 0;
    let paperOutput = 0;
    let paperCost = 0;
    const runOne = async (label: string) => {
      const answer = await callModel(key, model, prompt);
      const cost = estimateCost(model, answer.input, answer.output, false);
      spent += cost;
      paperCost += cost;
      inputTokens += answer.input;
      outputTokens += answer.output;
      paperInput += answer.input;
      paperOutput += answer.output;
      console.log(`${paper.id} ${label}: input ${answer.input}, output ${answer.output}, paid-equivalent USD ${cost.toFixed(4)}, running USD ${spent.toFixed(4)}`);
      readings.push(parseReading(answer.text, reask));
    };

    try {
      await runOne("reading 1");
      const mergedFirst = { ...carried, ...readings[0].checks };
      const needsMore = args.extra || args.batch200 || lowConfidence(readings[0]) || nearLevelBoundary(rubric, mergedFirst);
      if (needsMore) {
        if (spent + projected * 2 > args.maxCost) {
          console.error(`Stopping before extra readings for ${paper.id}: estimated cost would pass USD ${args.maxCost}.`);
          break;
        }
        await runOne("reading 2");
        await runOne("reading 3");
      }
    } catch (error) {
      writeRun(Number(((Date.now() - started) / 1000).toFixed(1)));
      throw error;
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
    const readingScores = readings.map((reading) => {
      const readingDescriptive = reading.descriptive_or_inferential;
      return scorePaper(
        {
          checks: { ...carried, ...reading.checks },
          descriptiveOrInferential: readingDescriptive,
          openness,
          field: paper.field,
        },
        rubric,
        norms,
      );
    });
    const readingRqs = readingScores.map((readingScore) => readingScore.rq);
    const rqMin = Math.min(...readingRqs);
    const rqMax = Math.max(...readingRqs);
    const ref = reference[paper.id];
    const compared = ref ? agreement(finalChecks, ref.answers) : { compared: 0, matched: 0, mismatches: [] };
    results.push({
      id: paper.id,
      round: paper.round,
      old_rq: paper.oldRq,
      new_rq: score.rq,
      new_rq_range: Number((rqMax - rqMin).toFixed(1)),
      reading_rqs: readingRqs,
      old_core: paper.oldCore,
      new_core: score.core,
      readings: readings.length,
      seconds: Number(((Date.now() - paperStarted) / 1000).toFixed(1)),
      input_tokens: paperInput,
      output_tokens: paperOutput,
      paid_equivalent_usd: Number(paperCost.toFixed(4)),
      reference: ref?.basis ?? "none",
      agreement: compared,
      reasked: reask,
      carried: Object.keys(carried),
      answers: Object.fromEntries(Object.entries(finalChecks).map(([id, check]) => [id, check.answer])),
      evidence: Object.fromEntries(Object.entries(finalChecks).map(([id, check]) => [id, check.evidence])),
    });
    writeRun(Number(((Date.now() - started) / 1000).toFixed(1)));
    if (spent > args.maxCost) {
      console.error(`Stopping: estimated cost USD ${spent.toFixed(4)} passed USD ${args.maxCost}.`);
      break;
    }
  }

  const elapsed = Number(((Date.now() - started) / 1000).toFixed(1));
  const compared = results.reduce((sum, row) => sum + Number((row.agreement as { compared?: number } | undefined)?.compared ?? 0), 0);
  const matched = results.reduce((sum, row) => sum + Number((row.agreement as { matched?: number } | undefined)?.matched ?? 0), 0);
  writeRun(elapsed);
  console.log(`Wrote ${outFile}`);
  console.log(`Agreement ${matched}/${compared}. Time ${elapsed}s. Tokens input ${inputTokens}, output ${outputTokens}.`);
  console.log(`Free-tier billed cost USD 0. Paid-equivalent USD ${spent.toFixed(4)}.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
