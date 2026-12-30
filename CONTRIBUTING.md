# Contributing

Thank you for helping improve Replication Quotient. The project is about clearer methods and easier replication.

## Before you change scores

The rubric lives in `rubric/rq-rubric.v1.yaml`. Edit that file, then run:

```bash
npm run rubric:build
npm test
```

The build fails if the file does not match `rubric/rq-rubric.schema.json`, if a core check has no suggestion, or if a criterion weight is not the published value.

Benchmark norms are regenerated with:

```bash
npm run norms:build
```

A pull request that changes scoring should say whether existing RQ values stay comparable. If they do not, bump `rubric_version` and update `rubric/CHANGELOG.md`.

## Good pull requests

- A tighter decision rule for a check, with an example.
- A clearer suggestion for authors.
- A test that locks a published benchmark value.
- A documentation fix.

## What not to change casually

- Criterion weights: 20, 20, 20, 15, 10, 15.
- The rule that openness never changes RQ.
- The one-link rule for cited methods.
- The rule that an unopened cited method is recorded as "could not open" and scored partial, unless the paper itself shows the detail is missing.
- The exclusion of taxonomy papers.

## Conduct

See `CODE_OF_CONDUCT.md`. Please do not use issues to allege misconduct by named authors.
