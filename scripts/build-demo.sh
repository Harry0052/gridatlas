#!/usr/bin/env bash
# With the documented toolchains installed: generate the offline EIA coverage report.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
go run ./cmd/gridatlas run --input data/eia-2025 --as-of "${1:-2026-12-03}" --out dist/site
cp dist/site/report.html dist/site/index.html
cp data/eia-2025/provenance.json dist/site/provenance.json
