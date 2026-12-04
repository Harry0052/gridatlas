#!/usr/bin/env python3
"""Rebuild the pinned, region-only EIA-860 bundle with Python's standard library."""
import argparse
import csv
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import urllib.request
from xml.etree import ElementTree as ET
from zipfile import ZipFile

SOURCE = "https://www.eia.gov/electricity/data/state/existcapacity_annual.xlsx"
SOURCE_PAGE = "https://www.eia.gov/electricity/data/state/"
DIGEST = "5d0958ccf4445e7b9f10f1511476080b43b9e26ac8b050af51d30eef6ea19172"
YEAR, RELEASE = "2025", "2026-10-07"
# US Census statistical regions. Geometry is produced by scripts/build_boundaries.py.
REGIONS = {
    "MIDWEST": ("Midwest", "IL IN IA KS MI MN MO NE ND OH SD WI"),
    "NORTHEAST": ("Northeast", "CT ME MA NH RI VT NJ NY PA"),
    "SOUTH": ("South", "AL AR DE DC FL GA KY LA MD MS NC OK SC TN TX VA WV"),
    "WEST": ("West", "AK AZ CA CO HI ID MT NV NM OR UT WA WY"),
}
STATE_NAMES = {
    "AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California",
    "CO": "Colorado", "CT": "Connecticut", "DE": "Delaware", "DC": "District of Columbia",
    "FL": "Florida", "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois",
    "IN": "Indiana", "IA": "Iowa", "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana",
    "ME": "Maine", "MD": "Maryland", "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota",
    "MS": "Mississippi", "MO": "Missouri", "MT": "Montana", "NE": "Nebraska", "NV": "Nevada",
    "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York",
    "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma", "OR": "Oregon",
    "PA": "Pennsylvania", "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota",
    "TN": "Tennessee", "TX": "Texas", "UT": "Utah", "VT": "Vermont", "VA": "Virginia",
    "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming",
}
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
HEADER = ("Year", "State Code", "Producer Type", "Fuel Source", "Nameplate Capacity (Megawatts)")


def read_totals(raw):
    if sha256(raw).hexdigest() != DIGEST:
        raise ValueError("upstream workbook checksum changed; review the new source rather than silently updating")
    totals = {}
    sheet_rows = 0
    with ZipFile(BytesIO(raw)) as book:
        strings = ["".join(node.itertext()) for node in ET.fromstring(book.read("xl/sharedStrings.xml"))]
        with book.open("xl/worksheets/sheet1.xml") as sheet:
            events = ET.iterparse(sheet, events=("end",))
            for _, row in events:
                if row.tag != NS + "row":
                    continue
                sheet_rows += 1
                fields = {}
                for cell in row:
                    column = cell.attrib["r"].rstrip("0123456789")
                    if column not in ("A", "B", "C", "D", "G"):
                        continue
                    val = cell.findtext(NS + "v", "")
                    fields[column] = strings[int(val)] if val and cell.get("t") == "s" else val
                year, state, producer, fuel, mw = (fields.get(c, "") for c in "ABCDG")
                if row.get("r") == "2" and (year, state, producer, fuel, mw) != HEADER:
                    raise ValueError("unexpected EIA workbook header")
                if (year, producer, fuel) == (YEAR, "Total Electric Power Industry", "All Sources"):
                    amount = Decimal(mw)
                    if state in totals or not amount.is_finite() or amount < 0:
                        raise ValueError(f"invalid or duplicate nameplate total: {state}")
                    totals[state] = amount.quantize(Decimal("0.001"))
                row.clear()
    return totals, sheet_rows


