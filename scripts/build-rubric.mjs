import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "yaml";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rubricPath = path.join(root, "rubric/rq-rubric.v1.yaml");
const schemaPath = path.join(root, "rubric/rq-rubric.schema.json");
const outPath = path.join(root, "src/generated/rubric.json");

const rubric = yaml.parse(fs.readFileSync(rubricPath, "utf8"));
const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(schema);
if (!validate(rubric)) {
  console.error(validate.errors);
  process.exit(1);
}

const weight = rubric.criteria.reduce((sum, criterion) => sum + criterion.max, 0);
if (weight !== 100) {
  console.error(`Core weights sum to ${weight}, expected 100.`);
  process.exit(1);
}

const expected = { C1: 20, C2: 20, C3: 20, C4: 15, C5: 10, C6: 15 };
for (const criterion of rubric.criteria) {
  if (expected[criterion.id] !== criterion.max) {
    console.error(`Weight for ${criterion.id} is ${criterion.max}, expected ${expected[criterion.id]}.`);
    process.exit(1);
  }
  if (criterion.levels.full !== criterion.max) {
    console.error(`${criterion.id} full marks must equal its weight.`);
    process.exit(1);
  }
}

for (const criterion of rubric.criteria) {
  for (const check of criterion.checks) {
    if (!rubric.suggestions[check.id]) {
      console.error(`Missing suggestions for ${check.id}.`);
      process.exit(1);
    }
  }
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(rubric, null, 2) + "\n");
console.log(`Wrote ${path.relative(root, outPath)} (${rubric.rubric_version})`);
