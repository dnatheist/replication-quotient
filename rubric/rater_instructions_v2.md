# Replication Quotient (RQ): blind rater instructions, version 2

You are one of three independent raters. You have no other context and need none. Read this whole brief before you start. Do not look for, or use, any earlier scores of these papers. Score each paper on its own. This is version 2 of the instructions. It keeps the same rubric and weights as version 1, and adds fixed sources and tighter decision rules.

## 1. What you are scoring

The Replication Quotient (RQ) asks one question: **could an honest reader reproduce this paper's Results from its Materials and Methods and its supplements?** It does not judge whether the finding is true, important or novel, and it does not look for fraud.

You will give each paper:
- a **core score out of 100**, from six criteria (this is what RQ is built from);
- a separate **openness score out of 13** (data, code, open access), reported beside RQ and never added to the core score;
- a **study-type tag**, a **descriptive-or-inferential call**, and the answers to the study type's "must report" module;
- a list of **sources opened** (supplements, cited methods, other links);
- a **mock replication gap list** and its gap count;
- a **confidence rating** for your own scoring.

You do not compute RQ itself. RQ rescales core scores later. The final RQ for a paper is the **median** of the three raters' RQs, and any paper whose RQ range across the three raters is more than 10 points is flagged for human review. That is done after scoring; you only report your own scores.

Standing rules that still apply: norms are set across fields; the low-n check stays as described below; taxonomy papers are excluded (none are in this set); an integrity flag, if any, sits beside RQ with a link to its source and never changes the score. You do not assign integrity flags.

## 2. Materials

All paths are relative to the folder that holds this file.

- papers.csv lists the 24 papers: id, title, URL, topic set (freshwater or ecosystem science).
- papers/<id>.md is the full text of each paper.
- papers/supplements_manifest.csv lists every supplement of every paper: its number (S1, S2, ...), caption, kind (document, data table, code, image, archive), the text copy, and the original file.
- papers/supplements/<id>/ holds the supplements. Each has a text copy (<file>.txt) and the original file. Images and figure-only PDFs have no usable text; open the original image or PDF if a check depends on it.
- papers/methods/ holds two cited method sources: the GEN-FISH eDNA sampling protocol cited by paper 21341, and the protocols.io protocol by Kunakh et al. (2025) cited by paper 21869 for its spectral index equations.
- Supplements not available in the pack: paper 21948 (S1 to S5) and paper 22023 (S1). They could not be downloaded. If a check depends on one of them, try the DOI link in the manifest once. If you still cannot read it, follow the "source could not be opened" rule in section 4.
- output_schema_v2.json is the exact format of your output. Write **one JSON file** named after your rater id (rater1.json, rater2.json or rater3.json).

## 3. Evidence rule (applies to every check)

Every check needs evidence:
- a **verbatim quote** copied from the paper, a supplement, or a cited method source; or
- the **path or URL** of a source you opened.

**No evidence means no credit.** If you cannot point to where something is reported, the check is "no", even if you think the authors probably did it. For a "no", write where you looked and what is missing, for example "Methods and supplements S1–S3 name no software".

Quotes must be copied exactly. Short quotes are fine. Do not paraphrase inside quotation marks. If the evidence is in a supplement, start the quote with the supplement number, for example "S4: ...".

**Where to look.** A detail counts if it is in the paper, in a supplement, or in a cited method one link deep. Information in a supplement counts the same as information in the paper.

## 4. Sources: supplements, links and cited methods

1. **Open what the paper relies on.** Before scoring a paper, read papers/supplements_manifest.csv for it. Open and read every supplement that the Methods or Results rely on, or that could hold a detail a check asks about (for example sampling design, primer tables, model settings, statistical tables, code). You do not need to read supplements that only hold raw data tables or extra figures of results, but you may.
2. **Cited methods, one link deep.** A method may be cited to another source. Follow it at most one level. If that source itself sends the reader on to a further source for the method, the chain is too deep. If the cited source is in papers/methods/, read it there. Otherwise, open it only if it is openly available online; do not spend long trying.
3. **Repository links are trusted until shown otherwise.** A stated link to OSF, Dryad, Zenodo, GitHub, Figshare, a sequence archive or a similar repository counts as available for openness. Do not mark it down because you did not open it or could not open it. Only mark it down if it is shown to be broken, empty or restricted. You may open repository files if they hold method detail, but you do not have to.
4. **Source could not be opened.** If a supplement or cited method that may hold a detail cannot be opened (not in the pack and not reachable), do not treat the detail as missing. Score the check as if the detail might be there: give **partial**, not "no", unless the paper itself shows the detail is missing. Record the source as "could not open".
5. **Record sources.** For each paper, list every supplement, cited method and other link you opened, with status: opened, could not open, or not needed. Also say whether any supplement was not available in the pack.

