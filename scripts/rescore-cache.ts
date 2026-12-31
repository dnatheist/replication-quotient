import fs from "node:fs";
import path from "node:path";
import type { Answer } from "../src/lib/rq/types";
import { majorityAnswer, type PriorReading } from "./rescore-lib";

export interface SourceItem {
  source: string;
  kind: string;
  status: "opened" | "could not open" | "not needed" | "listed";
  note?: string;
  textFile?: string;
}

interface RaterPaper {
  id: string;
  descriptive_or_inferential?: "descriptive" | "inferential";
  openness?: { data?: number; code?: number; open_access?: number; data_points?: number };
  criteria?: Record<string, { checks?: Record<string, { answer: Answer }> }>;
  checks?: Record<string, { answer: Answer } | Answer>;
  sources_opened?: Array<{ source?: string; kind?: string; status?: string; note?: string }>;
}

export function readCsv(file: string): Record<string, string>[] {
  const text = fs.readFileSync(file, "utf8").trim();
  if (!text) return [];
  const lines = text.split(/\r?\n/);
  const headers = splitCsv(lines[0]);
  return lines.slice(1).filter(Boolean).map((line) => {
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

function statusOf(raw: string): SourceItem["status"] {
  const value = raw.trim().toLowerCase();
  if (["prefetched", "fetched", "opened", "fetched (in supplement s1)"].includes(value) || value.startsWith("fetched")) {
    return "opened";
  }
  if (value.includes("not needed")) return "not needed";
  if (value.includes("not") || value.includes("could not") || value.includes("fail")) return "could not open";
  return "listed";
}

function checksOf(paper: RaterPaper): Record<string, Answer> {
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
  return checks;
}

function loadRaterFile(file: string): RaterPaper[] {
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as { papers?: RaterPaper[] };
  return raw.papers ?? [];
}

export function loadPrior(cacheDir: string): Record<string, PriorReading[]> {
  const byId: Record<string, PriorReading[]> = {};
  const groups = [
    [1, 2, 3].map((n) => path.join(cacheDir, "raters", `rater${n}.json`)),
    [1, 2, 3].map((n) => path.join(cacheDir, "raters_v3", `rater${n}.json`)),
  ];
  for (const files of groups) {
    if (files.some((file) => !fs.existsSync(file))) continue;
    for (const file of files) {
      for (const paper of loadRaterFile(file)) {
        const id = String(paper.id);
        byId[id] ??= [];
        byId[id].push({
          checks: checksOf(paper),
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
  }
  return byId;
}

export function loadReferenceAnswers(cacheDir: string): Record<string, { answers: Record<string, Answer>; basis: string; rq?: number }> {
  const out: Record<string, { answers: Record<string, Answer>; basis: string; rq?: number }> = {};
  const adjudication = path.join(cacheDir, "round4", "round4_adjudication.json");
  if (fs.existsSync(adjudication)) {
    const raw = JSON.parse(fs.readFileSync(adjudication, "utf8")) as {
      papers?: Array<{ id: string; adjudicated_rq?: number; adjudicated_checks?: Record<string, Record<string, Answer>> }>;
    };
    for (const paper of raw.papers ?? []) {
      const answers: Record<string, Answer> = {};
      for (const checks of Object.values(paper.adjudicated_checks ?? {})) {
        for (const [id, answer] of Object.entries(checks)) answers[id] = answer;
      }
      out[String(paper.id)] = { answers, basis: "round 4 adjudicated checks", rq: paper.adjudicated_rq };
    }
  }
  const prior = loadPrior(cacheDir);
  for (const [id, readings] of Object.entries(prior)) {
    if (out[id] || readings.length < 3) continue;
    const answers: Record<string, Answer> = {};
    const ids = new Set(readings.flatMap((reading) => Object.keys(reading.checks)));
    for (const checkId of ids) {
      const given = readings.map((reading) => reading.checks[checkId]).filter(Boolean);
      if (given.length > 0) answers[checkId] = majorityAnswer(given);
    }
    out[id] = { answers, basis: "round 2 majority of three readings" };
  }
  return out;
}

function raterSources(cacheDir: string, paperId: string): SourceItem[] {
  const items: SourceItem[] = [];
  for (const folder of ["raters_v3", "raters"]) {
    const file = path.join(cacheDir, folder, "rater1.json");
    if (!fs.existsSync(file)) continue;
    const paper = loadRaterFile(file).find((row) => String(row.id) === paperId);
    for (const source of paper?.sources_opened ?? []) {
      items.push({
        source: source.source ?? "unnamed source",
        kind: source.kind ?? "source",
        status: statusOf(source.status ?? ""),
        note: source.note,
      });
    }
    if (items.length > 0) break;
  }
  return items;
}

export function sourceItems(cacheDir: string, paperId: string): SourceItem[] {
  const items: SourceItem[] = [];
  const seen = new Set<string>();
  const add = (item: SourceItem) => {
    const supplementId = item.source.match(/\bS\d+\b/i)?.[0]?.toUpperCase();
    const key = item.kind === "supplement" && supplementId ? `supplement|${supplementId}` : `${item.kind}|${item.source}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push(item);
  };

  const batch3 = path.join(cacheDir, "batch3", "supp_rows_batch3.json");
  if (fs.existsSync(batch3)) {
    const rows = JSON.parse(fs.readFileSync(batch3, "utf8")) as Array<Record<string, string>>;
    for (const row of rows.filter((entry) => String(entry.paper_id) === paperId)) {
      add({
        source: `${row.supplement} ${row.caption ?? ""}`.trim(),
        kind: "supplement",
        status: statusOf(row.status ?? ""),
        note: row.note || undefined,
        textFile: row.text_file || undefined,
      });
    }
  }

  const manifest = path.join(cacheDir, "batch3", "supplements_manifest_before_batch3.csv");
  if (fs.existsSync(manifest)) {
    for (const row of readCsv(manifest).filter((entry) => entry.paper_id === paperId)) {
      add({
        source: `${row.supplement} ${row.caption ?? ""}`.trim(),
        kind: "supplement",
        status: statusOf(row.status ?? ""),
        note: row.note || undefined,
        textFile: row.text_file || undefined,
      });
    }
  }

  const prefetch = path.join(cacheDir, "prefetch", "supp_rows.csv");
  if (fs.existsSync(prefetch)) {
    for (const row of readCsv(prefetch).filter((entry) => entry.paper_id === paperId)) {
      add({
        source: `${row.supplement} ${row.caption ?? ""}`.trim(),
        kind: "supplement",
        status: statusOf(row.status ?? ""),
        textFile: row.text_file || undefined,
      });
    }
  }

  const methods = path.join(cacheDir, "papers", "methods", "batch3_cited_methods_manifest.csv");
  if (fs.existsSync(methods)) {
    for (const row of readCsv(methods).filter((entry) => entry.paper_id === paperId)) {
      add({
        source: row.cited_method,
        kind: "cited method",
        status: statusOf(row.status ?? ""),
        note: row.note || undefined,
        textFile: row.text_files || undefined,
      });
    }
  }

  const recordedSupplements = items.some((item) => item.kind === "supplement");
  const recordedMethods = items.some((item) => item.kind === "cited method");
  for (const item of raterSources(cacheDir, paperId)) {
    if (item.kind === "supplement" && recordedSupplements) continue;
    if (item.kind === "cited method" && recordedMethods) continue;
    add(item);
  }

  const inventory = path.join(cacheDir, "prefetch", "pmc_inventory.json");
  if (fs.existsSync(inventory)) {
    const raw = JSON.parse(fs.readFileSync(inventory, "utf8")) as Record<string, { pmcid?: string; keys?: string[] }>;
    const entry = raw[paperId];
    for (const key of entry?.keys ?? []) {
      if (!/[-_/]s\d+/i.test(key) && !/supp/i.test(key)) continue;
      add({
        source: key,
        kind: "pmc package file",
        status: "listed",
        note: entry?.pmcid ? `Listed in ${entry.pmcid}. Open status comes from the supplement inventory.` : undefined,
      });
    }
  }

  applySupplementTexts(cacheDir, paperId, items, add);
  return items;
}

function supplementNumber(name: string): string | null {
  const match = name.match(/(?:^|[^a-z])s0*(\d+)\b/i) ?? name.match(/\bS0*(\d+)\b/);
  return match ? `S${Number(match[1])}` : null;
}

function convertedTextPath(cacheDir: string, paperId: string, file: string): string {
  return path.join(cacheDir, "supplements", paperId, `${file}.txt`);
}

function usableSupplementText(file: string): string | null {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return null;
  const text = fs.readFileSync(file, "utf8");
  return text.trim() ? text : null;
}

function applySupplementTexts(
  cacheDir: string,
  paperId: string,
  items: SourceItem[],
  add: (item: SourceItem) => void,
): void {
  const logFile = path.join(cacheDir, "supplements", "_conversion_log.csv");
  const rows = fs.existsSync(logFile) ? readCsv(logFile).filter((row) => row.paper_id === paperId) : [];
  for (const row of rows) {
    const relative = path.join("supplements", paperId, `${row.file}.txt`);
    const text = row.status === "converted" ? usableSupplementText(path.join(cacheDir, relative)) : null;
    const number = supplementNumber(row.file);
    const match = items.find((item) => {
      if (item.kind !== "supplement") return false;
      if (item.source.includes(row.file)) return true;
      return Boolean(number && supplementNumber(item.source) === number);
    });
    const status = text ? "opened" : "could not open";
    const note = text
      ? `converted text present, ${text.length} characters`
      : row.status === "converted"
        ? "conversion was recorded, but the text file is missing"
        : row.status;
    if (match) {
      match.status = status;
      match.note = note;
      match.textFile = text ? relative : undefined;
      if (!match.source.includes(row.file)) match.source = `${match.source} ${row.file}`.trim();
    } else {
      add({
        source: `${number ?? "supplement"} ${row.file}`.trim(),
        kind: "supplement",
        status,
        note,
        textFile: text ? relative : undefined,
      });
    }
  }

  for (const item of items) {
    if (item.kind !== "supplement") continue;
    const text = item.textFile ? usableSupplementText(path.join(cacheDir, item.textFile)) : null;
    if (item.status === "opened" && !text) {
      item.status = "could not open";
      item.note = item.note || "converted supplement text is not in the cache";
      item.textFile = undefined;
    }
  }
}

export function supplementalChars(text: string): number {
  const start = text.indexOf("## Supplemental Information");
  if (start < 0) return 0;
  const end = text.indexOf("## Additional Information", start);
  return (end > start ? end : text.length) - start;
}

export function renderSourceLog(paperId: string, text: string, items: SourceItem[]): string {
  const lines = [
    `Paper ${paperId}`,
    "Shared source log built from the cached inventories. No new source was opened.",
    `Supplemental section in the paper file: ${supplementalChars(text)} characters.`,
    "A check may use a supplement only when this log says its converted text is present. Images, archives, and other files that were not converted stay could not open.",
    "",
  ];
  if (items.length === 0) lines.push("No supplement or cited-method row was recorded for this paper.");
  for (const item of items) {
    const note = item.note ? ` — ${item.note}` : "";
    lines.push(`- ${item.kind}: ${item.source} — ${item.status}${note}`);
  }
  return lines.join("\n") + "\n";
}

export function openedSupplementText(cacheDir: string, items: SourceItem[]): string {
  const chunks: string[] = [];
  for (const item of items) {
    if (item.kind !== "supplement" || item.status !== "opened" || !item.textFile) continue;
    const text = usableSupplementText(path.join(cacheDir, item.textFile));
    if (!text) continue;
    chunks.push(`Supplement text present: ${item.source}\n${text}`);
  }
  return chunks.join("\n\n");
}

export function openedMethodText(cacheDir: string, items: SourceItem[]): string {
  const chunks: string[] = [];
  let used = 0;
  for (const item of items) {
    if (item.kind !== "cited method" || item.status !== "opened" || !item.textFile) continue;
    for (const relative of item.textFile.split(/[;|]/).map((part) => part.trim()).filter(Boolean)) {
      const file = path.join(cacheDir, relative);
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) continue;
      let body = fs.readFileSync(file, "utf8");
      const room = 60_000 - used;
      if (room <= 0) break;
      if (body.length > room) body = `${body.slice(0, room)}\n[Cited method text truncated for this reading.]`;
      used += body.length;
      chunks.push(`Cited method already opened: ${item.source}\n${body}`);
    }
  }
  return chunks.join("\n\n");
}

export function writeSourceLogs(cacheDir: string, paperIds: string[]): void {
  const dir = path.join(cacheDir, "source-logs");
  fs.mkdirSync(dir, { recursive: true });
  for (const id of paperIds) {
    const textPath = path.join(cacheDir, "papers", `${id}.md`);
    if (!fs.existsSync(textPath)) continue;
    const text = fs.readFileSync(textPath, "utf8");
    fs.writeFileSync(path.join(dir, `${id}.md`), renderSourceLog(id, text, sourceItems(cacheDir, id)));
  }
}

export function missingBenchmarkTexts(cacheDir: string, paperIds: string[]): string[] {
  return paperIds.filter((id) => !fs.existsSync(path.join(cacheDir, "papers", `${id}.md`)));
}
