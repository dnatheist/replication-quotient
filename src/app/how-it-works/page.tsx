import fs from "node:fs";
import path from "node:path";
import rubricJson from "@/generated/rubric.json";
import normsJson from "@/generated/norms.json";
import { fill, loadContent } from "@/lib/content";
import type { Norms, Rubric } from "@/lib/rq/types";

const rubric = rubricJson as Rubric;
const norms = normsJson as Norms;

interface HowContent {
  title: string;
  rubric_line: string;
  checks_title: string;
  checks: string[];
  criteria_title: string;
  criterion_headers: string[];
  openness_title: string;
  openness_items: string[];
  rules_title: string;
  norms_title: string;
  norms_summary: string;
  field_headers: string[];
  papers_title: string;
  papers_intro: string;
  paper_headers: string[];
  one_reading: string;
  readings_suffix: string;
  limitations_title: string;
  limitations: string[];
  scope_title: string;
  scope_text: string;
  changelog_title: string;
}

export const metadata = { title: "How RQ works" };

export default function HowItWorksPage() {
  const copy = loadContent<HowContent>("how-it-works");
  const changelog = fs.readFileSync(path.join(process.cwd(), "rubric/CHANGELOG.md"), "utf8");
  const values = {
    version: rubric.rubric_version,
    updated: rubric.updated ?? "",
    expression: rubric.formula.expression,
    mean: norms.calibration.core_mean,
    sd: norms.calibration.core_sd,
    rounding: rubric.formula.rounding,
    n: norms.position.n,
    median: norms.position.summary.median,
    min: norms.position.summary.min,
    max: norms.position.summary.max,
  };
  return (
    <>
      <h1>{copy.title}</h1>
      <p className="lede">{rubric.question}</p>
      <p>{fill(copy.rubric_line, values)}</p>

      <h2>{copy.checks_title}</h2>
      <ol>
        {copy.checks.map((item) => (
          <li key={item}>{fill(item, values)}</li>
        ))}
      </ol>

      <h2>{copy.criteria_title}</h2>
      <table>
        <thead>
          <tr>
            {copy.criterion_headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rubric.criteria.map((criterion) => (
            <tr key={criterion.id}>
              <td>
                {criterion.id} {criterion.name}
              </td>
              <td>{criterion.max}</td>
              <td>{criterion.levels.zero}</td>
              <td>{criterion.levels.third}</td>
              <td>{criterion.levels.two_thirds}</td>
              <td>{criterion.levels.full}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {rubric.criteria.map((criterion) => (
        <section key={criterion.id}>
          <h3>
            {criterion.id} {criterion.name}
          </h3>
          <p>{criterion.anchors}</p>
          <ul>
            {criterion.checks.map((check) => (
              <li key={check.id}>
                <strong>{check.id}</strong> {check.prompt}
                {check.rules ? ` ${check.rules}` : ""}
                {check.na_allowed ? ` na: ${check.na_when}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <h2>{copy.openness_title}</h2>
      <p>{rubric.openness.note}</p>
      <ul>
        {copy.openness_items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h2>{copy.rules_title}</h2>
      <ul>
        {rubric.rules
          .filter((rule) => rule.id !== "integrity")
          .map((rule) => (
            <li key={rule.id}>{rule.text}</li>
          ))}
      </ul>

      <h2>{copy.norms_title}</h2>
      <p>{norms.calibration.source}</p>
      <p>{norms.position.source}</p>
      <p>{fill(copy.norms_summary, { ...values, mean: norms.position.summary.mean })}</p>
      <table>
        <thead>
          <tr>
            {copy.field_headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.entries(norms.position.by_field).map(([field, summary]) => (
            <tr key={field}>
              <td>{field}</td>
              <td>{summary.n}</td>
              <td>{summary.mean}</td>
              <td>{summary.median}</td>
              <td>{summary.min}</td>
              <td>{summary.max}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 id="benchmark-papers">{copy.papers_title}</h2>
      <p>{copy.papers_intro}</p>
      <table>
        <thead>
          <tr>
            {copy.paper_headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {norms.position.papers.map((paper) => (
            <tr key={paper.id}>
              <td>{paper.id}</td>
              <td>{paper.title}</td>
              <td>{paper.field}</td>
              <td>{paper.rq.toFixed(1)}</td>
              <td>{paper.rq_range > 0 ? paper.rq_range.toFixed(1) : "—"}</td>
              <td>{paper.one_reading ? copy.one_reading : `${paper.readings} ${copy.readings_suffix}`}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>{copy.limitations_title}</h2>
      <ul>
        {copy.limitations.map((item) => (
          <li key={item}>{fill(item, values)}</li>
        ))}
      </ul>

      <h2>{copy.scope_title}</h2>
      <p>{copy.scope_text}</p>

      <h2>{copy.changelog_title}</h2>
      <pre style={{ whiteSpace: "pre-wrap" }}>{changelog}</pre>
    </>
  );
}
