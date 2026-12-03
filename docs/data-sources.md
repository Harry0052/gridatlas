# Data sources and lineage

| Source | Selection and use | Rights |
| --- | --- | --- |
| [EIA historical state data](https://www.eia.gov/electricity/data/state/) | Final annual 2025, October 7, 2026 release. Existing nameplate capacity, full electric power industry and all fuel sources, 50 states plus DC. | [U.S. government public domain; source attribution requested](https://www.eia.gov/about/copyrights_reuse.php). Source: U.S. Energy Information Administration, Form EIA-860. |
| [Census Bureau regions](https://www.census.gov/programs-surveys/economic-census/guidance-geographies/levels.html) | Northeast, Midwest, South and West membership. The 50 states and DC partition exactly once; Puerto Rico is outside these four regions. | U.S. government geography definitions. No external geometry files are redistributed. |
| [Berkeley Lab Queued Up](https://emp.lbl.gov/queues) | Reviewed as an alternative, not redistributed. Its public planning regions do not match the four Census groupings; joining the published regional totals by name would be unsupported. | No third-party queue records or figures shipped. |

The [published workbook](https://www.eia.gov/electricity/data/state/existcapacity_annual.xlsx)
is pinned by SHA-256 in [provenance.json](../data/eia-2025/provenance.json).
Run `python3 scripts/fetch_data.py` (or use `--workbook PATH`) to regenerate the
small four-region CSV bundle. If EIA updates the workbook, regeneration fails on the
checksum rather than silently mixing releases. The source is never queried by browsers.

```mermaid
flowchart LR
    A[EIA state totals] --> B[Checksum and exact scope]
    C[Census region membership] --> B
    B --> D[Four region snapshots and manifest]
    D --> E[Go CSV validator and coverage engine]
    E --> F[HTML, Markdown and JSON]
    F --> G[Browser tiles, table and CSV export]
```

Only the publisher's all-source, all-producer total is used per state; summing energy
and producer subtotals would double count them. Decimal source values are normalized
at 0.001 MW to remove XLSX floating-point tails, summed by region, then rounded
half-up to whole MW to fit the existing v1 schema. Before final rounding, the
51 values sum to 1,376,740.700 MW, matching the independently published 1,376,740.7 MW
U.S. total within the 3 MW reconciliation tolerance. The bundle contains only four
coarse aggregates, not the original workbook, state totals, or facility records.

As of the pinned demo date all four nameplate records are within the 400-day
threshold. The South has the largest installed nameplate figure in this particular
release. None of the four regions has defensibly aligned active queue figures in
this bundle. Missing queue is not a reported zero. Headroom is unobserved by design
and is not inferred from either source. No simulated measurements are published;
existing authored test fixtures remain regression inputs, not source validation.
