# Changelog
## Unreleased

- Added a browser demo on pinned real EIA-860 data, showing Census-region coverage without inferring headroom.
- Replaced the schematic region tiles with Census Bureau 2024 cartographic boundaries, public domain, with Alaska and Hawaii inset.
- Recorded the Texas and South nameplate comparisons, the 1.3 MW rounding gap, and the workbook row count.
- Added CSV export, regional source checksums and a reproducible refresh script.
- Publish the static demo with GitHub Pages on the default branch.
- Let the Pages workflow enable the site when it is not already turned on.

## 0.1.0 — 2026-11-23

First fixture release.

- Score coarse regions for installed nameplate MW and queued requested MW.
- Keep headroom unobserved.
- Distinguish available, stale, missing, unknown, incompatible, and a reported zero.
- Reject mislabeled units and unsupported region joins.
- Ship a synthetic three-region demo, a JSON report, a text summary, and an accessible map.
