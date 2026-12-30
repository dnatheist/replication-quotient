import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

const calibrationRows = readCsv("data/benchmark/round2_calibration_cores.csv");
const cores = calibrationRows.map((row) => Number(row.core));
const coreMean = mean(cores);
const coreSd = sampleSd(cores);

if (round(coreMean, 4) !== 78.5417 || round(coreSd, 4) !== 7.9015) {
  console.error(`Calibration drifted: M=${coreMean}, S=${coreSd}`);
  process.exit(1);
}

const round2 = readCsv("data/benchmark/round2_v2_medians.csv").map((row) => ({
  id: row.id,
  field: row.field,
  rq: Number(row.rq_median),
  core: Number(row.core_median),
}));

for (const row of round2) {
  const expected = rqFromCore(row.core, 78.5417, 7.9015);
  if (expected !== row.rq) {
    console.error(`Round 2 RQ mismatch for ${row.id}: ${expected} vs ${row.rq}`);
    process.exit(1);
  }
}

const round4 = readCsv("data/benchmark/round4_papers.csv").map((row) => ({
  id: row.paper,
  field: "environmental science",
  rq: Number(row.adjudicated_rq),
  core: Number(row.adjudicated_core),
}));

for (const row of round4) {
  const expected = rqFromCore(row.core, 78.5417, 7.9015);
  if (expected !== row.rq) {
    console.error(`Round 4 RQ mismatch for ${row.id}: ${expected} vs ${row.rq}`);
    process.exit(1);
  }
}

const pooled = [...round2, ...round4];
const byField = {};
for (const field of ["freshwater", "ecosystem science", "environmental science"]) {
  const values = pooled.filter((row) => row.field === field).map((row) => row.rq);
  byField[field] = { ...summarise(values), rq_values: values };
}

const norms = {
  generated_at: "2026-12-29",
  rubric_version: "rq-blind-2",
  calibration: {
    source: "Mean and sample SD of the 24 round 2 single-rater core scores. Frozen so later RQ values stay comparable.",
    n: cores.length,
    core_mean: 78.5417,
    core_sd: 7.9015,
    note: "RQ = 100 + 15 × (core − M) / S, rounded to 1 decimal. Norms for position use the benchmark to date and do not change M or S.",
  },
  position: {
    source:
      "Round 2 three-rater median RQ for 24 freshwater and ecosystem science papers, plus round 4 adjudicated RQ for 50 environmental science papers.",
    n: pooled.length,
    rq_values: pooled.map((row) => row.rq),
    summary: summarise(pooled.map((row) => row.rq)),
    by_field: byField,
  },
};

const out = path.join(root, "data/norms.json");
fs.writeFileSync(out, JSON.stringify(norms, null, 2) + "\n");
fs.mkdirSync(path.join(root, "src/generated"), { recursive: true });
fs.writeFileSync(path.join(root, "src/generated/norms.json"), JSON.stringify(norms, null, 2) + "\n");
console.log(`Wrote data/norms.json from ${pooled.length} benchmark papers.`);
