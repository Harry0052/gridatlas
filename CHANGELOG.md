# Changelog
## Unreleased

- Added a browser demo on pinned real EIA-860 data, showing Census-region coverage without inferring headroom.
- Added CSV export, regional source checksums and a reproducible refresh script.
- Added an opt-in GitHub Pages deploy workflow.

## 0.1.0 — 2026-11-23

First fixture release.

- Score coarse regions for installed nameplate MW and queued requested MW.
- Keep headroom unobserved.
- Distinguish available, stale, missing, unknown, incompatible, and a reported zero.
- Reject mislabeled units and unsupported region joins.
- Ship a synthetic three-region demo, a JSON report, a text summary, and an accessible map.
