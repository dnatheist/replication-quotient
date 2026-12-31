#!/usr/bin/env python3
"""Select 50 PeerJ and 50 PLOS ONE CC-BY research articles, 2020-2025."""

import csv
import json
import random
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SEED = 20261231
OUT = ROOT / "data/benchmark/batch200_selection.json"
FRAME = ROOT / "data/benchmark/batch200_eligible_frame.json"

QUERIES = {
    "PeerJ": 'JOURNAL:"PeerJ" AND PUB_YEAR:[2020 TO 2025] AND OPEN_ACCESS:y AND LICENSE:"cc by" AND PUB_TYPE:"research-article" AND IN_PMC:y',
    "PLOS ONE": 'JOURNAL:"PLoS One" AND PUB_YEAR:[2020 TO 2025] AND OPEN_ACCESS:y AND LICENSE:"cc by" AND PUB_TYPE:"research-article" AND IN_PMC:y',
}

EXCLUDE_TYPE = re.compile(
    r"review|editorial|correction|erratum|retraction|comment|letter|news|published erratum|systematic review|meta-analysis",
    re.I,
)
TAXONOMY = re.compile(
    r"\bsp\.\s*nov\b|\bgen\.\s*nov\b|new species|species nova|taxonomic revision|taxonomic review|nomenclatur",
    re.I,
)
STRATA = [
    ("medicine", re.compile(r"patient|clinical|cancer|tumou?r|disease|hospital|covid|surg|diabet|cardio|therap|drug|vaccine|trial|cohort|pregnan|infect", re.I)),
    ("ecology", re.compile(r"species|forest|river|soil|climate|biodivers|habitat|conserv|ecolog|wildlife|bird|fish|insect|marine|reef|population", re.I)),
    ("molecular", re.compile(r"gene|protein|cell|genome|rna|dna|express|molecul|enzyme|transcript|crispr|sequenc", re.I)),
    ("neuro", re.compile(r"brain|neural|neuron|cognit|psych|memory|cortex", re.I)),
    ("plants", re.compile(r"plant|crop|wheat|rice|maize|agricultur|leaf|seed|photosynth", re.I)),
    ("methods", re.compile(r"algorithm|software|model|method|pipeline|benchmark|machine learning|deep learning", re.I)),
]


def existing():
    ids, dois, pmcids = set(), set(), set()
    with (ROOT / "data/benchmark/rq_blind_3_papers.csv").open() as handle:
        for row in csv.DictReader(handle):
            ids.add(row["id"])
    extra = json.loads((ROOT / "data/rescore-cache/extra26.json").read_text())
    for row in extra:
        ids.add(row["id"])
        dois.add(row["doi"].lower())
        pmcids.add(row["pmcid"])
    for path in [ROOT / "data/benchmark/papers_batch3.csv", ROOT / "data/rescore-cache/papers.csv"]:
        if not path.exists():
            continue
        with path.open() as handle:
            for row in csv.DictReader(handle):
                if row.get("id"):
                    ids.add(row["id"])
                if row.get("pmcid"):
                    pmcids.add(row["pmcid"])
                url = row.get("url") or ""
                if url:
                    ids.add(url.rstrip("/").split("/")[-1])
    return ids, dois, pmcids


def fetch_page(query, cursor):
    params = {
        "query": query,
        "format": "json",
        "pageSize": 1000,
        "resultType": "lite",
        "cursorMark": cursor,
    }
    url = "https://www.ebi.ac.uk/europepmc/webservices/rest/search?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=60) as response:
        return json.loads(response.read().decode())


def collect(journal, query):
    cursor = "*"
    rows = []
    seen = set()
    while True:
        data = fetch_page(query, cursor)
        batch = data.get("resultList", {}).get("result", [])
        for hit in batch:
            pmcid = hit.get("pmcid")
            if not pmcid or pmcid in seen:
                continue
            seen.add(pmcid)
            rows.append(
                {
                    "journal": journal,
                    "pmcid": pmcid,
                    "pmid": hit.get("pmid"),
                    "doi": hit.get("doi"),
                    "title": re.sub("<[^>]+>", "", hit.get("title") or "").strip(),
                    "year": str(hit.get("pubYear") or ""),
                    "pub_type": hit.get("pubType") or "",
                    "has_suppl": hit.get("hasSuppl") or "",
                }
            )
        nxt = data.get("nextCursorMark")
        print(f"{journal}: {len(rows)} / {data.get('hitCount')}", flush=True)
        if not batch or not nxt or nxt == cursor:
            break
        cursor = nxt
        time.sleep(0.15)
    return rows


def stratum_of(title):
    for name, pattern in STRATA:
        if pattern.search(title):
            return name
    return "other"


def eligible(row, ids, dois, pmcids):
    if not row["pmcid"] or not row["doi"] or not row["title"]:
        return False
    if row["pmcid"] in pmcids or row["doi"].lower() in dois:
        return False
    if row["doi"].lower().startswith("10.7717/peerj."):
        article = row["doi"].split(".")[-1]
        if article in ids:
            return False
    if EXCLUDE_TYPE.search(row["pub_type"]) or EXCLUDE_TYPE.search(row["title"]):
        return False
    if TAXONOMY.search(row["title"]):
        return False
    year = int(row["year"] or 0)
    return 2020 <= year <= 2025


def sample(rows, n, rng):
    buckets = {}
    for row in rows:
        buckets.setdefault(row["stratum"], []).append(row)
    for bucket in buckets.values():
        rng.shuffle(bucket)
    chosen = []
    names = sorted(buckets)
    while len(chosen) < n and any(buckets[name] for name in names):
        for name in names:
            if buckets[name] and len(chosen) < n:
                chosen.append(buckets[name].pop())
    return chosen


def main():
    ids, dois, pmcids = existing()
    frame = {}
    selected = []
    rng = random.Random(SEED)
    for journal, query in QUERIES.items():
        raw = collect(journal, query)
        keep = []
        for row in raw:
            if not eligible(row, ids, dois, pmcids):
                continue
            row["stratum"] = stratum_of(row["title"])
            keep.append(row)
        keep.sort(key=lambda row: row["pmcid"])
        frame[journal] = [{"pmcid": row["pmcid"], "doi": row["doi"], "stratum": row["stratum"]} for row in keep]
        picked = sample(keep, 50, rng)
        for index, row in enumerate(picked, start=1):
            prefix = "p20" if journal == "PeerJ" else "o20"
            row["id"] = f"{prefix}-{index:02d}"
            selected.append(row)
        print(journal, "eligible", len(keep), "selected", len(picked), flush=True)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    FRAME.write_text(json.dumps({"seed": SEED, "queries": QUERIES, "frame": frame}, indent=2) + "\n")
    OUT.write_text(
        json.dumps(
            {
                "seed": SEED,
                "method": (
                    "Europe PMC search for CC-BY research articles in PMC, 2020-2025, separately for PeerJ and PLOS ONE. "
                    "Excluded the existing 100 papers by PeerJ article id, DOI or PMCID; excluded reviews, editorials, "
                    "corrections, retractions and taxonomy titles. Eligible papers were sorted by PMCID, assigned a subject "
                    "stratum from the title, shuffled within each stratum with random.Random(seed), and drawn round-robin "
                    "across strata until 50 papers per journal."
                ),
                "queries": QUERIES,
                "strata": [name for name, _ in STRATA] + ["other"],
                "papers": selected,
            },
            indent=2,
        )
        + "\n"
    )
    print("wrote", OUT, "n", len(selected))


if __name__ == "__main__":
    main()
