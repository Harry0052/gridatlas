import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  announcement,
  capacityBars,
  classifyPart,
  csvText,
  formatMeasured,
  isGeographic,
  layoutGeographic,
  leadFinding,
  projectAlbers,
  queueNote,
  valueText,
  viewRows,
  type Atlas,
  type Geo,
  type MetricKey,
} from "../src/atlas.ts";

const atlas: Atlas = {
  schema_version: "gridatlas.atlas.v1",
  as_of: "2026-06-01",
  limitations: ["Headroom is unobserved."],
  regions: [
    {
      region_id: "SYN-NORTH",
      name: "North Planning Region (synthetic)",
      metrics: {
        installed_nameplate_mw: metric("available", "available", 120, false, "2026-03-15"),
        queued_requested_mw: metric("available", "available", 50, false, "2026-04-01"),
        headroom_mw: {
          status: "unobserved",
          display_status: "unobserved",
          value_mw: null,
          zero: false,
          unit: "MW",
          definition: "Unobserved.",
          reason: "not_estimated",
        },
      },
    },
    {
      region_id: "SYN-SOUTH",
      name: "South Planning Region (synthetic)",
      metrics: {
        installed_nameplate_mw: metric("missing", "missing", null, false, ""),
        queued_requested_mw: metric("incompatible", "incompatible", null, false, "2026-05-01", "mislabeled_unit"),
        headroom_mw: {
          status: "unobserved",
          display_status: "unobserved",
          value_mw: null,
          zero: false,
          unit: "MW",
          definition: "Unobserved.",
          reason: "not_estimated",
        },
      },
    },
    {
      region_id: "SYN-CENTRAL",
      name: "Central Planning Region (synthetic)",
      metrics: {
        installed_nameplate_mw: metric("available", "available", 0, true, "2026-05-01"),
        queued_requested_mw: metric("stale", "stale", 40, false, "2025-01-01"),
        headroom_mw: {
          status: "unobserved",
          display_status: "unobserved",
          value_mw: null,
          zero: false,
          unit: "MW",
          definition: "Unobserved.",
          reason: "not_estimated",
        },
      },
    },
  ],
};

function metric(
  status: string,
  display: string,
  value: number | null,
  zero: boolean,
  release: string,
  reason = "",
) {
  return {
    status,
    display_status: display,
    value_mw: value,
    zero,
    unit: "MW",
    definition: "definition",
    release_date: release,
    reason,
    coverage: {
      included_records: 1,
      duplicate_rows_ignored: 0,
      omitted_rows: 0,
      withdrawn_rows: 0,
      ambiguous_rows: 0,
      ambiguous_requests: 0,
      included_record_ids: ["A"],
    },
    provenance: { as_of: "2026-06-01", snapshot_file: "snapshots/example.csv" },
    trace: [],
  };
}

test("filters keep installed, queued, and headroom distinct", () => {
  const before = JSON.stringify(atlas);
  const installed = viewRows(atlas, "installed_nameplate_mw");
  const queued = viewRows(atlas, "queued_requested_mw");
  const headroom = viewRows(atlas, "headroom_mw");
  assert.equal(JSON.stringify(atlas), before);
  assert.equal(installed.find((row) => row.regionId === "SYN-NORTH")?.valueMW, 120);
  assert.equal(queued.find((row) => row.regionId === "SYN-NORTH")?.valueMW, 50);
  assert.equal(headroom.find((row) => row.regionId === "SYN-NORTH")?.valueMW, null);
  assert.equal(valueText(headroom[0]), "unobserved");
  assert.equal(installed.find((row) => row.regionId === "SYN-SOUTH")?.valueMW, null);
  assert.equal(valueText(installed.find((row) => row.regionId === "SYN-CENTRAL")!), "0 MW (reported zero)");
  assert.equal(queued.find((row) => row.regionId === "SYN-CENTRAL")?.displayStatus, "stale");
  assert.match(announcement("queued_requested_mw", queued), /Queued requested MW/);
  const keys: MetricKey[] = ["installed_nameplate_mw", "queued_requested_mw", "headroom_mw"];
  assert.equal(keys.length, 3);
});