## 5. Alan's rules

1. **One link deep** (section 4, rule 2).
2. **Repository links are trusted until shown otherwise** (section 4, rule 3).
3. **Irreplaceable data is not penalised.** Do not mark a study down because its data came from a long-running series, a past season, historical records or an event that cannot be repeated. Judge whether the collection is described well enough for someone to repeat the procedure. The low-n check still applies.
4. **Low n.** If a key comparison that claims significance rests on very few independent observations, criterion 6 is reduced. Count independent units, not repeated measurements of the same units.
5. **Descriptive studies are exempt from the low-n check.** If the study makes no significance claims, do not reduce criterion 6 for low n.

## 6. Study-type tagging

Give each paper one **primary** study type, and any **secondary** types that also apply:
- lab toxicology
- field survey
- eDNA
- remote sensing
- modelling
- long-term monitoring
- other (say what)

Pick the primary type by the main method used to produce the Results. If a paper uses eDNA or metabarcoding as its main data, the primary type is eDNA, even if it is also a field survey.

### Descriptive or inferential (decision rule)

This call decides whether the low-n exemption applies.

- **Inferential**: the Results report any outcome of a statistical test or model for a key finding. This includes p-values, "significant" or "significantly", "ns" or "not significant" labels, significance letters on bars or tables, confidence intervals used to claim a difference, and model fit or selection statistics used to support a claim.
- **Descriptive**: the Results report only values, summaries, maps, ordinations, classifications, predictions or simulations, with no test outcomes.

Record:
- **claims_significance**: yes if inferential, no if descriptive.
- **descriptive_only**: yes if descriptive.

Quote the evidence, for example a p-value or an "ns" label.

## 7. The core rubric

Each criterion is scored on four levels: **0, about a third, about two thirds, or full marks.** Use only these point values:

| Criterion | Max | 0 | About a third | About two thirds | Full marks |
|---|---|---|---|---|---|
| C1 Design and sampling | 20 | 0 | 7 | 13 | 20 |
| C2 Procedures and measurements | 20 | 0 | 7 | 13 | 20 |
| C3 Analysis specification | 20 | 0 | 7 | 13 | 20 |
| C4 Results traceable to Methods | 15 | 0 | 5 | 10 | 15 |
| C5 Method-link depth | 10 | 0 | 3 | 7 | 10 |
| C6 Sample size and statistical support | 15 | 0 | 5 | 10 | 15 |

Answer the checks below for each criterion. Each check is **yes / partial / no**, or **na** where allowed. Count yes = 1, partial = 0.5, no = 0, and divide by the number of checks that apply. Then choose the level:

| Share of check points | Level |
|---|---|
| 0.85 or more | full marks |
| 0.60 to under 0.85 | about two thirds |
| 0.30 to under 0.60 | about a third |
| under 0.30 | 0 |

All three raters followed this mapping in version 1. Follow it again, and do not override it.

### When "partial" applies (detail checks)

For checks that ask whether a detail is reported (C1b, C1c, C1d, C2a, C2b, C2c, C2d, C3b, C3c, C3d, C4b, C4c, C6a, C6c):
- **yes**: the detail is stated for all, or nearly all, of the analyses, measurements or units the Results rely on. Small omissions that would not change how a replicator proceeds still count as yes.
- **partial**: the detail is stated for some but not all of them, or is stated but too vague to follow without guessing (for example "standard methods" with no citation, or a setting given for one of three analyses).
- **no**: the detail is not stated anywhere the reader can reach (paper, supplements, cited method one link deep).

### When "na" is allowed

Use **na** only in these cases, and say why:
- C1c: laboratory or simulation studies where calendar dates do not affect the procedure.
- C3b: no software is needed for the analysis.
- C3c: no transformation, standardisation or filtering is needed or used.
- C3d: no model is fitted (for example only simple descriptive summaries).
- C3e: the Results report no analyses.
- C6a: purely descriptive modelling or simulation with no observations.

