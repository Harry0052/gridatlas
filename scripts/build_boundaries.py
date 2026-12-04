#!/usr/bin/env python3
"""Write Census region polygons for the public atlas.

The source is the Census Bureau 2024 cartographic boundary file
cb_2024_us_region_20m (public domain). Coordinates are copied from that
shapefile, rounded to 0.00001 degree, and not otherwise simplified.
Alaska polygons east of the antimeridian stay in the -180..180 range;
the map inset shifts them for display.
"""
import argparse
import json
import struct
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import urllib.request
from zipfile import ZipFile

URL = "https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_region_20m.zip"
DIGEST = "a154c3c2604cd7fab7347cd0abccc45c1e494fe91ddc373f32fab9a184310427"
NOTE = (
    "U.S. Census Bureau 2024 cartographic boundary (cb_2024_us_region_20m), "
    "public domain. Census region outline, not an electrical boundary."
)
# Official Census region codes. Label candidates are checked against the
# largest ring so the caption sits on land.
REGIONS = {
    "1": ("NORTHEAST", "Northeast", [(-76.0, 42.2), (-75.5, 42.4), (-74.0, 43.0), (-77.0, 40.6)]),
    "2": ("MIDWEST", "Midwest", [(-93.6, 41.6), (-89.4, 40.4), (-86.5, 40.4), (-97.5, 38.5)]),
    "3": ("SOUTH", "South", [(-86.3, 32.4), (-84.4, 33.7), (-90.2, 32.4), (-97.0, 31.0)]),
    "4": ("WEST", "West", [(-111.9, 39.3), (-105.5, 39.7), (-112.1, 34.5), (-119.0, 39.0)]),
}


def quantize(value):
    return float(Decimal(value).quantize(Decimal("0.00001"), rounding=ROUND_HALF_UP))


def read_zip(raw):
    if sha256(raw).hexdigest() != DIGEST:
        raise SystemExit("Census zip checksum changed; review the new vintage instead of silently updating")
    with ZipFile(BytesIO(raw)) as archive:
        shp_name = next(name for name in archive.namelist() if name.endswith(".shp"))
        dbf_name = shp_name[:-4] + ".dbf"
        return archive.read(shp_name), archive.read(dbf_name)


def read_dbf(dbf):
    count, header_len, record_len = struct.unpack("<IHH", dbf[4:12])
    fields, pos = [], 32
    while dbf[pos] != 0x0D:
        name = dbf[pos:pos + 11].split(b"\x00", 1)[0].decode("ascii")
        fields.append((name, dbf[pos + 16]))
        pos += 32
    rows = []
    offset = header_len
    for _ in range(count):
        rec = dbf[offset + 1:offset + record_len]
        values, cursor = {}, 0
        for name, length in fields:
            values[name] = rec[cursor:cursor + length].decode("latin1").strip()
            cursor += length
        rows.append(values)
        offset += record_len
    return rows


def read_shapes(shp):
    if struct.unpack(">i", shp[:4])[0] != 9994:
        raise SystemExit("not a shapefile")
    pos, shapes = 100, []
    while pos + 8 <= len(shp):
        _, words = struct.unpack(">ii", shp[pos:pos + 8])
        content = shp[pos + 8:pos + 8 + words * 2]
        pos += 8 + words * 2
        kind = struct.unpack("<i", content[:4])[0]
        if kind != 5:
            raise SystemExit(f"expected polygon shapes, found type {kind}")
        parts_n, points_n = struct.unpack("<2i", content[36:44])
        parts = list(struct.unpack(f"<{parts_n}i", content[44:44 + 4 * parts_n])) + [points_n]
        point_at = 44 + 4 * parts_n
        points = []
        for index in range(points_n):
            lon, lat = struct.unpack("<2d", content[point_at + 16 * index:point_at + 16 * index + 16])
            points.append((quantize(lon), quantize(lat)))
        rings = []
        for part in range(parts_n):
            ring = points[parts[part]:parts[part + 1]]
            if len(ring) < 4:
                raise SystemExit("Census ring is shorter than 4 points")
            ring[-1] = ring[0]
            rings.append(ring)
        shapes.append(rings)
    return shapes


