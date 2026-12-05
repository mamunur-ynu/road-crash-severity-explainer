# Road Crash Severity Explainer, Great Britain 2023

**Status:** retrospective 2023 student research prototype (Group 10, Big Data Analytics and Application, Yunnan University). It is not an official statistic and not a real-time or operational road-safety tool.

Interactive explainer of how the serious share of police-reported injury crashes differs by road surface and road type (UK DfT STATS19, 2023, 104,258 crashes; 23,438 serious; 1,522 fatal), with Wilson 95% intervals, two-proportion tests and an adjusted logistic-regression extension (98,070 complete cases, McFadden R² = 0.009). Associations only, not causes.

## Release history
- **v3 (Explainer v3 redesign)** was merged into `main` by pull request #1 (merge commit `8649c69`) and is the version served by GitHub Pages. Live-site checks run against it are in `docs/LIVE-SITE-CHECK-2026-12-05.md`.
- **Final-submission polish** (branch `final-submission-polish`, pull request into `main`): left sidebar navigation, joint surface x road-type heatmap, documentation corrections, new tests. See `docs/V4-CHANGES.md`. It is a proposal until the owner reviews, merges and publishes it.
- The `baseline-2026-12-04` tag and the `redesign-v3` branch named in earlier versions of this file are **not present in this public repository**. Checks that compare against that tag are skipped here (see below).
- Release path: a normal pull request into `main`. No force-push, no history rewrite.

## Run locally
```
python3 -m http.server 8765      # then open http://localhost:8765/index.html
```
The page also works from `file://` (a generated classic bundle is used).

## Checks
| Command | What it checks | Result when last run (5 Dec 2026, on the `final-submission-polish` branch) |
|---|---|---|
| `python3 tools/check_numbers.py` | Independent recomputation of every headline number, 13 summary rows, Wilson intervals, both comparisons, the Spark odds ratios, n = 98,070, R² 0.009. The comparison with the original baseline files needs the baseline tag, which is not in this repository, so it is reported as SKIP | 23 PASS, 1 SKIP |
| `npm test` | Unit tests for the statistics and the adjusted data (Node 18 or later) | 12 / 12 |
| `python3 tests/e2e.py` | Browser test of the original features (needs the local server) | 36 / 36 |
| `python3 tests/e2e_v3.py` | Browser test of the v3 features (needs the local server) | 35 / 35 |
| `python3 tests/e2e_v4.py` | Sidebar (desktop collapse, mobile drawer), joint heatmap, 13 widths x 2 themes (needs the local server) | 109 / 109 |
| `python3 tools/audit_a11y.py` | Own accessibility audit: text contrast, structure, target size, keyboard traversal, reduced motion. Not Lighthouse, not axe, not a screen reader | see `docs/a11y-audit-results.json` |

Rebuild the bundle with `python3 tools/build.py` (the page loads `assets/app.bundle.js`, so edit the modules and rebuild); regenerate the adjusted data with `python3 tools/gen_adj.py`.

## Sources and licence
- UK Department for Transport, Road safety statistics: https://www.gov.uk/government/collections/road-accidents-and-safety-statistics (page opened and checked; it links the open data and guidance). Data retrieved 27 November 2026.
- Open Government Licence v3.0: https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/ (the address appears in The National Archives' own licence statements; a direct fetch of the page failed in our checks).
- Apache Spark MLlib, Generalized linear regression: https://spark.apache.org/docs/3.5.1/ml-classification-regression.html (opened and checked). The analysis ran on Spark 3.5.3.
- Fonts: Source Sans 3 (self-hosted). The serif face Source Serif 4 is not bundled; a system serif is used.

## Known limitations
See docs/V3-CHANGES.md and docs/QA-REPORT.md. In short: no exposure data, one year only, wet vs dry changes from not clear (OR 1.030) to OR 0.957 after adjustment and is above the Bonferroni threshold (p = 0.014 vs 0.0125), small groups are flagged, no real screen-reader test and no Lighthouse run were possible.

Total automated browser and unit checks on this branch: 192 (12 unit + 36 + 35 + 109), plus 23 independent number checks (1 skipped). All ran in headless Chrome on Linux through Playwright; no real phone, Safari, Firefox or screen reader was used.
