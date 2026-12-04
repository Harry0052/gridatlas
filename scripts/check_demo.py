#!/usr/bin/env python3
"""Release smoke test: verify source-based totals and null semantics."""
import hashlib
import json
from pathlib import Path
import sys

site = Path(sys.argv[1])
atlas = json.loads((site / "atlas.json").read_text())
provenance = json.loads((site / "provenance.json").read_text())
expected = {"MIDWEST": 294356, "NORTHEAST": 153667, "SOUTH": 629767, "WEST": 298952}
observed = {region["region_id"]: region["metrics"] for region in atlas["regions"]}
assert set(observed) == set(expected)
for region, metrics in observed.items():
    installed = metrics["installed_nameplate_mw"]
    assert installed["status"] == "available" and installed["value_mw"] == expected[region]
    assert installed["release_date"] == "2026-10-07" and not installed["zero"]
    assert installed["provenance"]["content_sha256"] == provenance["snapshot_sha256"][installed["provenance"]["snapshot_file"]]
    queue = metrics["queued_requested_mw"]
    assert queue["status"] == "missing" and queue["value_mw"] is None and not queue["zero"]
    headroom = metrics["headroom_mw"]
    assert headroom["status"] == "unobserved" and headroom["value_mw"] is None and not headroom["zero"]
assert expected["SOUTH"] - (expected["WEST"] + expected["MIDWEST"]) == 36459
assert (site / "index.html").read_bytes() == (site / "report.html").read_bytes()
page = (site / "index.html").read_text()
assert page.find("__GRIDATLAS_") == -1
assert "195966.400" in page and '"code": "TX"' in page
geo = json.loads((site / "regions.geojson").read_text())
assert len(geo["features"]) == 4
points = 0
for feature in geo["features"]:
    assert feature["properties"]["synthetic"] is False
    assert "not an electrical boundary" in feature["properties"]["boundary_note"]
    assert feature["geometry"]["type"] == "MultiPolygon"
    for polygon in feature["geometry"]["coordinates"]:
        for ring in polygon:
            points += len(ring)
assert points == 6969
census = json.loads(Path("data/census/provenance.json").read_text())
digest = hashlib.sha256((site / "regions.geojson").read_bytes()).hexdigest()
assert digest == census["regions_geojson_sha256"]
print("Verified 4 EIA regional values, Texas 195966.400 MW, 6969 Census boundary points, 4 missing queue cells, and 4 unobserved headroom cells")
