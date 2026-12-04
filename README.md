# Road Crash Severity Explainer, Great Britain 2023

**Status:** retrospective 2023 student research prototype (Group 10, Big Data Analytics and Application, Yunnan University). It is not an official statistic and not a real-time or operational road-safety tool.

Interactive explainer of how the serious share of police-reported injury crashes differs by road surface and road type (UK DfT STATS19, 2023, 104,258 crashes; 23,438 serious; 1,522 fatal), with Wilson 95% intervals, two-proportion tests and an adjusted logistic-regression extension (98,070 complete cases, McFadden R² = 0.009). Associations only, not causes.

## Branches
- `baseline-2026-12-04` (tag): the live site as published. Untouched.
- `redesign-v3` (this branch): v3 redesign. **Not deployed, not merged.** Deploying needs the owner's explicit approval.
- Release path: a normal pull request from a release branch into `main`. No force-push, no history rewrite.

## Run locally
```
python3 -m http.server 8765      # then open http://localhost:8765/index.html
```
The page also works from `file://` (a generated classic bundle is used).

## Checks
| Command | What it checks |
|---|---|
| `python3 tools/check_numbers.py` | Independent recomputation of every headline number, 13 summary rows, Wilson intervals, both comparisons, the Spark odds ratios, n = 98,070, R² 0.009; and that data.js, stats.js, model.js and compare.js are unchanged since the baseline tag |
| `npm test` | Unit tests for the statistics and the adjusted data (12 tests; Node 18 or later) |
| `python3 tests/e2e.py` | Browser test of the original features, 36 checks (needs the local server) |
| `python3 tests/e2e_v3.py` | Browser test of the v3 features, 35 checks (needs the local server) |

Rebuild the bundle with `python3 tools/build.py`; regenerate the adjusted data with `python3 tools/gen_adj.py`.

## Sources and licence
- UK Department for Transport, Road safety statistics: https://www.gov.uk/government/collections/road-accidents-and-safety-statistics (page opened and checked; it links the open data and guidance). Data retrieved 27 November 2026.
- Open Government Licence v3.0: https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/ (the address appears in The National Archives' own licence statements; a direct fetch of the page failed in our checks).
- Apache Spark MLlib, Generalized linear regression: https://spark.apache.org/docs/3.5.1/ml-classification-regression.html (opened and checked). The analysis ran on Spark 3.5.3.
- Fonts: Source Sans 3 (self-hosted). The serif face Source Serif 4 is not bundled; a system serif is used.

## Known limitations
See docs/V3-CHANGES.md and docs/QA-REPORT.md. In short: no exposure data, one year only, wet vs dry changes from not clear (OR 1.030) to OR 0.957 after adjustment and is above the Bonferroni threshold (p = 0.014 vs 0.0125), small groups are flagged, no real screen-reader test and no Lighthouse run were possible.

Total automated checks: 83 (12 unit + 36 original browser + 35 v3 browser) plus 24 independent number checks.
