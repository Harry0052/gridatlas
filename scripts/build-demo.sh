#!/usr/bin/env bash
# With the documented toolchains installed: generate the offline EIA coverage report.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
go run ./cmd/gridatlas run --input data/eia-2025 --as-of "${1:-2026-12-03}" --out dist/site
python3 - << 'PY'
import json
from pathlib import Path
report = Path("dist/site/report.html")
html = report.read_text(encoding="utf-8")
provenance = Path("data/eia-2025/provenance.json").read_text(encoding="utf-8").strip()
json.loads(provenance)
needle = '<script type="application/json" id="gridatlas-provenance">{}</script>'
replacement = '<script type="application/json" id="gridatlas-provenance">' + provenance + "</script>"
if needle not in html:
    raise SystemExit("provenance placeholder missing from report.html")
if "</script>" in provenance:
    raise SystemExit("provenance must not contain a script closer")
report.write_text(html.replace(needle, replacement, 1), encoding="utf-8")
PY
cp dist/site/report.html dist/site/index.html
cp data/eia-2025/provenance.json dist/site/provenance.json
