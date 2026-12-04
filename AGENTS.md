# GridAtlas developer guide

- Install dev packages: `npm ci` (Node.js 22, Go 1.22+).
- Check format: `gofmt -l cmd internal`.
- Lint and test: `bash scripts/ci.sh`.
- Build the public data demo: `bash scripts/build-demo.sh`.
- Verify the public data demo: `python3 scripts/check_demo.py dist/site`.
- Open `dist/site/index.html` in a browser (no network requests are needed).
- Rebuild boundaries: `python3 scripts/build_boundaries.py`; do not silently accept a new Census checksum.
- Rebuild capacity inputs: `python3 scripts/fetch_data.py`; do not silently accept a new workbook checksum.
- Keep regional data coarse and source-linked. Never add facility records, operational topology, or inferred headroom.
