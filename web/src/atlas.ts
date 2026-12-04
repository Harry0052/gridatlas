export interface Coverage {
  included_records: number;
  duplicate_rows_ignored: number;
  omitted_rows: number;
  withdrawn_rows: number;
  ambiguous_rows: number;
  ambiguous_requests: number;
  included_record_ids: string[];
}

export interface TraceItem {
  record_id: string;
  request_id?: string;
  technology?: string;
  quantity_mw: number;
  unit?: string;
  disposition: string;
}

export interface Metric {
  status: string;
  display_status: string;
  value_mw: number | null;
  zero: boolean;
  unit: string;
  source_unit?: string;
  definition: string;
  release_date?: string;
  reporting_period?: string;
  freshness_threshold_days?: number;
  age_days?: number | null;
  reason?: string;
  coverage: Coverage;
  provenance: {
    source_url?: string;
    snapshot_file?: string;
    content_sha256?: string;
    mapping_method?: string;
    as_of: string;
  };
  trace: TraceItem[];
}

export interface Headroom {
  status: string;
  display_status: string;
  value_mw: number | null;
  zero: boolean;
  unit: string;
  definition: string;
  reason: string;
}

export interface RegionResult {
  region_id: string;
  name: string;
  metrics: {
    installed_nameplate_mw: Metric;
    queued_requested_mw: Metric;
    headroom_mw: Headroom;
  };
}

export interface Atlas {
  schema_version: string;
  as_of: string;
  limitations: string[];
  regions: RegionResult[];
}

export type Ring = number[][];
export type PolygonCoords = Ring[];

export interface GeoFeature {
  properties: {
    region_id: string;
    boundary_note?: string;
    synthetic?: boolean;
    label_lon?: number;
    label_lat?: number;
  };
  geometry: {
    type: string;
    coordinates: PolygonCoords | PolygonCoords[];
  };
}

export interface Geo {
  type: string;
  features: GeoFeature[];
}

export interface ProvenanceState {
  code?: string;
  name?: string;
  nameplate_mw?: string;
}

export interface Provenance {
  source?: string;
  source_page?: string;
  release_date?: string;
  reporting_year?: string;
  largest_state?: ProvenanceState;
}

export interface LeadFinding {
  kicker: string;
  title: string;
  detail: string;
  source: string;
}

export interface CapacityBar {
  regionId: string;
  name: string;
  mw: number;
}

export type MetricKey = "installed_nameplate_mw" | "queued_requested_mw" | "headroom_mw";

export interface ViewRow {
  regionId: string;
  name: string;
  status: string;
  displayStatus: string;
  valueMW: number | null;
  zero: boolean;
  releaseDate: string;
  definition: string;
  reason: string;
  sourceUnit: string;
  coverage: string;
  snapshot: string;
  sourceURL: string;
  sha256: string;
  trace: TraceItem[];
}

const labels: Record<MetricKey, string> = {
  installed_nameplate_mw: "Installed nameplate MW",
  queued_requested_mw: "Queued requested MW",
  headroom_mw: "Unobserved headroom",
};

export function metricLabel(metric: MetricKey): string {
  return labels[metric];
}

export function viewRows(atlas: Atlas, metric: MetricKey): ViewRow[] {
  return atlas.regions.map((region) => {
    if (metric === "headroom_mw") {
      const cell = region.metrics.headroom_mw;
      return {
        regionId: region.region_id,
        name: region.name,
        status: cell.status,
        displayStatus: cell.display_status,
        valueMW: cell.value_mw,
        zero: cell.zero,
        releaseDate: "",
        definition: cell.definition,
        reason: cell.reason,
        sourceUnit: "",
        coverage: "not applicable",
        snapshot: "",
        sourceURL: "",
        sha256: "",
        trace: [],
      };
    }
    const cell = region.metrics[metric];
    return {
      regionId: region.region_id,
      name: region.name,
      status: cell.status,
      displayStatus: cell.display_status,
      valueMW: cell.value_mw,
      zero: cell.zero,
      releaseDate: cell.release_date ?? "",
      definition: cell.definition,
      reason: cell.reason ?? "",
      sourceUnit: cell.source_unit ?? "",
      coverage: coverageText(cell.coverage),
      snapshot: cell.provenance.snapshot_file ?? "",
      sourceURL: cell.provenance.source_url ?? "",
      sha256: cell.provenance.content_sha256 ?? "",
      trace: cell.trace,
    };
  });
}