Do **not** use na for C6b. A descriptive study gets **yes** on C6b (exempt).

### C1 Design and sampling (20)
Anchors: 0 = design, sites, dates or replication cannot be recovered. Partial = mostly described, but replication, timing or unit of analysis is missing. Full = design, sites or units, dates, replication and treatments are all stated.
- C1a Study design stated (experiment, survey, monitoring, modelling and so on), with treatments or comparisons named.
- C1b Sites, plots or experimental units identified (location or description). Partial if some sites are described and others are not, or only a region is named.
- C1c Dates or period of data collection stated. Yes if the year and month or season are given; partial if only the year is given; no if no time is given.
- C1d Replication stated (number of replicates or samples per group or site).
- **C1e Unit of analysis clear** (what counts as one independent observation). Decision rule:
  - **yes**: the paper makes clear which units are independent and how many there are, and the analysis treats those units as the replicates. Example: "Four replicate tanks per treatment were used, and tank means were analysed."
  - **partial**: the units are identifiable, but it is unclear whether repeated measures, subsamples or nested samples were treated as independent, or the paper uses subsamples as replicates without saying so. Example: "Five quadrats were sampled within each plot" and the analysis is not clear about the unit.
  - **no**: the design is pseudoreplicated and the analysis treats non-independent observations as independent replicates. Pseudoreplication means the treatment is applied to one unit (one tank, plot, pond, aquarium or site per treatment) while individuals, quadrats or repeated samples within it are counted as replicates. Example: each treatment group was kept in a separate tank, and individuals were analysed as replicates.
  - If the paper acknowledges the pseudoreplication or treats the shared unit correctly, score partial rather than no.

### C2 Procedures and measurements (20)
Anchors: 0 = key steps missing. Partial = main steps given, but some depend on unexplained references or omit settings. Full = procedures, materials, equipment and settings are specific enough to repeat.
- C2a Materials, organisms, samples or input data sources identified. Yes if each main material or data source is named with its source or provider; partial if named without source, or some missing; no if not identified.
- C2b Equipment, instruments or software used for measurement named, with key settings. Yes if named and key settings given; partial if named but key settings missing for some measurements; no if not named.
- C2c Key procedural steps described in order, with quantities, durations or conditions.
- C2d Procedures cited to other sources are summarised enough in the paper or supplements to follow (apply the one-link rule). Yes if every cited procedure is summarised or fully specified in a reachable source; partial if some cited procedures have no summary; no if key procedures are only cited with no summary anywhere reachable.
Irreplaceable data: judge the description, not whether the data could be collected again.

### C3 Analysis specification (20)
Anchors: 0 = analysis not described. Partial = tests named, but software, transformations or model terms missing, or Results use tests the Methods never mention. Full = tests, software and packages, transformations and model structure all given.
- C3a Statistical tests, models or analytical methods named.
- C3b Software and packages (with versions where given) named. Missing versions alone do not lower this below yes.
- C3c Transformations, standardisations or filtering of data stated.
- C3d Model structure stated (response, predictors, random effects, distance measure, or equivalent).
- **C3e Every analysis used in the Results is described in the Methods.** Count the distinct analyses reported in the Results (each named test, model, ordination, correlation or index comparison). Then:
  - **yes**: every one is named in the Methods or supplements.
  - **partial**: at least one, but fewer than half, of the reported analyses is not described in the Methods or supplements. Example: the Methods describe ANOVA and PERMANOVA, but the Results also report a Mantel test that is never described.
  - **no**: half or more of the reported analyses are not described in the Methods or supplements, or the Methods describe no analysis at all.
  - An analysis described in a supplement counts as described.
  - na only if the Results report no analyses.

### C4 Results traceable to Methods (15)
Anchors: 0 = Results cannot be tied to any described method. Partial = some results lack sample sizes or come from undescribed analyses. Full = every reported result follows a described method, with n and statistics.
- C4a Each reported result can be tied to a method described in the paper or supplements.
- C4b Sample sizes are given with the results (in text, tables or figures, including supplements). Yes if n is given for all or nearly all reported results; partial if n is given for some results but missing for others; no if n is not given for the results.
- C4c Statistics are reported for the claims made (test statistics, p-values, intervals, fit measures or equivalent). For descriptive studies, the descriptive statistics shown are defined (for example mean ± SD or SE stated).

