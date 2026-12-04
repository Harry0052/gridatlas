# Data sources and lineage

| Source | What is used | Rows | Rights |
| --- | --- | --- | --- |
| [EIA historical state data](https://www.eia.gov/electricity/data/state/), workbook `existcapacity_annual.xlsx` | Final annual 2025, released 7 October 2026. Existing nameplate capacity, Total Electric Power Industry, All Sources. | 57,780 sheet rows including the header (57,779 data rows). 51 state and DC totals are summed. The U.S. total is used only to reconcile that sum. 4 regional rows are shipped. | [U.S. government public domain; source attribution requested](https://www.eia.gov/about/copyrights_reuse.php). Source: U.S. Energy Information Administration, Form EIA-860. |
| [Census cartographic boundaries, 2024](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_region_20m.zip) | `cb_2024_us_region_20m`, the four Census regions. Coordinates rounded half-up to 0.00001 degree and not otherwise simplified. | 4 features, 81 parts, 6,969 points. | U.S. government work, public domain. |
| [Berkeley Lab Queued Up](https://emp.lbl.gov/queues) | Reviewed and not used. Its planning regions do not match the four Census regions, so a join by name would be unsupported. | No queue rows shipped. | Not redistributed. |

The EIA workbook is pinned by SHA-256 `5d0958ccf4445e7b9f10f1511476080b43b9e26ac8b050af51d30eef6ea19172` in [provenance.json](../data/eia-2025/provenance.json). The Census zip is pinned by SHA-256 `a154c3c2604cd7fab7347cd0abccc45c1e494fe91ddc373f32fab9a184310427` in [data/census/provenance.json](../data/census/provenance.json).

```bash
python3 scripts/build_boundaries.py
python3 scripts/fetch_data.py
```

`fetch_data.py` accepts `--workbook PATH` for a file you already have. If either checksum changes, regeneration stops. Browsers never request these hosts. The page inlines the four aggregates and the boundaries.

```mermaid
flowchart LR
    A[EIA state workbook] --> B[Checksum, 51 totals, regional sum]
    C[Census region shapefile] --> D[Four MultiPolygons]
    B --> E[Snapshots, manifest, provenance]
    D --> E
    E --> F[Go validator and coverage engine]
    F --> G[HTML, Markdown, JSON, CSV]
```

Only the publisher's all-source, all-producer total is used per state. Summing fuel or producer subtotals would double-count them. Decimal values are normalized at 0.001 MW, summed by Census region, then rounded half-up to whole MW. Before that rounding the 51 values sum to 1,376,740.700 MW, matching the published U.S. total. After rounding, the four atlas integers sum to 1,376,742 MW. The 1.3 MW gap is recorded in [validation](validation.md).

The largest state total in the pinned workbook is Texas at 195,966.400 MW. Texas is a member of the Census South. That comparison is computed by `scripts/fetch_data.py` and stored in `provenance.json`.

The bundle does not contain the workbook, facility records, or line routes. No simulated measurements are published. Authored files under `testdata/fixtures` are regression inputs. Their rectangles are labeled synthetic and are not the public map.

As of the pinned demo date, 3 December 2026, all four nameplate records are inside the 400-day threshold. None of the four regions has a defensibly aligned active-queue total in this bundle. Missing queue is not a reported zero. Headroom is unobserved by design.