export function valueText(row: ViewRow): string {
  if (row.valueMW === null || row.valueMW === undefined) {
    if (row.displayStatus === "unknown") return "unknown";
    if (row.displayStatus === "unobserved") return "unobserved";
    if (row.displayStatus === "missing") return "missing";
    if (row.displayStatus === "incompatible") return "incompatible";
    return row.displayStatus;
  }
  const formatted = formatInteger(row.valueMW);
  if (row.zero) return `${formatted} MW (reported zero)`;
  return `${formatted} MW`;
}

export function coverageText(coverage: Coverage): string {
  return `included ${coverage.included_records}, duplicate rows ${coverage.duplicate_rows_ignored}, omitted ${coverage.omitted_rows}, withdrawn ${coverage.withdrawn_rows}, ambiguous requests ${coverage.ambiguous_requests}`;
}

export function announcement(metric: MetricKey, rows: ViewRow[]): string {
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.displayStatus, (counts.get(row.displayStatus) ?? 0) + 1);
  }
  const parts = [...counts.entries()].map(([status, count]) => `${count} ${status}`);
  return `${metricLabel(metric)}. ${parts.join(", ")}.`;
}

export function regionAnnouncement(metric: MetricKey, row: ViewRow): string {
  const date = row.releaseDate ? `, released ${row.releaseDate}` : "";
  return `${metricLabel(metric)}, ${row.name}, ${valueText(row)}, ${row.displayStatus}${date}.`;
}

export function traceText(row: ViewRow): string {
  const lines = [
    `${row.name}`,
    `Status: ${row.displayStatus}`,
    `Value: ${valueText(row)}`,
    `Definition: ${row.definition}`,
  ];
  if (row.reason) lines.push(`Reason: ${row.reason}`);
  if (row.sourceUnit) lines.push(`Source unit: ${row.sourceUnit}`);
  if (row.releaseDate) lines.push(`Release date: ${row.releaseDate}`);
  if (row.snapshot) lines.push(`Snapshot: ${row.snapshot}`);
  if (row.sourceURL) lines.push(`Source: ${row.sourceURL}`);
  if (row.sha256) lines.push(`SHA-256: ${row.sha256}`);
  lines.push(`Coverage: ${row.coverage}`);
  if (row.trace.length === 0) {
    lines.push("No source rows were included.");
  } else {
    lines.push("Rows:");
    for (const item of row.trace) {
      const request = item.request_id ? ` request ${item.request_id}` : "";
      lines.push(`${item.record_id}${request} ${item.technology ?? ""} ${item.quantity_mw} ${item.unit ?? "MW"} ${item.disposition}`);
    }
  }
  return lines.join("\n");
}

