export const metadata = { title: "Contribute" };

export default function ContributePage() {
  return (
    <>
      <h1>Contribute</h1>
      <p className="lede">
        The scoring code, rubric and benchmark notes are meant to be open. When the repository is published on GitHub, anyone
        can propose a rubric clarification or a scoring fix with an issue or a pull request.
      </p>
      <h2>How the rubric is versioned</h2>
      <p>
        The human-editable rubric is <code>rubric/rq-rubric.v1.yaml</code>. It holds the criteria, checks, weights, levels,
        formula and the suggestion text. A JSON schema in <code>rubric/rq-rubric.schema.json</code> checks the file. The site
        reads a compiled copy, rebuilt with <code>npm run rubric:build</code>. Changing a weight or a check does not require a
        change to the scoring code.
      </p>
      <p>
        The current rubric version is <code>rq-blind-3</code>. The changelog is <code>rubric/CHANGELOG.md</code>. A change that
        alters scores should get a new rubric version, a changelog entry, and a fresh look at the benchmark.
      </p>
      <h2>How the norms are updated</h2>
      <p>
        Benchmark tables live in <code>data/benchmark/</code>. Running <code>npm run norms:build</code> regenerates{" "}
        <code>data/norms.json</code>. The RQ calibration mean and standard deviation stay frozen unless the changelog records a
        deliberate recalibration. Position norms can grow as more scored papers are added.
      </p>
      <h2>What a useful contribution looks like</h2>
      <ul>
        <li>A clearer yes / partial / no rule for a check that raters still disagree on.</li>
        <li>A suggestion that tells an author exactly what to add.</li>
        <li>A test that shows the rq-blind-3 benchmark RQ values still recompute.</li>
        <li>A note on a limitation, with evidence from scored papers.</li>
      </ul>
      <p>
        Please do not change the criterion weights in a drive-by edit. Weight review is a separate decision, and the current
        weights are 20, 20, 20, 15, 10 and 15.
      </p>
      <p>
        Until the GitHub repository is public, use the contact route on the About page. The repository address will be added
        here when it is published.
      </p>
    </>
  );
}
