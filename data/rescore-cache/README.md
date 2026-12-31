# Rescore cache

`npm run rescore` reads this folder. It does not download papers or open supplements.

Expected files:

- `papers/<id>.md` — extracted text already used for the earlier benchmark score
- `source-logs/<id>.md` — what was opened and what could not be opened for that paper
- `prior/rater1.json`, `prior/rater2.json`, `prior/rater3.json` — the earlier three readings, with check answers
- `adjudicated.json` — optional check-level adjudicated answers for the pilot comparison

The current benchmark has 74 papers: 24 from round 2 and 50 from round 4.