### C5 Method-link depth (10)
Anchors: 0 = a cited method points to another source that must also be read, or the link is broken. Partial = one link deep, but the source is paywalled or unchecked, or the paper gives no summary. Full = methods are in the paper, or cited once with a usable summary, and the source is self-contained.
- C5a Methods are self-contained in the paper or supplements, or each cited method is summarised in the paper.
- **C5b No cited method needs a second hop.** Decision rule:
  - **yes**: the paper cites no outside method, or every cited method source you opened is self-contained, or the paper summarises the cited method well enough that the source is not needed.
  - **partial**: a cited method source was not opened (not in the pack or not reachable), and the paper gives no usable summary.
  - **no**: a cited method source you opened sends the reader on to a further source for the method, or the link is broken.
- **C5c Cited method sources are accessible and checked, or the in-paper summary makes checking unnecessary.** Decision rule:
  - **yes**: the methods are fully in the paper or supplements, or every cited method that matters is summarised in the paper, or you opened the cited source and it gives the method.
  - **partial**: a cited method that matters is not summarised, and you did not or could not open the source. Also partial if the source is paywalled.
  - **no**: a cited method link is broken, or the cited source does not contain the method.
  - Do not answer "no" only because you did not open a source. Not opening a source gives at most partial.
  - A repository link is not a method link.

### C6 Sample size and statistical support (15)
Anchors: 0 = significance claimed from very few independent observations, with no caveat. Partial = small n, but acknowledged or results kept descriptive. Full = n is adequate for the claims and uncertainty is reported. Descriptive studies that make no significance claims are not marked down here for low n.
- C6a Number of independent observations behind the key claims is stated. Count independent units (see C1e), not subsamples.
- **C6b n is adequate for the significance claims made, or the study is descriptive only (exempt).** Decision rule:
  - **yes**: the study is descriptive (exempt), or each key significance claim rests on at least 5 independent units per group being compared, or at least 10 independent units for a correlation or regression, and there is no pseudoreplication.
  - **partial**: a key claim rests on 3 or 4 independent units per group (or 5 to 9 for a correlation or regression), or the design is pseudoreplicated but the authors acknowledge it or interpret results cautiously.
  - **no**: a key significance claim rests on fewer than 3 independent units per group, or on pseudoreplication, with no acknowledgement.
  - Do not mark na.
- C6c Uncertainty is reported (SD, SE, CI, range or equivalent), or limits of small n are acknowledged. Yes if reported for the key results; partial if reported for some key results only; no if not reported.

### Core score
Core score = C1 + C2 + C3 + C4 + C5 + C6 (out of 100).

## 8. Openness score (separate, out of 13)

**Data (choose one):**
- 6: data in a public repository (including a repository link not yet checked)
- 5: supplements plus a database
- 4: data in supplements
- 3: raw sequences only, or partial data
- 0: no data available

**Code (choose one):**
- 4: analysis code published (including a repository link not yet checked)
- 2: scripts partly shared
- 0: no code

**Open access (choose one):**
- 3: open access
- 0: paywalled

Evidence: quote the availability statement, or give the repository or licence URL. Openness = data + code + open access.

## 9. Study-type "must report" modules

After scoring the core criteria, answer the module for the primary type and for each secondary type. Module answers are **recorded, not scored**: they do not change the core or openness scores. Each item is yes / partial / no / na, with evidence. Apply the partial rule in section 7: partial means stated for some but not all relevant items, or stated too vaguely to follow.

These modules are short lists drawn from existing reporting standards where they apply. They are not the full standards.

**Lab toxicology** (drawn from OECD test guidelines and ARRIVE 2.0, for animal studies)
- LT1 Test guideline or standard method named, with any deviations stated.
- LT2 Test substance identified (name, source, purity) and concentrations or doses given.
- LT3 Exposure conditions given (duration, medium, temperature, renewal).
- LT4 Test organisms described (species, source, life stage or size).
- LT5 Controls included (negative, solvent or positive) and validity criteria or control performance reported.
- LT6 Measured (not only nominal) exposure concentrations reported, or their absence explained.

**Field survey**
- FS1 Sampling locations given (coordinates or a map with enough detail).
- FS2 Sampling gear or method described (type, size, mesh, area or effort).
- FS3 Sampling effort and timing given (number of samples, duration, season).
- FS4 Sample preservation and laboratory processing described.
- FS5 Identification method and taxonomic sources stated, where organisms are identified.