def inside(ring, lon, lat):
    hit = False
    for index in range(len(ring) - 1):
        x1, y1 = ring[index]
        x2, y2 = ring[index + 1]
        if (y1 > lat) != (y2 > lat):
            cross = (x2 - x1) * (lat - y1) / (y2 - y1) + x1
            if lon < cross:
                hit = not hit
    return hit


def ring_area(ring):
    area = 0.0
    for index in range(len(ring) - 1):
        x1, y1 = ring[index]
        x2, y2 = ring[index + 1]
        area += x1 * y2 - x2 * y1
    return abs(area) * 0.5


def conus_ring(rings):
    """Largest ring whose vertex centroid sits in the lower 48, not Alaska or Hawaii."""
    chosen = []
    for ring in rings:
        lon = sum(point[0] for point in ring) / len(ring)
        lat = sum(point[1] for point in ring) / len(ring)
        if 24 < lat < 50 and -129 < lon < -65:
            chosen.append(ring)
    if not chosen:
        raise SystemExit("Census region has no lower-48 ring")
    return max(chosen, key=ring_area)


def label_for(region_id, rings):
    land = conus_ring(rings)
    code = next(code for code, (rid, _, _) in REGIONS.items() if rid == region_id)
    for lon, lat in REGIONS[code][2]:
        if inside(land, lon, lat):
            return lon, lat
    raise SystemExit(f"no on-land label for {region_id}")


def build(raw):
    shp, dbf = read_zip(raw)
    rows, shapes = read_dbf(dbf), read_shapes(shp)
    if len(rows) != len(shapes) or len(rows) != 4:
        raise SystemExit(f"expected 4 Census regions, found {len(rows)} records and {len(shapes)} shapes")
    features, points, parts = [], 0, 0
    for row, rings in zip(rows, shapes):
        code = row["REGIONCE"]
        if code not in REGIONS or row["NAME"] != REGIONS[code][1]:
            raise SystemExit(f"unexpected Census region {row!r}")
        region_id = REGIONS[code][0]
        lon, lat = label_for(region_id, rings)
        parts += len(rings)
        points += sum(len(ring) for ring in rings)
        features.append({
            "type": "Feature",
            "properties": {
                "region_id": region_id,
                "synthetic": False,
                "boundary_note": NOTE,
                "geoid": row["GEOID"],
                "label_lon": lon,
                "label_lat": lat,
            },
            "geometry": {"type": "MultiPolygon", "coordinates": [[ring] for ring in rings]},
        })
    order = {"WEST": 0, "SOUTH": 1, "MIDWEST": 2, "NORTHEAST": 3}
    features.sort(key=lambda feature: order[feature["properties"]["region_id"]])
    collection = {"type": "FeatureCollection", "features": features}
    return collection, {"features": 4, "parts": parts, "points": points}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--zip", type=Path, help="already downloaded cb_2024_us_region_20m.zip")
    parser.add_argument("--out", type=Path, default=Path("data/eia-2025/regions.geojson"))
    parser.add_argument("--provenance", type=Path, default=Path("data/census/provenance.json"))
    args = parser.parse_args()
    if args.zip:
        raw = args.zip.read_bytes()
    else:
        with urllib.request.urlopen(URL, timeout=60) as response:
            raw = response.read(2_000_001)
        if len(raw) > 2_000_000:
            raise SystemExit("Census download exceeded the size limit")
    collection, counts = build(raw)
    text = json.dumps(collection, separators=(",", ":")) + "\n"
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(text, encoding="utf-8")
    provenance = {
        "source_url": URL,
        "source_sha256": DIGEST,
        "vintage": "2024",
        "resolution": "20m",
        "product": "cb_2024_us_region_20m",
        "license": "U.S. government work, public domain",
        "attribution": "U.S. Census Bureau, Cartographic Boundary Files, 2024.",
        "regions_geojson": str(args.out).replace("\\", "/"),
        "regions_geojson_sha256": sha256(text.encode("utf-8")).hexdigest(),
        "rounding": "coordinates rounded half-up to 0.00001 degree; rings are not otherwise simplified",
        **counts,
    }
    args.provenance.parent.mkdir(parents=True, exist_ok=True)
    args.provenance.write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf-8")
    print(
        f"wrote {args.out} ({len(text)} bytes, {counts['points']} points, "
        f"{counts['parts']} parts, sha256 {provenance['regions_geojson_sha256']})"
    )


if __name__ == "__main__":
    main()
