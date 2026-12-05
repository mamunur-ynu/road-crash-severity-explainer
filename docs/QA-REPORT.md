# QA report

## Final-submission polish (branch `final-submission-polish`, 2026-12-05)
All results below come from commands that were run on this branch (headless Chrome on Linux through Playwright; no Lighthouse, axe, screen reader, phone, Safari or Firefox).

| Check | Result |
|---|---|
| `npm test` | 12 / 12 |
| `python3 tools/check_numbers.py` | 23 PASS, 1 SKIP (baseline tag not in this repository) |
| `python3 tests/e2e.py` | 36 / 36 |
| `python3 tests/e2e_v3.py` | 35 / 35 |
| `python3 tests/e2e_v4.py` | 109 / 109: sidebar (desktop collapse, remembered state, mobile drawer at 320, 390, 768 and 1099 px: open, overlay, focus in and trapped, Escape, overlay click, close button, link click, scroll lock, inert), joint heatmap (42 cells, labels, tooltip, arrow keys, PNG and SVG export, dark theme), and no horizontal overflow at 320, 360, 390, 414, 768, 834, 900, 1024, 1099, 1100, 1280, 1536 and 1920 px in light and dark |
| `python3 tools/audit_a11y.py` | Own audit: contrast 0 failures in light and dark (own calculation, not axe); one h1, no heading skips, no duplicate ids, no unnamed controls, all 10 SVG charts named; 79 tab stops, every one with a visible focus indicator; skip link works; reduced motion: no running animations. Targets under 24 px: two inline footer links only (inline-link exception); sort buttons are 32 px high |
| Live site | See `docs/LIVE-SITE-CHECK-2026-12-05.md` (run on v3 `8649c69`, not on this branch) |

Defects found and fixed during this round: (1) heatmap labels on mid-tone cells had 4.06-4.41:1 contrast, now 4.7:1 or better; (2) the heatmap crashed the page on load because two bundled modules declared the same names, caught by the browser tests; (3) `tests/e2e.py` pointed at a private path outside the repository (`/home/claude/redesign`), so its file:// check had not been testing this repository: it now uses repository-relative paths; (4) earlier audit script reports of a skipped skip-link and a failing dialog check were artefacts of the audit script (focus start point, and a one-button modal cycling to the browser UI): the script was corrected.

Still not verified: native browser fullscreen (the fallback overlay is tested), print through a real print dialog (the print stylesheet was checked through PDF emulation), external links by a live fetch, real devices and assistive technology.

---

# Earlier report: V3 QA (2026-12-05, historical)
Tools available: Playwright with system Chrome. Not available: Lighthouse, axe, a real screen reader. Those are NOT claimed.

## Interaction (real mouse and keyboard)
Light and dark theme; three model selections (4/8/17 terms); tooltips; keyboard Arrow/Home/End/Esc on the forest plot; fullscreen enter and Esc/button exit; PNG and SVG export (files open and render, title and source line present); Methods drawer (focus enters, stays inside, returns to opener); 13-row sortable table; mobile navigation. e2e 36/36, e2e_v3 35/35, unit 12/12.

## Own audits (not Lighthouse, not axe)
- Contrast: every text node, both themes, WCAG AA thresholds: 0 failures.
- Structure: lang set, one h1, no heading skips, landmarks, no unnamed buttons or unlabelled fields, no duplicate ids, no broken aria references, all 9 SVG charts named.
- Keyboard-only: 71 tab stops, all with a visible focus indicator; skip link works; dialog traps focus and returns it.
- Target size: the only elements under 24 px are two inline text links in the footer (18 px high, the WCAG 2.5.8 inline-link exception); the brand link is now 44 px high; some secondary controls are 32 px high.
- Reduced motion: no running animations; all content visible.
- Links/assets: no broken anchors, 9 requests, no 4xx, no console messages. External links were not checked by a live fetch (the fetch tool failed on the licence page); see README.
- Print: nav, tools and the drawer button are hidden, table opened, dark theme prints on white (14 A4 pages, checked as thumbnails).
- Performance (Chrome performance observers, NOT Lighthouse): desktop FCP 80 ms, LCP 668 ms, CLS 0, no long tasks; mobile profile (4x CPU slowdown, 1.6 Mbit/s, 150 ms latency) FCP 888 ms, LCP 888 ms, CLS 0, longest task 331 ms.

## Fixes made in QA
Esc exits fullscreen consistently; forest axis labels no longer overlap; stacked-mode labels get a halo; brand link target size; print stylesheet forces light tokens in dark mode and hides the Methods button.

## Not done
Lighthouse score; axe; screen-reader session (NVDA, VoiceOver); real devices; Source Serif 4 not bundled.