def write_csv(path, header, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(header)
        writer.writerows(rows)


def require_boundaries(out, region_ids):
    path = out / "regions.geojson"
    if not path.exists():
        raise ValueError("regions.geojson is missing; run scripts/build_boundaries.py first")
    doc = json.loads(path.read_text(encoding="utf-8"))
    found = []
    for feature in doc.get("features", []):
        props = feature.get("properties", {})
        if props.get("synthetic") is not False:
            raise ValueError("public regions.geojson must set synthetic to false")
        note = str(props.get("boundary_note", "")).lower()
        if "census bureau" not in note or "not an electrical boundary" not in note:
            raise ValueError("boundary_note must cite the Census Bureau and disclaim electrical boundaries")
        if feature.get("geometry", {}).get("type") not in ("Polygon", "MultiPolygon"):
            raise ValueError("public geometry must be a polygon")
        found.append(props.get("region_id"))
    if set(found) != set(region_ids) or len(found) != len(region_ids):
        raise ValueError("boundary features must match the Census regions exactly")


def build(raw, out):
    totals, sheet_rows = read_totals(raw)
    membership = [code for _, codes in REGIONS.values() for code in codes.split()]
    if len(set(membership)) != 51 or len(membership) != 51:
        raise ValueError("crosswalk must include every state and DC exactly once")
    if not set(membership).issubset(totals) or set(totals) - set(membership) - {"US", "PR"}:
        raise ValueError("source has unsupported regional coverage or missing state totals")
    total = sum(totals[code] for code in membership)
    # Tolerance allows published per-state precision (≤0.05 MW × 51) plus
    # the published national total's precision. No balancing adjustments.
    if "US" not in totals or abs(total - totals["US"]) > Decimal("3"):
        raise ValueError(f"state sum {total} did not reconcile to published US value {totals.get('US')}")
    manifest, checksums, before_rounding = [], {}, {}
    write_csv(out / "regions.csv", ("region_id", "name"), [(k, v[0]) for k, v in REGIONS.items()])
    write_csv(out / "crosswalk.csv", ("source_region", "atlas_region", "mapping_method", "supported"),
              [(k, k, "census_state_sum", "true") for k in REGIONS])
    for key, (name, codes) in REGIONS.items():
        amount = sum(totals[code] for code in codes.split())
        rounded = int(amount.quantize(Decimal(1), rounding=ROUND_HALF_UP))
        relative = f"snapshots/{key.lower()}-installed.csv"
        write_csv(out / relative, ("record_id", "request_id", "technology", "quantity", "unit", "basis", "row_status"),
                  [(f"EIA860-{YEAR}-{key}", "", "All-Sources", rounded, "MW", "nameplate_mw", "operating")])
        snapshot_hash = sha256((out / relative).read_bytes()).hexdigest()
        checksums[relative] = snapshot_hash
        before_rounding[key] = format(amount, "f")
        manifest.append(("installed_nameplate", SOURCE_PAGE, RELEASE, YEAR, "MW", key, "census_state_sum",
                         snapshot_hash, relative, 400))
        print(f"{name}: {amount} MW before rounding; {rounded} MW in bundle ({len(codes.split())} state totals)")
    write_csv(out / "manifest.csv", ("product", "source_url", "release_date", "reporting_period", "unit", "region",
              "mapping_method", "content_sha256", "snapshot_file", "freshness_threshold_days"), manifest)
    require_boundaries(out, list(REGIONS))
    largest_code = max(membership, key=lambda code: (totals[code], code))
    (out / "provenance.json").write_text(json.dumps({
        "source": SOURCE,
        "source_page": SOURCE_PAGE,
        "source_sha256": DIGEST,
        "release_date": RELEASE,
        "reporting_year": YEAR,
        "published_us_nameplate_mw": format(totals["US"], "f"),
        "fifty_states_plus_dc_nameplate_mw": format(total, "f"),
        "published_state_totals_used": 51,
        "sheet_rows_including_header": sheet_rows,
        "sheet_data_rows": sheet_rows - 1,
        "regional_nameplate_mw_before_rounding": before_rounding,
        "largest_state": {
            "code": largest_code,
            "name": STATE_NAMES[largest_code],
            "nameplate_mw": format(totals[largest_code], "f"),
            "selection": "maximum Total Electric Power Industry / All Sources state total in the pinned workbook; DC is eligible",
        },
        "snapshot_sha256": checksums,
        "boundary_geometry": "data/census/provenance.json",
    }, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workbook", type=Path, help="use an already downloaded, pinned EIA workbook")
    parser.add_argument("--out", type=Path, default=Path("data/eia-2025"))
    args = parser.parse_args()
    if args.workbook:
        raw = args.workbook.read_bytes()
    else:
        with urllib.request.urlopen(SOURCE, timeout=45) as response:
            raw = response.read(10_000_001)
        if len(raw) > 10_000_000:
            raise ValueError("workbook exceeds download limit")
    build(raw, args.out)
