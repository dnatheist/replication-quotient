import fs from "node:fs";
import path from "node:path";
import rubricJson from "@/generated/rubric.json";
import normsJson from "@/generated/norms.json";
import type { Norms, Rubric } from "@/lib/rq/types";

const rubric = rubricJson as Rubric;
const norms = normsJson as Norms;

export const metadata = { title: "How RQ works" };

export default function HowItWorksPage() {
  const changelog = fs.readFileSync(path.join(process.cwd(), "rubric/CHANGELOG.md"), "utf8");
  return (
    <>
      <h1>How RQ works</h1>
      <p className="lede">{rubric.question}</p>
      <p>
        Rubric version <strong>{rubric.rubric_version}</strong>, updated {rubric.updated}. The live rubric is the file{" "}
        <code>rubric/rq-rubric.v1.yaml</code>. Weights are part of that file and are not changed by the website code.
      </p>

      <h2>From checks to RQ</h2>
      <ol>
        <li>Each criterion has a short list of checks. Yes counts 1, partial counts 0.5, and no counts 0. Checks marked na are left out of the share.</li>
        <li>The share of check points chooses one of four levels: full marks at 0.85 or more, about two thirds from 0.60, about a third from 0.30, otherwise zero.</li>
        <li>The six criterion levels add to a core score out of 100.</li>
        <li>
          RQ uses an IQ-style scale: {rubric.formula.expression}. M and S are the mean and sample standard deviation of the 24
          round 2 calibration papers: M = {norms.calibration.core_mean}, S = {norms.calibration.core_sd}. The result is rounded to{" "}
          {rubric.formula.rounding} decimal place.
        </li>
        <li>Openness is scored out of 13 and reported beside RQ. It is never added to the core or to RQ.</li>
      </ol>

      <h2>Criteria and weights</h2>
      <table>
        <thead>
          <tr>
            <th>Criterion</th>
            <th>Max</th>
            <th>0</th>
            <th>About a third</th>
            <th>About two thirds</th>
            <th>Full</th>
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

      <h2>Openness, out of 13</h2>
      <p>{rubric.openness.note}</p>
      <ul>
        <li>Data: 6 repository, 5 supplements plus a database, 4 supplements, 3 raw sequences or partial data, 0 none.</li>
        <li>Code: 4 published, 2 partly shared, 0 none.</li>
        <li>Open access: 3 open, 0 paywalled.</li>
      </ul>

      <h2>Rules that stay fixed</h2>
      <ul>
        {rubric.rules
          .filter((rule) => rule.id !== "integrity")
          .map((rule) => (
            <li key={rule.id}>{rule.text}</li>
          ))}
      </ul>

      <h2>How the norms were derived</h2>
      <p>{norms.calibration.source}</p>
      <p>{norms.position.source}</p>
      <p>
        The position benchmark currently holds {norms.position.n} papers. Pooled RQ mean {norms.position.summary.mean}, median{" "}
        {norms.position.summary.median}, range {norms.position.summary.min} to {norms.position.summary.max}. The main position
        uses that pooled set. The field table also lists the 26 open-access papers as their own group. A later calibration should
        score a larger reference set and then leave M and S fixed so scores stay comparable.
      </p>
      <table>
        <thead>
          <tr>
            <th>Field</th>
            <th>Papers</th>
            <th>Mean RQ</th>
            <th>Median RQ</th>
            <th>Min</th>
            <th>Max</th>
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

      <h2 id="benchmark-papers">Benchmark papers</h2>
      <p>
        Each row is the rq-blind-3 RQ. The range is shown when the readings disagree. A paper scored from only one reading is
        marked.
      </p>
      <table>
        <thead>
          <tr>
            <th>Paper</th>
            <th>Title</th>
            <th>Field</th>
            <th>RQ</th>
            <th>Range</th>
            <th>Readings</th>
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
              <td>{paper.one_reading ? "One reading" : `${paper.readings} readings`}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Limitations</h2>
      <ul>
        <li>RQ scores documentation. A high RQ does not mean the finding is true, and a low RQ does not mean it is wrong.</li>
        <li>The public site uses one automated reading. The benchmark scores are the rq-blind-3 rescore. A paper has one reading, or three readings when the first reading was uncertain or close to a level boundary. The RQ range is the highest reading RQ minus the lowest. A range is shown beside the score when there is one. A paper with only one reading is marked. Disagreement does not change the score and does not exclude the paper.</li>
        <li>Cited methods are followed at most one level. Many cited sources are paywalled; an unopened source is scored partial under the existing rule.</li>
        <li>The calibration set is 24 papers, and the position set is {norms.position.n}. Those benchmark scores were made under {rubric.rubric_version}. M and S stay frozen. That is enough for a first benchmark, and still small.</li>
        <li>Criterion levels are coarse, so several strong papers can share the same RQ.</li>
        <li>Study-type modules are recorded to guide reporting. They do not change the core score or RQ.</li>
      </ul>

      <h2>Out of scope</h2>
      <p>
        Descriptive taxonomy papers are excluded. Their main result is a species description or classification, which this rubric
        is not designed to score. Reviews, and papers with no methods and results to repeat, are also a poor fit.
      </p>

      <h2>Changelog</h2>
      <pre style={{ whiteSpace: "pre-wrap" }}>{changelog}</pre>
    </>
  );
}
