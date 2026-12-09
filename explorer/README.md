# Road Crash Severity Explorer

Interactive explorer for 104,258 police-recorded injury crashes in Great Britain, 2023 (UK DfT STATS19, Open Government Licence v3.0).
Group 10, Yunnan University, Big Data Analytics & Application.

- `index.html`: the whole app (plain JavaScript, no build step, no external requests).
- `data/explorer_data.json`: compact crash table built from the STATS19 collision file (raw file SHA-256 is stored in the JSON `meta`).
- Open it through a web server (for example `python3 -m http.server`), not from `file://`.
- Shares are severity given that a crash was recorded, not risk per journey. Intervals are Wilson 95%.