**eDNA** (drawn from the minimum reporting considerations in Goldberg et al. 2016)
- ED1 Contamination controls described for field and laboratory (blanks, decontamination).
- ED2 Sample collection, volume, filtration and preservation described.
- ED3 DNA extraction method described.
- ED4 Primers, assay validation and PCR conditions given.
- ED5 Inhibition testing or controls reported.
- ED6 Sequencing or detection platform, and bioinformatic pipeline with thresholds, described.
- ED7 Criteria for a positive detection stated.

**Remote sensing**
- RS1 Sensor or imagery source, dates and spatial resolution stated.
- RS2 Image preprocessing described (cloud masking, correction, compositing).
- RS3 Indices or features defined by formula, or the formula available one link deep with a summary.
- RS4 Classification or modelling method and its parameters given.
- RS5 Validation method and accuracy reported.

**Modelling** (drawn from the ODD protocol: Overview, Design concepts, Details)
- MD1 Purpose of the model stated.
- MD2 Entities, state variables and scales stated, with input data sources and resolution.
- MD3 Process overview and scheduling described.
- MD4 Model parameters and their values or sources given.
- MD5 Scenarios or experiments defined.
- MD6 Calibration or validation method and performance reported.
- MD7 Software or code used to run the model named.

**Long-term monitoring**
- LM1 Period covered and sampling frequency stated.
- LM2 Whether methods changed over the period, and how changes were handled.
- LM3 Who collected the data and with what protocol.
- LM4 Missing periods or gaps in the record described.
- LM5 How data from different years, surveys or sources were combined.

**Other / lab experiment (non-toxicology, animal studies)** (drawn from ARRIVE 2.0 Essential 10)
- OT1 Experimental animals or organisms described (species, strain, sex, age or stage where relevant).
- OT2 Experimental procedures described in enough detail to repeat.
- OT3 Sample size and how it was chosen.
- OT4 Inclusion and exclusion criteria, and any exclusions reported.
- OT5 Randomisation and blinding described, where applicable.
- OT6 Outcome measures defined.
- OT7 Statistical methods described.

For module items, a cited standard (for example an OECD guideline) counts as described if it is named, because standards are public and self-contained.

## 10. Mock replication step

Imagine you must repeat the study and reproduce its Results. Check each item in this fixed list and record a gap for every item that a replicator would have to guess, because it is not stated in the paper, the supplements, or a cited method one link deep. Only list items that apply to the study.

Fixed list of parameter types:
1. Study sites or units: locations, number.
2. Dates, period or duration.
3. Treatments or comparisons and their levels.
4. Replication: number of independent replicates per group or site.
5. Unit of analysis and independence.
6. Sampling method and effort (gear, volume, area, time).
7. Sample handling, preservation or storage.
8. Materials, organisms or input data sources.
9. Equipment or instruments and key settings.
10. Laboratory or processing steps and conditions.
11. Primers, assays or analytical chemistry details (where relevant).
12. Data processing: filtering, transformation, standardisation.
13. Statistical tests or models used for each reported result.
14. Model structure and settings (terms, random effects, distance measure).
15. Software and packages.
16. Post hoc tests or corrections for multiple comparisons.
17. Sample sizes reported with results.
18. Uncertainty measures.
19. Model parameters or thresholds (modelling, remote sensing, indices).
20. Validation or calibration method (modelling, remote sensing, assays).

Do not add gaps outside this list; if something else is missing, mention it in notes. Each gap in the list counts once per paper, even if several details of that type are missing.

For each gap record:
- the list number and parameter type;
- where it should have been stated;
- which core criterion it affects (C1 to C6);
- a short note.

**gap_count** is the number of gaps listed. The gap count is recorded, not scored. Do not list data that cannot be recollected as a gap if the procedure is described. Do not list a detail as a gap if the source that may hold it could not be opened; mention it in notes instead.

## 11. Confidence

Rate your confidence in your scoring of each paper: **high**, **medium** or **low**, with a one-line reason (for example "supplement S3 could not be opened").

## 12. Output

Write one JSON file that validates against output_schema_v2.json, containing all 24 paper ids from papers.csv. Use the check ids exactly as given in this brief (C1a, C1b, ... C6c, LT1, FS1, ED1 and so on). Include the sources_opened list for each paper. Do not add fields. Do not discuss your scores with other raters.
