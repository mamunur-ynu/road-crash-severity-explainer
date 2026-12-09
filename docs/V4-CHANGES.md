# Final-submission polish (branch `final-submission-polish`)

Starting point: `main` at `8649c69` (v3, merged by pull request #1). Nothing in `assets/js/data.js`, `stats.js`, `model.js`, `compare.js`, `adj.js` or `data/` was changed: no statistic or published number was altered.

## Added
- **Sidebar navigation.** Fixed left sidebar on screens 1100 px and wider with grouped links (Research, Evidence, Tools, Reference), icons, an active-section indicator, a collapse control (state remembered in `localStorage`, safe if storage is blocked) and the Methods and Theme buttons. Below 1100 px: a top bar with a menu button and a slide-out drawer with overlay, close button, Escape to close, closing after choosing a link, background scroll lock, focus moved into the drawer and trapped there, focus returned to the menu button, and the page content made `inert` while it is open. The closed drawer is `inert` so it cannot be reached by keyboard.
- **Joint view (extension).** A heatmap of the serious share for every road-surface x road-type combination (7 x 6 cells), each with its crash count; a dagger and dashed border mark cells with fewer than 500 crashes, which are drawn in a neutral colour so that small counts are not read as a pattern; unknown and missing categories are kept but separated and not interpreted. Tooltip, arrow-key navigation, PNG/SVG export and full screen work like the other charts. A table below lists every non-empty cell with its 95% Wilson interval and sample flag. The figures come from the same aggregated counts (`D.joint`) as the wet-vs-dry charts.
- `tests/e2e_v4.py` (109 checks), `tools/audit_a11y.py`, `docs/LIVE-SITE-CHECK-2026-12-05.md`.

## Changed
- The old horizontal top navigation was replaced by the sidebar (no duplicate navigation).
- Documentation: README, ARCHITECTURE and V3-CHANGES no longer say that v3 is unmerged or undeployed.
- Tests: `tests/e2e.py` expects 10 charts (the heatmap is the tenth) and no longer depends on a private path (`/home/claude/redesign`): it now uses paths relative to the repository.
- Heatmap label colours were chosen to keep text at 4.5:1 contrast or better; a first version produced 4.06-4.41:1 on mid-tone cells and was fixed before release.

## Not changed / limits
- Still a single page: there is no Workbench, Evidence Chat, Graph Explorer, Threshold Lab, Model Facts or Team page in this project, and none was invented.
- The footer credit string is unchanged. No student IDs or personal records are in this repository.
- Not tested: a real phone, Safari, Firefox, a screen reader, Lighthouse, axe.
