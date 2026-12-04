# V3 QA report (2026-12-05)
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