export function formatInteger(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

export function formatMeasured(raw: string): string {
  const trimmed = raw.trim();
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return trimmed;
  const [whole, fraction = ""] = trimmed.split(".");
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const kept = fraction.replace(/0+$/, "");
  return kept ? `${withCommas}.${kept}` : withCommas;
}

export function classifyPart(lon: number, lat: number): "conus" | "alaska" | "hawaii" {
  // Hawaii sits west of -150 and south of 25. Alaska also extends west of -129, so Hawaii is tested first.
  if (lat < 25 && lon < -150) return "hawaii";
  if (lon > 0 || lat >= 50 || lon <= -129) return "alaska";
  return "conus";
}

export function projectAlbers(lon: number, lat: number): [number, number] {
  const deg = Math.PI / 180;
  const lat1 = 29.5 * deg;
  const lat2 = 45.5 * deg;
  const lat0 = 23 * deg;
  const lon0 = -96 * deg;
  const n = 0.5 * (Math.sin(lat1) + Math.sin(lat2));
  const c = Math.cos(lat1) ** 2 + 2 * n * Math.sin(lat1);
  const rho0 = Math.sqrt(c - 2 * n * Math.sin(lat0)) / n;
  const theta = n * (lon * deg - lon0);
  const rho = Math.sqrt(c - 2 * n * Math.sin(lat * deg)) / n;
  return [rho * Math.sin(theta), rho0 - rho * Math.cos(theta)];
}

interface CapacityParts {
  south: number;
  west: number;
  midwest: number;
  northeast: number;
  release: string;
  period: string;
}

function censusCapacity(atlas: Atlas): CapacityParts | null {
  const byID = new Map(atlas.regions.map((region) => [region.region_id, region]));
  const ids = ["SOUTH", "WEST", "MIDWEST", "NORTHEAST"] as const;
  const values: number[] = [];
  let release = "";
  let period = "";
  for (const id of ids) {
    const cell = byID.get(id)?.metrics.installed_nameplate_mw;
    if (!cell || cell.status !== "available" || cell.value_mw === null) return null;
    values.push(cell.value_mw);
    release = cell.release_date ?? release;
    period = cell.reporting_period ?? period;
  }
  return {
    south: values[0],
    west: values[1],
    midwest: values[2],
    northeast: values[3],
    release,
    period,
  };
}

export function leadFinding(atlas: Atlas, provenance: Provenance = {}): LeadFinding | null {
  const capacity = censusCapacity(atlas);
  if (!capacity) return null;
  const combined = capacity.west + capacity.midwest;
  const gap = capacity.south - combined;
  if (gap <= 0) return null;
  const state = provenance.largest_state;
  const stateMW = state?.nameplate_mw ? Number(state.nameplate_mw) : NaN;
  const texasLeads = state?.code === "TX" && state.name && Number.isFinite(stateMW) && stateMW > capacity.northeast;
  const regional = `The Census South, which includes Texas, holds ${formatInteger(capacity.south)} MW — ${formatInteger(gap)} MW more than the West and Midwest combined (${formatInteger(combined)} MW).`;
  const title = texasLeads
    ? "Texas alone has more nameplate capacity than the entire Northeast."
    : `The Census South holds ${formatInteger(capacity.south)} MW of nameplate capacity.`;
  const detail = texasLeads
    ? `${formatMeasured(state?.nameplate_mw ?? "")} MW in Texas, against ${formatInteger(capacity.northeast)} MW across the nine Northeast states. ${regional}`
    : `That is ${formatInteger(gap)} MW more than the West and Midwest combined (${formatInteger(combined)} MW).`;
  const release = capacity.release || provenance.release_date || "";
  const year = capacity.period || provenance.reporting_year || "";
  return {
    kicker: `EIA-860 annual ${year} · as of ${atlas.as_of}`,
    title,
    detail,
    source: `U.S. Energy Information Administration, existing nameplate capacity, all sources, full electric power industry, reporting year ${year}, released ${release}. Atlas integers are half-up rounded regional sums. Census regions are not electrical boundaries. Headroom is unobserved.`,
  };
}

export function capacityBars(atlas: Atlas): CapacityBar[] | null {
  const capacity = censusCapacity(atlas);
  if (!capacity) return null;
  const byID = new Map(atlas.regions.map((region) => [region.region_id, region.name]));
  return [
    { regionId: "SOUTH", name: byID.get("SOUTH") ?? "South", mw: capacity.south },
    { regionId: "WEST", name: byID.get("WEST") ?? "West", mw: capacity.west },
    { regionId: "MIDWEST", name: byID.get("MIDWEST") ?? "Midwest", mw: capacity.midwest },
    { regionId: "NORTHEAST", name: byID.get("NORTHEAST") ?? "Northeast", mw: capacity.northeast },
  ].sort((a, b) => b.mw - a.mw || a.name.localeCompare(b.name));
}

export function queueNote(atlas: Atlas): string {
  const rows = viewRows(atlas, "queued_requested_mw");
  if (rows.length > 0 && rows.every((row) => row.displayStatus === "missing" && row.valueMW === null)) {
    return `Queued requested MW is missing in all ${rows.length} regions. Missing is not zero.`;
  }
  return "";
}

export function headroomNote(atlas: Atlas): string {
  const rows = viewRows(atlas, "headroom_mw");
  if (rows.length > 0 && rows.every((row) => row.displayStatus === "unobserved" && row.valueMW === null)) {
    return "Headroom is unobserved in every region. GridAtlas does not subtract the queue from installed capacity.";
  }
  return "";
}

export function boundaryNote(geo: Geo): string {
  if (geo.features.length > 0 && geo.features.every((feature) => feature.properties.synthetic === false)) {
    return "U.S. Census Bureau 2024 cartographic boundaries, public domain. Alaska and Hawaii are inset and counted in the West. These are Census regions, not electrical boundaries or infrastructure.";
  }
  return "Schematic tiles, not administrative boundaries or infrastructure.";
}

export function isGeographic(geo: Geo): boolean {
  for (const feature of geo.features) {
    for (const ring of ringsOf(feature)) {
      for (const point of ring) {
        if (Math.abs(point[0] ?? 0) > 20 || Math.abs(point[1] ?? 0) > 20) return true;
      }
    }
  }
  return false;
}

function ringsOf(feature: GeoFeature): Ring[] {
  if (feature.geometry.type === "Polygon") return feature.geometry.coordinates as PolygonCoords;
  if (feature.geometry.type === "MultiPolygon") {
    return (feature.geometry.coordinates as PolygonCoords[]).flat();
  }
  return [];
}

export interface MapInset {
  name: string;
  x: number;
  y: number;
}

export interface MapShape {
  regionId: string;
  paths: string[];
  labelX: number;
  labelY: number;
  label: string;
}

export interface MapLayout {
  viewBox: string;
  shapes: MapShape[];
  insets: MapInset[];
  fontSize: number;
}

export function layoutGeographic(geo: Geo): MapLayout {
  type Placed = { regionId: string; kind: "conus" | "alaska" | "hawaii"; rings: [number, number][][] };
  const placed: Placed[] = [];
  for (const feature of geo.features) {
    const polygons = feature.geometry.type === "MultiPolygon"
      ? feature.geometry.coordinates as PolygonCoords[]
      : [feature.geometry.coordinates as PolygonCoords];
    for (const polygon of polygons) {
      const outer = polygon[0] ?? [];
      if (outer.length === 0) continue;
      const lon = outer.reduce((sum, point) => sum + point[0], 0) / outer.length;
      const lat = outer.reduce((sum, point) => sum + point[1], 0) / outer.length;
      const kind = classifyPart(lon, lat);
      const rings = polygon.map((ring) => ring.map((point) => {
        const shifted = kind === "alaska" && point[0] > 0 ? point[0] - 360 : point[0];
        const [x, y] = projectAlbers(shifted, point[1]);
        return [x, -y] as [number, number];
      }));
      placed.push({ regionId: feature.properties.region_id, kind, rings });
    }
  }
  const box = (kind: Placed["kind"]) => {
    const points = placed.filter((item) => item.kind === kind).flatMap((item) => item.rings.flat());
    if (points.length === 0) return null;
    const xs = points.map((point) => point[0]);
    const ys = points.map((point) => point[1]);
    return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
  };
  const conus = box("conus");
  if (!conus) {
    return { viewBox: "0 0 100 100", shapes: [], insets: [], fontSize: 4 };
  }
  const width = Math.max(conus.maxX - conus.minX, 0.0001);
  const gap = width * 0.05;
  const frames: MapInset[] = [];
  const transform = new Map<Placed, (point: [number, number]) => [number, number]>();
  const identity = (point: [number, number]) => point;
  for (const item of placed) {
    if (item.kind === "conus") transform.set(item, identity);
  }
  let cursorX = conus.minX;
  const baseY = conus.maxY + gap;
  const placeInset = (kind: "alaska" | "hawaii", share: number, caption: string) => {
    const inset = box(kind);
    if (!inset) return;
    const scale = (width * share) / Math.max(inset.maxX - inset.minX, 0.0001);
    const height = (inset.maxY - inset.minY) * scale;
    const originX = cursorX;
    const originY = baseY;
    for (const item of placed) {
      if (item.kind !== kind) continue;
      transform.set(item, (point) => [
        originX + (point[0] - inset.minX) * scale,
        originY + (point[1] - inset.minY) * scale,
      ]);
    }
    frames.push({ name: caption, x: originX, y: originY + height + width * 0.028 });
    cursorX += (inset.maxX - inset.minX) * scale + gap;
    return height + width * 0.04;
  };
  const alaskaHeight = placeInset("alaska", 0.34, "Alaska") ?? 0;
  const hawaiiHeight = placeInset("hawaii", 0.16, "Hawaii") ?? 0;
  const byRegion = new Map<string, MapShape>();
  let maxX = conus.maxX;
  let maxY = conus.maxY;
  let minX = conus.minX;
  let minY = conus.minY;
  const consider = (x: number, y: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  for (const item of placed) {
    const project = transform.get(item) ?? identity;
    const shape = byRegion.get(item.regionId) ?? {
      regionId: item.regionId,
      paths: [],
      labelX: 0,
      labelY: 0,
      label: "",
    };
    for (const ring of item.rings) {
      const d = ring.map((point, index) => {
        const [x, y] = project(point);
        consider(x, y);
        return `${index === 0 ? "M" : "L"}${x.toFixed(4)},${y.toFixed(4)}`;
      }).join(" ");
      shape.paths.push(`${d} Z`);
    }
    byRegion.set(item.regionId, shape);
  }
  for (const feature of geo.features) {
    const shape = byRegion.get(feature.properties.region_id);
    if (!shape || feature.properties.label_lon === undefined || feature.properties.label_lat === undefined) continue;
    const [x, y] = projectAlbers(feature.properties.label_lon, feature.properties.label_lat);
    shape.labelX = x;
    shape.labelY = -y;
    shape.label = feature.properties.region_id;
    consider(x, -y);
  }
  const pad = width * 0.04;
  const bottom = Math.max(maxY, baseY + Math.max(alaskaHeight, hawaiiHeight));
  return {
    viewBox: `${(minX - pad).toFixed(4)} ${(minY - pad).toFixed(4)} ${(maxX - minX + pad * 2).toFixed(4)} ${(bottom - minY + pad * 2).toFixed(4)}`,
    shapes: [...byRegion.values()],
    insets: frames,
    fontSize: width * 0.03,
  };
}

function renderIntro(doc: Document, atlas: Atlas, geo: Geo): void {
  const provenance = readProvenance(doc);
  const finding = leadFinding(atlas, provenance);
  const title = doc.getElementById("title");
  const lede = doc.getElementById("lede");
  const kicker = doc.getElementById("kicker");
  const source = doc.getElementById("finding-source");
  if (finding) {
    if (kicker) kicker.textContent = finding.kicker;
    if (title) title.textContent = finding.title;
    if (lede) lede.textContent = finding.detail;
    if (source) source.textContent = finding.source;
  }
  const note = doc.getElementById("map-note");
  if (note) note.textContent = boundaryNote(geo);
  const queue = doc.getElementById("queue-note");
  if (queue) queue.textContent = queueNote(atlas);
  const headroom = doc.getElementById("headroom-note");
  if (headroom) headroom.textContent = headroomNote(atlas);
  drawBars(doc, capacityBars(atlas));
}

function readProvenance(doc: Document): Provenance {
  const node = doc.getElementById("gridatlas-provenance");
  if (!node?.textContent) return {};
  try {
    return JSON.parse(node.textContent) as Provenance;
  } catch {
    return {};
  }
}

function drawBars(doc: Document, bars: CapacityBar[] | null): void {
  const host = doc.getElementById("bars");
  if (!host) return;
  host.replaceChildren();
  if (!bars || bars.length === 0) {
    host.hidden = true;
    return;
  }
  host.hidden = false;
  const heading = doc.createElement("h2");
  heading.textContent = "Installed nameplate";
  host.appendChild(heading);
  const max = Math.max(...bars.map((bar) => bar.mw));
  for (const bar of bars) {
    const row = doc.createElement("div");
    row.className = "bar-row";
    const name = doc.createElement("span");
    name.textContent = bar.name;
    const track = doc.createElement("div");
    track.className = "bar-track";
    const fill = doc.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = `${max === 0 ? 0 : (bar.mw / max) * 100}%`;
    track.appendChild(fill);
    const value = doc.createElement("span");
    value.textContent = `${formatInteger(bar.mw)} MW`;
    row.append(name, track, value);
    host.appendChild(row);
  }
}

export function mount(doc: Document, atlas: Atlas, geo: Geo, summary: string): void {
  renderIntro(doc, atlas, geo);
  const limits = doc.getElementById("limits");
  if (limits) {
    for (const line of atlas.limitations) {
      const item = doc.createElement("li");
      item.textContent = line;
      limits.appendChild(item);
    }
  }
  const live = doc.getElementById("live");
  const body = doc.getElementById("table-body");
  const trace = doc.getElementById("trace");
  const map = doc.getElementById("map");
  const caption = doc.getElementById("table-caption");
  let metric: MetricKey = "installed_nameplate_mw";
  let selected = atlas.regions.find((region) => region.region_id === "SOUTH")?.region_id
    ?? atlas.regions[0]?.region_id
    ?? "";

  const draw = (focusTarget: "map" | "table" | "none" = "none") => {
    const rows = viewRows(atlas, metric);
    if (caption) caption.textContent = `${metricLabel(metric)} as of ${atlas.as_of}. Other metrics stay in the export.`;
    if (live) live.textContent = announcement(metric, rows);
    drawTable(doc, body, rows, selected, (regionId) => {
      selected = regionId;
      draw("table");
      const row = rows.find((item) => item.regionId === regionId);
      if (live && row) live.textContent = regionAnnouncement(metric, row);
    });
    drawMap(doc, map, geo, rows, selected, (regionId) => {
      selected = regionId;
      draw("map");
      const row = rows.find((item) => item.regionId === regionId);
      if (live && row) live.textContent = regionAnnouncement(metric, row);
    });
    const current = rows.find((item) => item.regionId === selected) ?? rows[0];
    if (trace && current) trace.textContent = traceText(current);
    if (focusTarget === "table") {
      body?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
    }
    if (focusTarget === "map") {
      map?.querySelector<SVGElement>('[aria-pressed="true"]')?.focus();
    }
  };

  doc.querySelectorAll<HTMLInputElement>('input[name="metric"]').forEach((input) => {
    input.addEventListener("change", () => {
      if (input.checked && isMetric(input.value)) {
        metric = input.value;
        draw();
      }
    });
  });
  const csvButton = doc.getElementById("dl-csv");
  csvButton?.addEventListener("click", () => download("gridatlas.csv", csvText(atlas), "text/csv"));
  const jsonButton = doc.getElementById("dl-json");
  const mdButton = doc.getElementById("dl-md");
  jsonButton?.addEventListener("click", () => download("atlas.json", JSON.stringify(atlas, null, 2), "application/json"));
  mdButton?.addEventListener("click", () => download("summary.md", summary, "text/markdown"));
  draw();
}

function isMetric(value: string): value is MetricKey {
  return value === "installed_nameplate_mw" || value === "queued_requested_mw" || value === "headroom_mw";
}

function drawTable(
  doc: Document,
  body: HTMLElement | null,
  rows: ViewRow[],
  selected: string,
  onSelect: (regionId: string) => void,
): void {
  if (!body) return;
  body.replaceChildren();
  for (const row of rows) {
    const tr = doc.createElement("tr");
    tr.tabIndex = 0;
    tr.setAttribute("aria-selected", row.regionId === selected ? "true" : "false");
    const name = doc.createElement("th");
    name.scope = "row";
    name.textContent = row.name;
    const status = doc.createElement("td");
    const badge = doc.createElement("span");
    badge.className = `badge status-${row.displayStatus}`;
    badge.textContent = row.displayStatus;
    status.appendChild(badge);
    const value = doc.createElement("td");
    value.className = "num";
    value.textContent = valueText(row);
    const date = doc.createElement("td");
    date.textContent = row.releaseDate || "—";
    const coverage = doc.createElement("td");
    coverage.textContent = row.coverage;
    tr.append(name, status, value, date, coverage);
    const select = () => onSelect(row.regionId);
    tr.addEventListener("click", select);
    tr.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select();
      }
    });
    body.appendChild(tr);
  }
}

