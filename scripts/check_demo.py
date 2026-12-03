#!/usr/bin/env python3
"""Release smoke test: verify source-based totals and null semantics."""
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
assert (site / "index.html").read_bytes() == (site / "report.html").read_bytes()
assert (site / "index.html").read_text().find("__GRIDATLAS_") == -1
print("Verified 4 EIA regional values, 4 missing queue cells, and 4 unobserved headroom cells")
