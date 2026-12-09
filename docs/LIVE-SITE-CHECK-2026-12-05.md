# Live-site check, 5 December 2026

Target: https://mamunur-ynu.github.io/road-crash-severity-explainer/ (GitHub Pages, `main` at `8649c69`, v3). Method: the built-in browser pane of the Claude desktop app (Chromium-based) on the author's computer, real mouse hover and key presses where noted, otherwise scripted clicks. Read-only: nothing on the site or repository was changed.

## Does the live site equal `main`?
The SHA-256 of 38 tracked files was computed from `git` and compared with the bytes served by the live site (cache bypass). 37 files matched exactly. `.gitignore` is not served by GitHub Pages (expected). No file differed.

## Functional results (13 items)
| # | Item | Result | Note |
|---|---|---|---|
| 1 | Light and dark theme | PASS | Toggled both ways; label and background change |
| 2 | Three adjusted models | PASS | 4, 8 and 17 forest-plot points; AIC and McFadden R² shown for each match the research files |
| 3 | Forest-plot tooltip | PASS | Real mouse hover showed odds ratio, interval and p-value |
| 4 | PNG export | PASS | Blob intercepted: valid PNG signature, 150,358 bytes |
| 5 | SVG export | PASS | Blob intercepted: well-formed `<svg>`, 7,101 characters |
| 6 | Full screen | PASS with caveat | The embedded browser did not enter native fullscreen; the page's built-in fallback overlay (fixed, 1024 x 768) opened, the button toggled and Escape closed it. Native fullscreen was not confirmed |
| 7 | Methods and sources dialog | PASS | Opened with Enter, focus inside, Escape closed it, focus returned to the opener |
| 8 | Table sorting | PASS | All six columns sort in both directions within each group. Observation: the "95% interval" column sorts by the upper limit |
| 9 | CSV download | PASS | Both buttons; file `road-crash-severity-gb-2023-summary.csv`, header plus 13 rows |
| 10 | Mobile navigation | PASS | At 320 px the navigation strip scrolls sideways and a link jumps to its section |
| 11 | Layout at 320, 360, 375 and 768 px | PASS | No page-level horizontal overflow. The pane cannot emulate below 488 px, so these widths were tested in a real-width iframe, not on a phone |
| 12 | Print | Not run on the live site | The print dialog could not be opened; the print stylesheet was checked on an identical local copy (12 A4 pages, navigation hidden) |
| 13 | Keyboard navigation | PASS | Tab order logical, 3 px solid focus ring on every stop |

No failed test. Items not tested at all: real phone, Safari, Firefox, screen reader, Lighthouse, axe.