function drawMap(
  doc: Document,
  host: HTMLElement | null,
  geo: Geo,
  rows: ViewRow[],
  selected: string,
  onSelect: (regionId: string) => void,
): void {
  if (!host) return;
  host.replaceChildren();
  if (isGeographic(geo)) drawGeographic(doc, host, geo, rows, selected, onSelect);
  else drawSchematic(doc, host, geo, rows, selected, onSelect);
}

function drawSchematic(
  doc: Document,
  host: HTMLElement,
  geo: Geo,
  rows: ViewRow[],
  selected: string,
  onSelect: (regionId: string) => void,
): void {
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "-0.2 -0.2 3.4 3.4");
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", "Schematic region tiles");
  const byID = new Map(rows.map((row) => [row.regionId, row]));
  for (const feature of geo.features) {
    const row = byID.get(feature.properties.region_id);
    if (!row || feature.geometry.type !== "Polygon") continue;
    const ring = (feature.geometry.coordinates as PolygonCoords)[0] ?? [];
    const d = ring.map((point, index) => {
      const x = point[0];
      const y = 3 - point[1];
      return `${index === 0 ? "M" : "L"}${x},${y}`;
    }).join(" ");
    const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", `${d} Z`);
    path.setAttribute("tabindex", "0");
    path.setAttribute("role", "button");
    path.setAttribute("aria-pressed", row.regionId === selected ? "true" : "false");
    path.setAttribute("aria-label", `${row.name}, ${row.displayStatus}, ${valueText(row)}`);
    paintRegion(path, row, selected, "0.08", "0.03", "0.08 0.05");
    const select = () => onSelect(row.regionId);
    path.addEventListener("click", select);
    path.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select();
      }
    });
    svg.appendChild(path);
    const label = doc.createElementNS("http://www.w3.org/2000/svg", "text");
    const xs = ring.map((point) => point[0]);
    const ys = ring.map((point) => 3 - point[1]);
    label.setAttribute("x", String(average(xs)));
    label.setAttribute("y", String(average(ys) + 0.06));
    label.setAttribute("pointer-events", "none");
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("font-size", "0.13");
    label.textContent = `${row.regionId} ${row.displayStatus}`;
    svg.appendChild(label);
  }
  host.appendChild(svg);
}