test("CSV preserves blanks versus zero and protects spreadsheet text cells", () => {
  const copied: Atlas = structuredClone(atlas);
  copied.regions[0].metrics.installed_nameplate_mw.provenance.source_url = '=FORMULA("unsafe")';
  const csv = csvText(copied);
  assert.match(csv, /"SYN-CENTRAL","installed_nameplate_mw","available","0","2026-05-01"/);
  assert.match(csv, /"SYN-SOUTH","installed_nameplate_mw","missing",""/);
  assert.match(csv, /"SYN-SOUTH","queued_requested_mw","incompatible","","2026-05-01"/);
  assert.match(csv, /"SYN-NORTH","headroom_mw","unobserved",""/);
  assert.ok(csv.includes(`"'=FORMULA(""unsafe"")"`));
});

test("projects and classifies the lower 48, Alaska, and Hawaii", () => {
  assert.equal(classifyPart(-86.3, 32.4), "conus");
  assert.equal(classifyPart(-122.96, 48.6), "conus");
  assert.equal(classifyPart(-81.56, 24.65), "conus");
  assert.equal(classifyPart(-152.53, 60.64), "alaska");
  assert.equal(classifyPart(179.6, 51.95), "alaska");
  assert.equal(classifyPart(-155.57, 19.62), "hawaii");
  const east = projectAlbers(-90, 40);
  const west = projectAlbers(-100, 40);
  const north = projectAlbers(-96, 45);
  const south = projectAlbers(-96, 35);
  assert.ok(east[0] > west[0]);
  assert.ok(north[1] > south[1]);
  assert.equal(formatMeasured("195966.400"), "195,966.4");
});

test("the pinned Census regions produce the Texas and South findings", () => {
  const atlas = censusAtlas();
  const plain = leadFinding(atlas);
  assert.equal(plain?.title, "The Census South holds 629,767 MW of nameplate capacity.");
  assert.match(plain?.detail ?? "", /36,459 MW more than the West and Midwest combined \(593,308 MW\)/);
  const withTexas = leadFinding(atlas, { largest_state: { code: "TX", name: "Texas", nameplate_mw: "195966.400" } });
  assert.equal(withTexas?.title, "Texas alone has more nameplate capacity than the entire Northeast.");
  assert.match(withTexas?.detail ?? "", /195,966\.4 MW in Texas, against 153,667 MW/);
  assert.deepEqual(capacityBars(atlas)?.map((bar) => bar.mw), [629767, 298952, 294356, 153667]);
  assert.match(queueNote(atlas), /missing in all 4 regions/);
});

test("committed Census boundaries lay out Alaska and Hawaii as insets", () => {
  const geo = JSON.parse(readFileSync("data/eia-2025/regions.geojson", "utf8")) as Geo;
  assert.equal(isGeographic(geo), true);
  const layout = layoutGeographic(geo);
  assert.equal(layout.shapes.length, 4);
  assert.deepEqual(layout.insets.map((inset) => inset.name), ["Alaska", "Hawaii"]);
  const south = layout.shapes.find((shape) => shape.regionId === "SOUTH");
  const west = layout.shapes.find((shape) => shape.regionId === "WEST");
  assert.ok(south && west && south.labelX > west.labelX);
});

function censusAtlas(): Atlas {
  const installed = (value: number) => metric("available", "available", value, false, "2026-10-07");
  const missing = metric("missing", "missing", null, false, "");
  const region = (id: string, name: string, mw: number) => ({
    region_id: id,
    name,
    metrics: {
      installed_nameplate_mw: { ...installed(mw), reporting_period: "2025" },
      queued_requested_mw: missing,
      headroom_mw: {
        status: "unobserved",
        display_status: "unobserved",
        value_mw: null,
        zero: false,
        unit: "MW",
        definition: "Unobserved.",
        reason: "not_estimated",
      },
    },
  });
  return {
    schema_version: "gridatlas.atlas.v1",
    as_of: "2026-12-03",
    limitations: [],
    regions: [
      region("MIDWEST", "Midwest", 294356),
      region("NORTHEAST", "Northeast", 153667),
      region("SOUTH", "South", 629767),
      region("WEST", "West", 298952),
    ],
  };
}
