# GridAtlas

[![Open the live demo](https://img.shields.io/badge/Open%20live%20demo-006c52)](https://gridatlas.harrymalhi.chatgpt.site/)
GridAtlas shows where coarse public planning figures for regional grid capacity are available, missing, stale, or on an incompatible basis. It keeps two products separate:

- operating generator **nameplate MW**
- distinct active interconnection requests' **requested MW**

Electrical headroom is **unobserved**. The program does not subtract the queue from installed capacity, and it does not draw facilities, lines, or flows.

The demo uses real annual U.S. Energy Information Administration (EIA)
nameplate data aggregated to the four U.S. Census regions. Regional queue values
are marked missing where the coverage cannot be joined defensibly. Headroom is
always unobserved. The tiles are schematic, not a map of infrastructure.

[![CI](https://github.com/Harry0052/gridatlas/actions/workflows/ci.yml/badge.svg)](https://github.com/Harry0052/gridatlas/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

## Run locally

You need Go 1.22+ and Node.js 22+. From a fresh clone:

```bash
npm ci && bash scripts/build-demo.sh
```

Open `dist/site/index.html` in your browser. It works offline. Choose a metric
and use a region tile or a table row to inspect its source date and trace.
Download CSV for spreadsheets, JSON for automation, or the text summary.

The build pins December 3, 2026 as its as-of date. Compare a later as-of date
without replacing the source:

```bash
bash scripts/build-demo.sh 2028-01-01
```

Older data stays visible with a **stale** label and its original release date.
There is no network access during scoring and no key to configure.

## Checks

```bash
bash scripts/ci.sh
bash scripts/build-demo.sh && python3 scripts/check_demo.py dist/site
```

The first command includes the Go race tests and Node tests and retains the
original authored edge cases as regressions. The second validates the public
release aggregates and verifies that no missing cell is exported as zero.

## What a cell means

| Status | Meaning |
| --- | --- |
| available | The source joined on a supported crosswalk, the unit is MW, and the release is inside its threshold. A value of 0 is a reported zero. |
| stale | The same value and release date, with the as-of date past that dataset's threshold. |
| missing | No manifest row, or no included rows. Not a zero. |
| unknown | The region has no defensible crosswalk entry. Stored as status `missing` with reason `no_defensible_mapping`. |
| incompatible | The unit is not MW, the basis does not match the product, or the crosswalk marks the join unsupported. |
| unobserved | Headroom. Always. |

Definitions, thresholds, and the versioned columns are in [docs/schema.md](docs/schema.md). The acceptance arithmetic is in [testdata/oracle/sample.txt](testdata/oracle/sample.txt).

## Sources and architecture

See [source attribution, rights, checksums, crosswalk, and architecture](docs/data-sources.md),
[the report and input schema](docs/schema.md), and [dependency choices](docs/foundation.md).

The live demo is hosted on ChatGPT Sites from the verified CI artifact. For
automatic GitHub Pages publishing, set Settings → Pages → GitHub Actions and
create the repository variable `ENABLE_GITHUB_PAGES` with value `true`.

The current release is a pinned offline snapshot. Adding a newer release or a
queue source requires a vetted compatible geographic crosswalk, not a guessed join.

## License and contributing

MIT. See [LICENSE](LICENSE), [CONTRIBUTING.md](CONTRIBUTING.md), and [SECURITY.md](SECURITY.md).