function drawGeographic(
  doc: Document,
  host: HTMLElement,
  geo: Geo,
  rows: ViewRow[],
  selected: string,
  onSelect: (regionId: string) => void,
): void {
  const layout = layoutGeographic(geo);
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", layout.viewBox);
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", "U.S. Census regions");
  const byID = new Map(rows.map((row) => [row.regionId, row]));
  const stroke = layout.fontSize * 0.045;
  for (const shape of layout.shapes) {
    const row = byID.get(shape.regionId);
    if (!row) continue;
    const group = doc.createElementNS("http://www.w3.org/2000/svg", "g");
    group.setAttribute("tabindex", "0");
    group.setAttribute("role", "button");
    group.setAttribute("aria-pressed", row.regionId === selected ? "true" : "false");
    group.setAttribute("aria-label", `${row.name}, ${row.displayStatus}, ${valueText(row)}`);
    const select = () => onSelect(row.regionId);
    group.addEventListener("click", select);
    group.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select();
      }
    });
    for (const d of shape.paths) {
      const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      paintRegion(path, row, selected, String(stroke * 2.4), String(stroke), `${stroke} ${stroke * 0.7}`);
      group.appendChild(path);
    }
    svg.appendChild(group);
    if (!shape.label) continue;
    const label = doc.createElementNS("http://www.w3.org/2000/svg", "text");
    label.setAttribute("x", String(shape.labelX));
    label.setAttribute("y", String(shape.labelY));
    label.setAttribute("pointer-events", "none");
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("font-size", String(layout.fontSize));
    label.setAttribute("fill", "#1b1914");
    label.setAttribute("stroke", "#f7f4ee");
    label.setAttribute("stroke-width", String(layout.fontSize * 0.18));
    label.setAttribute("paint-order", "stroke");
    const name = doc.createElementNS("http://www.w3.org/2000/svg", "tspan");
    name.setAttribute("x", String(shape.labelX));
    name.textContent = row.name;
    const value = doc.createElementNS("http://www.w3.org/2000/svg", "tspan");
    value.setAttribute("x", String(shape.labelX));
    value.setAttribute("dy", "1.25em");
    value.textContent = valueText(row);
    label.append(name, value);
    svg.appendChild(label);
  }
  for (const inset of layout.insets) {
    const caption = doc.createElementNS("http://www.w3.org/2000/svg", "text");
    caption.setAttribute("x", String(inset.x));
    caption.setAttribute("y", String(inset.y));
    caption.setAttribute("font-size", String(layout.fontSize * 0.72));
    caption.setAttribute("fill", "#5c564c");
    caption.setAttribute("pointer-events", "none");
    caption.textContent = inset.name;
    svg.appendChild(caption);
  }
  host.appendChild(svg);
}

