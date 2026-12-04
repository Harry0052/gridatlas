# Validation

Access date: 2026-12-04. Two different checks live here. The public demo is scored from a pinned EIA workbook and Census boundaries. The synthetic fixtures are a separate regression for the scorer. They are not a measurement of the grid.

## Public release, pinned

| Item | Value |
| --- | --- |
| Workbook | [EIA existing nameplate capacity, annual](https://www.eia.gov/electricity/data/state/existcapacity_annual.xlsx) |
| SHA-256 | `5d0958ccf4445e7b9f10f1511476080b43b9e26ac8b050af51d30eef6ea19172` |
| Release | 2026-10-07, reporting year 2025 |
| Scope | Total Electric Power Industry, All Sources |
| Sheet rows | 57,780 including the header; 57,779 data rows |
| Rows used | 51 state and DC totals, plus the published U.S. total for reconciliation only |
| Rows shipped | 4 regional snapshot rows |
| Boundaries | Census Bureau `cb_2024_us_region_20m`, SHA-256 `a154c3c2604cd7fab7347cd0abccc45c1e494fe91ddc373f32fab9a184310427` |
| Geometry shipped | 4 MultiPolygons, 81 parts, 6,969 points, rounded to 0.00001 degree |
| As-of date | 2026-12-03, inside the 400-day freshness window (release age 57 days) |

The 51 state and DC totals sum to **1,376,740.700 MW**, the same figure EIA publishes for the United States. No balancing adjustment is applied.

Half-up rounding to the integer MW the schema stores changes that total:

| Region | Before rounding (MW) | Atlas (MW) | Rounding |
| --- | ---: | ---: | ---: |
| Midwest | 294,355.500 | 294,356 | +0.500 |
| Northeast | 153,666.500 | 153,667 | +0.500 |
| South | 629,767.200 | 629,767 | −0.200 |
| West | 298,951.500 | 298,952 | +0.500 |
| Sum | 1,376,740.700 | 1,376,742 | +1.300 |

The rounded atlas sum is **1.3 MW higher** than the published U.S. total. That is inside the 3 MW reconciliation tolerance, and it is the only difference. `scripts/check_demo.py` locks the four integers.

On those integers the Census South (629,767 MW) exceeds the West and Midwest combined (593,308 MW) by **36,459 MW**. Before rounding the same comparison is 629,767.200 versus 593,307.000, a gap of 36,460.200 MW. Either way the South is larger.

The largest state total in the same workbook is **Texas, 195,966.400 MW**. That single published state total is greater than the nine-state Northeast (153,666.500 MW before rounding, 153,667 MW in the atlas). Texas is in the Census South, which is why that region leads. The state figure is selected by `scripts/fetch_data.py` as the maximum all-source state total; it is not typed in by hand.

At as-of 2026-12-03 every nameplate cell is `available` and not a reported zero. Every queued-requested cell is `missing` with a null value, not zero: this bundle has no queue snapshot whose regions join the four Census regions. Every headroom cell is `unobserved`. The report does not subtract the queue from installed capacity.

The map polygons are the Census cartographic boundaries, not schematic tiles and not electrical boundaries. Alaska and Hawaii are drawn as insets and remain part of the West total.

## Synthetic regression

Tolerance is exact integer MW. Source is the hand count in `testdata/oracle/sample.txt`. `go test ./...` compares every cell with that oracle, the freshness boundary oracle, the unknown-mapping oracle, and the unsupported-join oracle.

Observed fixture demo at as-of 2026-06-01 (`dist/demo/summary.md`):

| Cell | Status | Value | Release | Age |
| --- | --- | --- | --- | --- |
| SYN-NORTH installed nameplate | available | 120 MW | 2026-03-15 | 78 days |
| SYN-NORTH queued requested | available | 50 MW | 2026-04-01 | 61 days |
| SYN-NORTH headroom | unobserved | unobserved |  |  |
| SYN-CENTRAL installed nameplate | available | 0 MW (reported zero) | 2026-05-01 | 31 days |
| SYN-CENTRAL queued requested | stale | 40 MW | 2025-01-01 | 516 days |
| SYN-CENTRAL headroom | unobserved | unobserved |  |  |
| SYN-SOUTH installed nameplate | missing | missing |  |  |
| SYN-SOUTH queued requested | incompatible | incompatible | 2026-05-01 | 31 days |
| SYN-SOUTH headroom | unobserved | unobserved |  |  |

The south queue trace keeps the rejected row as `999 MVA`, not as a MW total. The summary does not contain `70 MW` or `999 MW`.

A second run, `./dist/gridatlas run --input testdata/fixtures/sample --as-of 2026-08-01 --out dist/stale`, left SYN-NORTH queued at 50 MW with release date 2026-04-01 and changed the status to stale. Installed nameplate stayed 120 MW, available.

The boundary fixture is fresh at age 30 (as-of 2026-01-31, threshold 30) and stale at age 31 (as-of 2026-02-01) with the value still 10 MW.

These fixtures are authored rectangles. Their `boundary_note` says they are synthetic. They are not the public map.

## Domain safeguard

Every metric section in the summary prints the definition, and a dated cell also prints the release date. Headroom is a separate section whose value is unobserved. A missing cell is the word missing, not 0. The public map does not draw facilities or lines.

Imported files are capped at 1 MiB and 10,000 rows. The Census GeoJSON used here is 149,943 bytes. Snapshot paths must stay inside the input directory. Symlinks are rejected. The HTML report JSON-escapes `<` so a source string cannot close the script tag (`TestMarshalEscapesMarkup`). The map writes text with `textContent`.

`./dist/gridatlas run --input testdata/fixtures/invalid --as-of 2026-06-01 --out dist/invalid-out` exits 2 and prints:

```text
input invalid (schema): manifest.csv: missing required column "unit"
```

`go run` prints that status and then exits 1. The built binary returns 2.

## Environment

Run on 2026-12-04.

- Host: Linux x86_64
- Go: go1.22.2 linux/amd64
- Node: v22.23.5
- Python: 3.12.3, used only to rebuild and check inputs
- TypeScript: 5.6.3, development only
- Go module dependencies: none
- `npm audit` after `npm ci`: 0 vulnerabilities
- `bash scripts/ci.sh` printed `ci ok` after `npm ci`, the typecheck, 5 Node tests, `go vet`, `go test -race`, the synthetic demo, and the invalid-input exit check
- `python3 scripts/check_demo.py dist/site` printed `Verified 4 EIA regional values, Texas 195966.400 MW, 6969 Census boundary points, 4 missing queue cells, and 4 unobserved headroom cells`

## Commands

```text
bash scripts/ci.sh
bash scripts/build-demo.sh && python3 scripts/check_demo.py dist/site
```

## Residual limitations

- No interconnection-queue source is joined. Berkeley Lab Queued Up uses different planning regions, and joining it by name would be unsupported. Missing stays missing.
- Headroom stays unobserved on purpose.
- The atlas publishes integer MW. The 1.3 MW rounding difference above is the known gap versus EIA's published U.S. total.
- Census 20 m boundaries are generalized coastlines. They are not a survey of the shoreline and not a model of the grid.
- `go run` does not pass the program's exit code through. Use `dist/gridatlas` when the exit code matters.
