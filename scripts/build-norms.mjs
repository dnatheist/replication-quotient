import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "yaml";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readCsv(file) {
  const text = fs.readFileSync(path.join(root, file), "utf8").trim();
  const lines = text.split(/\r?\n/);
  const headers = splitCsv(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = splitCsv(line);
    return Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""]));
  });
}

function splitCsv(line) {
  const cells = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells;
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function sampleSd(values) {
  const m = mean(values);
  const variance = values.reduce((sum, value) => sum + (value - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

function quantile(sorted, p) {
  const index = (sorted.length - 1) * p;
  const low = Math.floor(index);
  const high = Math.ceil(index);
  if (low === high) return sorted[low];
  return sorted[low] + (sorted[high] - sorted[low]) * (index - low);
}

function summarise(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    n: sorted.length,
    mean: round(mean(sorted), 2),
    sd: round(sampleSd(sorted), 2),
    median: round(quantile(sorted, 0.5), 2),
    q1: round(quantile(sorted, 0.25), 2),
    q3: round(quantile(sorted, 0.75), 2),
    min: sorted[0],
    max: sorted[sorted.length - 1],
  };
}

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function rqFromCore(core, m, s) {
  return round(100 + 15 * ((core - m) / s), 1);
}

const rubric = yaml.parse(fs.readFileSync(path.join(root, "rubric/rq-rubric.v1.yaml"), "utf8"));
const coreMean = rubric.formula.core_mean;
const coreSd = rubric.formula.core_sd;

const pooled = readCsv("data/benchmark/rq_blind_3_papers.csv").map((row) => ({
  id: row.id,
  title: row.title,
  field: row.field,
  source: row.source,
  rq: Number(row.rq),
  core: Number(row.core),
  rq_range: Number(row.rq_range),
  readings: Number(row.readings),
  one_reading: row.one_reading === "yes",
}));

if (pooled.length !== 200) {
  console.error(`Expected 200 rq-blind-3 benchmark papers, found ${pooled.length}.`);
  process.exit(1);
}

const cores = pooled.map((row) => row.core);
if (round(mean(cores), 2) !== coreMean || round(sampleSd(cores), 4) !== coreSd) {
  console.error(`Calibration does not match the benchmark cores: M=${mean(cores)}, S=${sampleSd(cores)}`);
  process.exit(1);
}

for (const row of pooled) {
  const expected = rqFromCore(row.core, coreMean, coreSd);
  if (expected !== row.rq) {
    console.error(`rq-blind-3 RQ mismatch for ${row.id}: ${expected} vs ${row.rq}`);
    process.exit(1);
  }
}

const byField = {};
for (const field of [...new Set(pooled.map((row) => row.field))].sort()) {
  const values = pooled.filter((row) => row.field === field).map((row) => row.rq);
  byField[field] = { ...summarise(values), rq_values: values };
}

const norms = {
  generated_at: "2026-12-31",
  rubric_version: "rq-blind-3",
  calibration: {
    source: `Mean and sample SD of the ${pooled.length} benchmark core scores, recentred on ${rubric.formula.calibrated}. Previous frozen values: M = ${rubric.formula.previous_core_mean}, S = ${rubric.formula.previous_core_sd}.`,
    n: pooled.length,
    core_mean: coreMean,
    core_sd: coreSd,
    note: "RQ = 100 + 15 × (core − M) / S, rounded to 1 decimal. The benchmark mean RQ is 100 and the SD is 15.",
  },
  position: {
    source:
      "RQ under rq-blind-3 for 200 papers: the earlier 100-paper benchmark plus 50 PeerJ and 50 PLOS ONE papers. M and S are the mean and sample SD of these 200 core scores.",
    n: pooled.length,
    rq_values: pooled.map((row) => row.rq),
    summary: summarise(pooled.map((row) => row.rq)),
    by_field: byField,
    papers: pooled,
  },
};

const out = path.join(root, "data/norms.json");
fs.writeFileSync(out, JSON.stringify(norms, null, 2) + "\n");
fs.mkdirSync(path.join(root, "src/generated"), { recursive: true });
fs.writeFileSync(path.join(root, "src/generated/norms.json"), JSON.stringify(norms, null, 2) + "\n");
console.log(`Wrote data/norms.json from ${pooled.length} benchmark papers.`);