function paintRegion(path: SVGPathElement, row: ViewRow, selected: string, selectedWidth: string, idleWidth: string, dash: string): void {
  path.setAttribute("fill", fillFor(row.displayStatus));
  path.setAttribute("stroke", row.regionId === selected ? "#0b3a4a" : "#1b1914");
  path.setAttribute("stroke-width", row.regionId === selected ? selectedWidth : idleWidth);
  path.setAttribute("stroke-linejoin", "round");
  const open = row.displayStatus === "unobserved" || row.displayStatus === "missing" || row.displayStatus === "unknown";
  path.setAttribute("stroke-dasharray", open ? dash : "");
}

function fillFor(status: string): string {
  switch (status) {
    case "available": return "#d7efe6";
    case "stale": return "#f8e7c4";
    case "incompatible": return "#f8d6d6";
    case "unobserved": return "#e4ebf5";
    default: return "#e6e8eb";
  }
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function csvText(atlas: Atlas): string {
  const metrics: MetricKey[] = ["installed_nameplate_mw", "queued_requested_mw", "headroom_mw"];
  const esc = (value: string | number | null) => {
    const plain = String(value ?? "");
    const safe = /^[=+@\-\t\r]/.test(plain) ? "'" + plain : plain;
    return '"' + safe.replace(/"/g, '""') + '"';
  };
  const lines = [["as_of", "region_id", "metric", "status", "value_mw", "release_date", "source_url", "snapshot_sha256"].map(esc).join(",")];
  for (const metric of metrics) {
    for (const row of viewRows(atlas, metric)) {
      lines.push([atlas.as_of, row.regionId, metric, row.displayStatus, row.valueMW, row.releaseDate, row.sourceURL, row.sha256].map(esc).join(","));
    }
  }
  return lines.join("\r\n") + "\r\n";
}

function download(filename: string, text: string, type: string): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function boot(): void {
  if (typeof document === "undefined") return;
  const atlasNode = document.getElementById("gridatlas-atlas");
  const geoNode = document.getElementById("gridatlas-geo");
  const summaryNode = document.getElementById("gridatlas-summary");
  if (!atlasNode?.textContent || !geoNode?.textContent || !summaryNode?.textContent) return;
  const atlas = JSON.parse(atlasNode.textContent) as Atlas;
  const geo = JSON.parse(geoNode.textContent) as Geo;
  const summary = JSON.parse(summaryNode.textContent) as string;
  mount(document, atlas, geo, summary);
}

boot();
