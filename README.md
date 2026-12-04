# GridAtlas

**Live demo:** [https://harry0052.github.io/gridatlas/](https://harry0052.github.io/gridatlas/)

The same report is also at [https://gridatlas.harrymalhi.chatgpt.site/](https://gridatlas.harrymalhi.chatgpt.site/).

[![CI](https://github.com/Harry0052/gridatlas/actions/workflows/ci.yml/badge.svg)](https://github.com/Harry0052/gridatlas/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

GridAtlas is a **Go** program. It shows where coarse public figures for U.S. regional grid capacity are available, missing, stale, or on an incompatible basis. A small TypeScript program, compiled into the page at build time, draws the map. The page has no runtime dependencies.

**Texas alone has 195,966.4 MW of operating nameplate capacity, more than the nine-state Northeast (153,667 MW).** The Census South, which includes Texas, holds 629,767 MW — 36,459 MW more than the West and Midwest combined (593,308 MW). Those integers are half-up rounded sums of the 51 state and DC totals in EIA's annual existing-nameplate workbook for 2025, released 7 October 2026. The workbook's own U.S. total is 1,376,740.700 MW; rounding the four regions adds 1.3 MW. Queue totals for these four regions are missing, not zero. Headroom is unobserved.

![GridAtlas demo: Census regions with the Texas nameplate finding and installed-capacity bars](docs/demo.png)

The two capacity products stay in separate columns:

- operating generator **nameplate MW**
- distinct active interconnection requests' **requested MW**

Electrical headroom is **unobserved**. The program does not subtract the queue from installed capacity, and it does not draw facilities, lines, or flows. Region shapes are U.S. Census Bureau 2024 cartographic boundaries (public domain), with Alaska and Hawaii inset. They are not electrical boundaries.

## Architecture

```mermaid
flowchart LR
  EIA["EIA-860 annual workbook"] --> Sum["51 state and DC totals"]
  Census["Census 2024 region boundaries"] --> Polygons["4 public-domain polygons"]
  Sum --> Engine["Go coverage engine"]
  Polygons --> Engine
  Engine --> Page["One static HTML report"]
  Page --> Pages["GitHub Pages /gridatlas/"]
```

## Run locally

You need Go 1.22+ and Node.js 22+. From a fresh clone:

```bash
npm ci && bash scripts/build-demo.sh
```

Open `dist/site/index.html`. It works offline, including from `https://harry0052.github.io/gridatlas/`. Choose a metric and use a region or a table row to inspect its source date and trace. Download CSV, JSON, or the text summary.

The build pins 3 December 2026 as its as-of date. Compare a later as-of date without replacing the source:

```bash
bash scripts/build-demo.sh 2028-01-01
```

Older data stays visible with a **stale** label and its original release date. Scoring does not use the network.

## Checks

```bash
bash scripts/ci.sh
bash scripts/build-demo.sh && python3 scripts/check_demo.py dist/site
```

The first command includes the Go race tests and Node tests and keeps the authored edge cases as regressions. The second checks the public EIA totals, the Census geometry checksum, and that no missing cell is exported as zero.

Rebuild the inputs only when you intend to review a new upstream file:

```bash
python3 scripts/build_boundaries.py
python3 scripts/fetch_data.py
```

A changed EIA or Census checksum stops the script instead of mixing vintages.

## What a cell means

| Status | Meaning |
| --- | --- |
| available | The source joined on a supported crosswalk, the unit is MW, and the release is inside its threshold. A value of 0 is a reported zero. |
| stale | The same value and release date, with the as-of date past that dataset's threshold. |
| missing | No manifest row, or no included rows. Not a zero. |
| unknown | The region has no defensible crosswalk entry. Stored as status `missing` with reason `no_defensible_mapping`. |
| incompatible | The unit is not MW, the basis does not match the product, or the crosswalk marks the join unsupported. |
| unobserved | Headroom. Always. |

Definitions, thresholds, and the versioned columns are in [docs/schema.md](docs/schema.md). The public arithmetic is in [docs/validation.md](docs/validation.md). The synthetic acceptance case is in [testdata/oracle/sample.txt](testdata/oracle/sample.txt).

## Sources

Provenance, rights, checksums, and row counts are in [docs/data-sources.md](docs/data-sources.md). The report schema is in [docs/schema.md](docs/schema.md). Dependency choices are in [docs/foundation.md](docs/foundation.md).

GitHub Pages publishes `dist/site` from the workflow in `.github/workflows/pages.yml` on `main`. The page is one HTML file, so it loads at `/gridatlas/` with no extra assets.

## License and contributing

MIT. See [LICENSE](LICENSE), [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
