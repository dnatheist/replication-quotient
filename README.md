# Replication Quotient

Replication Quotient (RQ) is a public site that helps authors make papers easier to replicate. Upload or paste the methods and results of a paper or draft and get an RQ, a criterion breakdown, a position against the benchmark, and practical suggestions.

RQ asks whether an honest reader could reproduce the Results from the Materials and Methods. It does not judge whether a finding is true, and it is not a fraud detector.

The project is led by Alan Couch, a scientist in Australia (PhD, University of Canberra).

## What the site does

- Scores a paper against rubric `rq-blind-3`.
- Keeps openness (data, code, open access) separate from RQ. Openness never changes RQ.
- Applies the low-n check, with an exemption for descriptive studies.
- Treats descriptive taxonomy papers as out of scope.
- Processes uploads in memory only. Drafts and results are not stored, and paper content is not logged.

The public site stays in demo mode and shows a worked example unless `RQ_LIVE_SCORING=1` is set together with a model key. Leave live scoring off while the key is on a free tier that may use submitted text to improve the provider's products. The benchmark rescore can use the key without turning live scoring on.

```bash
npm run rescore -- --pilot --max-cost 10
```

The rescore reads `data/rescore-cache/`. That folder stays out of the repository because some full texts are not openly licensed for redistribution. The script builds each paper's source log from the cached supplement and method inventories, and a check may use a supplement only when its converted text is in `data/rescore-cache/supplements/`. It does not download papers or open new sources. It calls the Gemini OpenAI-compatible endpoint and uses the current Flash model from the model list, unless `RQ_MODEL_NAME` is set. Free-tier rate limits are retried with backoff.

## Run locally

```bash
npm install
npm test
npm run dev
```

Open http://localhost:3000.

To enable live scoring, set `RQ_LIVE_SCORING=1` and `RQ_MODEL_API_KEY`. Do not put the key in client code. Do not enable live scoring with a free-tier key. Leave `RQ_LIVE_SCORING` unset until live scoring should be on.

Live scoring defaults to Google Gemini, using the OpenAI-compatible endpoint `https://generativelanguage.googleapis.com/v1beta/openai/` and the Flash model `gemini-3.8-flash`, the same model and endpoint as the benchmark rescore. `RQ_MODEL_PROVIDER`, `RQ_MODEL_NAME` and `RQ_MODEL_BASE_URL` are optional overrides. Live scores use rubric `rq-blind-3` and the recentred calibration M = 93.59, S = 8.1563.

```bash
RQ_MODEL_API_KEY=...
```

Other providers, when `RQ_MODEL_PROVIDER` is set: `openai`, `groq`, `openrouter`, `anthropic`, or `openai-compatible` with `RQ_MODEL_BASE_URL`. `OPENAI_API_KEY`, `GROQ_API_KEY` and `OPENROUTER_API_KEY` are accepted as fallbacks.

## Live scores

The home page counts replication quotients calculated, starting at the 200 benchmark papers and adding one for each successful live score. Each of those scores also appends the UTC time, the RQ and the rubric version. Uploaded drafts are not stored.

A live score returns a job id straight away. The score page then checks that job until the report is ready. The job row holds only the status and, briefly, the finished report. It does not hold the paper text. The report is deleted after the page fetches it, or after one hour. Each job can add to the counter and the score log only once.

Alan can download that log at `/score-log` with `RQ_SCORE_LOG_TOKEN`. Live scoring also uses `RQ_DAILY_SCORE_CAP` (default 100), `RQ_IP_HOURLY_LIMIT` (default 3) and `RQ_IP_DAILY_LIMIT` (default 10). Optional bot-check keys are `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`. Without them, the form uses a honeypot and a timing check.

## Page copy

Human-readable page text lives in `content/`. Edit the file for a page, then reload the site. The pages read these files directly.

- `content/site.yaml` — site name, navigation, footer and skip link
- `content/home.yaml` — home page, including the benchmark plot labels
- `content/score.yaml` — score page form, buttons and messages
- `content/score-report.yaml` — score report headings and labels
- `content/how-it-works.yaml` — How RQ works page
- `content/improve.yaml` — Improve replication page
- `content/open-science.yaml` — Open science page
- `content/integrity.yaml` — Research integrity page
- `content/contribute.yaml` — Contribute page
- `content/about.yaml` — About page

Rubric wording, check prompts and changelog text stay in `rubric/`.

## Update the rubric

1. Edit `rubric/rq-rubric.v1.yaml`.
2. Run `npm run rubric:build`. The script validates the file against `rubric/rq-rubric.schema.json` and writes `src/generated/rubric.json`.
3. Add a note to `rubric/CHANGELOG.md`. If scores would change, give the rubric a new version id.
4. Run `npm test`.

Do not change the criterion weights unless that review has been decided. The current weights are C1 20, C2 20, C3 20, C4 15, C5 10, C6 15.

## Update the norms

1. Add or replace CSV files in `data/benchmark/`.
2. Run `npm run norms:build`.
3. Run `npm test`. The tests recompute every rq-blind-3 benchmark RQ from the stored core scores.

The RQ calibration is M = 93.59 and S = 8.1563, the mean and sample SD of the 200 benchmark core scores, recorded on 31 December 2026. The previous frozen values, M = 78.5417 and S = 7.9015 from the 24 round 2 papers, stay documented in the rubric file.

## Scoring formula

Each check is yes = 1, partial = 0.5, no = 0. The share of applicable checks selects a criterion level:

- 0.85 or more: full marks
- 0.60 to under 0.85: about two thirds
- 0.30 to under 0.60: about a third
- under 0.30: zero

Core is the sum of the six levels. Then:

```text
RQ = round(100 + 15 × (core − 93.59) / 8.1563, 1)
```

## Licences

- Code: MIT, see `LICENSE`.
- Rubric, benchmark notes and documentation: CC BY 4.0, see `LICENSE-CC-BY-4.0.txt`. Alan may change either licence before the public GitHub release.

## Contributing

See `CONTRIBUTING.md` and `CODE_OF_CONDUCT.md`.
