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
| [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), public domain | A general basemap. The public demo uses Census cartographic boundaries directly, so a second basemap is not added. |

Synthetic fixtures still use a unitless planar coordinate system, with the SVG
y-axis reversed: `(x, y) → (x, 3 - y)`. The public demo detects geographic
coordinates and draws them with an Albers equal-area projection (standard
parallels 29.5°N and 45.5°N, origin 23°N, 96°W). Alaska and Hawaii are inset.
The projection is for display. It does not estimate coverage footprints.
