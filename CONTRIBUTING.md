# Contributing

Contributions come in as GitHub pull requests at [dnatheist/replication-quotient](https://github.com/dnatheist/replication-quotient). Alan reviews them. Accepted changes are brought into the main Origin repository and mirrored back to GitHub.

## Licences

Code is under the MIT licence. See `LICENSE`.

The rubric, benchmark notes and documentation are under CC BY 4.0. See `LICENSE-CC-BY-4.0.txt`.

## Rubric changes

The rubric lives in `rubric/rq-rubric.v1.yaml`. Propose a change in a GitHub pull request. Edit that file, then run:

```bash
npm run rubric:build
npm test
```

Say whether existing RQ values stay comparable. If they do not, bump `rubric_version` and update `rubric/CHANGELOG.md`.

Benchmark norms are regenerated with `npm run norms:build`.

## What not to change casually

- Criterion weights: 20, 20, 20, 15, 10, 15.
- The rule that openness never changes RQ.
- The one-link rule for cited methods.
- The rule that an unopened cited method is recorded as "could not open" and scored partial, unless the paper itself shows the detail is missing.
- The exclusion of taxonomy papers.

## Conduct

See `CODE_OF_CONDUCT.md`. Please do not use issues to allege misconduct by named authors.
