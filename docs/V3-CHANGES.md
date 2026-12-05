# v3 (released: merged by pull request #1, merge commit `8649c69`)

> Status note (5 Dec 2026): this file was written while v3 was still a branch. v3 has since been merged and is live. The text below is kept as the record of what v3 changed; statements about the branch and the baseline tag describe the author's private working copy, not this public repository.

Baseline: git tag `baseline-2026-12-04` (the site as live on 4 Dec 2026). When this was written nothing had been pushed to GitHub; v3 was later published through pull request #1.

## Preserved (unchanged data and statistics)
Hero, overview, KPI cards, key findings, road-surface and road-type dot-and-whisker charts (95% Wilson, overall line, small-sample flag at n < 500), five wet-vs-dry small multiples, interactive comparison lab (surface/road type, Group A/B, swap, reset, difference, 95% CI, p-value, plain-language verdict, share URL, copy result), limitations, methodology, 13-row data table (unknowns kept), copy table, CSV, print, reading progress, keyboard navigation, reduced motion, file:// support.

## Added in v3
- Light/dark theme (follows the system, remembers the choice).
- Adjusted analysis: native interactive forest plot (log scale) generated from the Spark CSV (`data/`, `tools/gen_adj.py`); switch between the three models; tooltips; keyboard navigation; "how to read" panel. Replaces the static PNG; values unchanged (checked by `tests/adj.test.js`).
- Chart tools on every chart: full screen, PNG export, SVG export.
- Methods and sources drawer (native dialog, Escape to close).
- Sortable data table (columns, with `aria-sort`).
- Prototype notice in the hero; references list in the footer.

## Not done / known limits
- Source Serif 4 is not bundled (serif fallback used); Source Sans 3 is local.
- No maps or multi-year charts (no verified geographic or multi-year data).
- Lighthouse and screen-reader testing were not run; print was previewed only.
- Reference list is limited to sources that were opened (DfT page, OGL, Spark MLlib with a verified link (the 3.5.1 docs page was opened and contains the Generalized linear regression section; the 3.5.3 page could not be fetched)).

## Tests
`npm test` (stats and adjusted data, 12 tests), `python3 tools/check_numbers.py` (24 number checks in the full working copy; 23 PASS and 1 SKIP in this public repository, because the baseline tag is not included), `python3 tests/e2e.py` (original 36 browser checks), `python3 tests/e2e_v3.py` (theme, forest, tools, drawer, sort, overflow at 320/375/768/1024/1440/1920 px in light and dark). Screenshots were generated into `docs/screens/`, which is git-ignored and not part of the repository.
