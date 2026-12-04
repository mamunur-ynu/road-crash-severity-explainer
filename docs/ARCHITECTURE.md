# Architecture (Phase 1 inspection of the original page)
Original: one 16.5 KB `index.html` (inline CSS + JS, system fonts, inline SVG bars). Data object `D` (surface, road, joint, total), functions `wilson`, `erfc`, `cmp`, `bars`; comparator and table built in the same script.

Redesign keeps the same static architecture, split into files:
- `assets/css/` tokens, base, layout, components, animation, print
- `assets/js/data.js` (unchanged data), `stats.js` (Wilson, z-test, interpretation), `model.js` (groups, CSV), `charts.js` (dot-and-whisker SVG), `compare.js` (A vs B, shareable URL), `app.js` (init, motion)
- `assets/fonts/` Source Sans 3 (OFL), self-hosted. Source Serif 4 was not available offline: headings use a serif fallback stack (Iowan Old Style, Palatino, Georgia) unless the viewer has it installed.
- `tests/stats.test.js` (node --test), `tests/e2e.py` (Playwright), `docs/e2e-results.json`

Preview: `python3 -m http.server 8765` then open http://localhost:8765/ (ES modules need http, not file://).
Deploy (only after your approval): copy this folder's contents into the repo root and push; Pages serves it as is. Relative paths only.
