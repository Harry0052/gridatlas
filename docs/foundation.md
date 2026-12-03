# Foundation decisions

The existing Go engine is the single implementation of scoring. The Go standard
library (BSD-3-Clause) handles CSV, JSON, SHA-256, and unit tests. The web viewer
keeps its existing pinned TypeScript dev dependency (Apache-2.0). It has no browser
runtime dependencies and works from one generated HTML file.

| Candidate | Assessment and decision |
| --- | --- |
| [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js/releases), BSD-3-Clause | Actively released and popular (~12k GitHub stars in December 2026); WebGL and vector tiles are unnecessary for four abstract regions. |
| [Leaflet](https://github.com/Leaflet/Leaflet), BSD-2-Clause | Mature interactive geographic map library; this release intentionally does not represent electrical boundaries or expose geographic drill-down. |
| [D3](https://github.com/d3/d3), ISC | Useful for geographic projections and charts; SVG and a synchronized HTML table already support the limited schematic. |
| [Vite](https://github.com/vitejs/vite), MIT | Useful for app bundling; TypeScript and the existing Go renderer are enough to make a single portable report. |
| [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), public domain | Useful general basemap, but no basemap is needed for non-geographic Census region tiles. |

The tiles use a unitless planar coordinate system, with the SVG y-axis reversed:
`(x, y) → (x, 3 - y)`. The layout does not project longitude and latitude or
estimate coverage footprints.
