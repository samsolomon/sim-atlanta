import { deeringEdgeStart, deeringThrough, exitMain, exitRamp } from '../../../pipeline/prototypes/highway-four/deering';
import { pointInRing, segDist, type P2 } from '../vignette/geom';
import { PlacementIndex } from '../vignette/spatial';
import { PAL } from '../vignette/world';
import { ONTO_STREET } from './ramp-decks';
import { roadWidth, type TerrainCity } from './transport-data';
import {
  alongOn,
  gores,
  matchRibbon,
  mix,
  paintedSection,
  ribbons,
  sectionAt,
  stripePoint,
  type Ribbon,
  type Section,
} from './connector-corridor';
import { connectorLanes, connectorPoint } from './connector-lanes';

// 16 m cells: a lane quad is about 8 m long, and the deck parapet probes ask thousands of points a
// board (64 m cells handed each probe every quad in a 64 m square).
const bands = new PlacementIndex<{ ring: P2[]; ribbon: Ribbon; minX: number; maxX: number; minZ: number; maxZ: number }>(16); // BAND_CELL_M
for (const r of ribbons) {
  for (let i = 1; i < r.rows.length; i++) {
    const a = r.rows[i - 1],
      b = r.rows[i];
    const ring = [a.inner, b.inner, b.outer, a.outer];
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    bands.add({ ring, ribbon: r, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }, ring, 4); // BAND_PAD_M
  }
}
/** Lane quads that can lie within `reach` of (x, z): the point's own cell holds every quad within
 * BAND_PAD_M; a larger reach (a deck's half width plus its probes) gathers every cell it touches. */
const BAND_CELL_M = 16, BAND_PAD_M = 4;
type Band = { ring: P2[]; ribbon: Ribbon; minX: number; maxX: number; minZ: number; maxZ: number };
function bandsNear(x: number, z: number, reach: number): readonly Band[] {
  if (reach <= BAND_PAD_M) return bands.at(x, z);
  const out = new Set<Band>();
  for (let cx = Math.floor((x - reach) / BAND_CELL_M); cx <= Math.floor((x + reach) / BAND_CELL_M); cx++)
    for (let cz = Math.floor((z - reach) / BAND_CELL_M); cz <= Math.floor((z + reach) / BAND_CELL_M); cz++)
      for (const b of bands.at(cx * BAND_CELL_M, cz * BAND_CELL_M)) out.add(b);
  return [...out];
}
/** The Connector ribbons whose rendered lanes hold (x, z), within the margin. */
export function connectorLanesAt(x: number, z: number, margin = 0, except?: ReadonlySet<Ribbon>) {
  const reach = Math.max(margin, 0) + 1e-6, out = new Set<Ribbon>();
  for (const { ring, ribbon, minX, maxX, minZ, maxZ } of bandsNear(x, z, reach)) {
    if (out.has(ribbon) || except?.has(ribbon)) continue;
    if (x < minX - reach || x > maxX + reach || z < minZ - reach || z > maxZ + reach) continue;
    if (pointInRing(x, z, ring) || (margin > 0 && ring.some((a, i) => segDist(x, z, a, ring[(i + 1) % 4]) < margin))) out.add(ribbon);
  }
  return out;
}
/** Whether some Connector ribbon whose rendered lanes hold (x, z), within the margin, passes `test`:
 * connectorLanesAt without building the set, stopping at the first that passes (the deck parapet
 * probes ask this nine times a segment). */
export function someConnectorLane(x: number, z: number, margin: number, except: ReadonlySet<Ribbon> | undefined, test: (r: Ribbon) => boolean) {
  const reach = Math.max(margin, 0) + 1e-6;
  let tried: Ribbon[] | undefined;
  for (const { ring, ribbon, minX, maxX, minZ, maxZ } of bandsNear(x, z, reach)) {
    if (except?.has(ribbon) || tried?.includes(ribbon)) continue;
    if (x < minX - reach || x > maxX + reach || z < minZ - reach || z > maxZ + reach) continue;
    if (!(pointInRing(x, z, ring) || (margin > 0 && ring.some((a, i) => segDist(x, z, a, ring[(i + 1) % 4]) < margin)))) continue;
    if (test(ribbon)) return true;
    (tried ??= []).push(ribbon);
  }
  return false;
}
/** Whether (x, z) lies on a rendered Connector lane. `except` ignores a deck's own ribbons,
 * so a flyover can ask only about the lanes that pass beneath it. */
export function inConnectorLanes(x: number, z: number, margin = 0, except?: ReadonlySet<Ribbon>) {
  // A cell holds many lane quads; a point farther than the margin from a quad's box is
  // neither inside it nor that near an edge.
  const reach = Math.max(margin, 0) + 1e-6;
  return bandsNear(x, z, reach)
    .some(
      ({ ring, ribbon, minX, maxX, minZ, maxZ }) =>
        x >= minX - reach && x <= maxX + reach && z >= minZ - reach && z <= maxZ + reach &&
        !except?.has(ribbon) &&
        (pointInRing(x, z, ring) ||
          (margin > 0 && ring.some((a, i) => segDist(x, z, a, ring[(i + 1) % 4]) < margin))),
    );
}

function path(ctx: CanvasRenderingContext2D, pts: P2[]) {
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (const p of pts.slice(1)) ctx.lineTo(...p);
}

export function isConnectorCity(city: TerrainCity) {
  return (
    'name' in city &&
    [
      'downtown',
      'king-memorial',
      'sweet-auburn',
      'north-band',
      'midtown-south',
      'midtown-central',
      'midtown-upper',
      'brookwood-south',
      'brookwood-station',
      'north-corner',
      'south-band',
      'south-corner',
      // Row 1 of the south band (I-20): the same Connector surfaces, shoulders, tapers and gores.
      'summerhill-north', 'east-s11', 'east-s10',
    ].includes(String(city.name))
  );
}

type Road = { cls: string; sub?: string | null; pts: P2[] };
export function surveyedRoad(road: Road) {
  return (
    road.cls === 'motorway' &&
    road.pts.length > 1 &&
    !!matchRibbon(road.pts[0], road.pts[1], road.sub === 'link')
  );
}

// Dedicated mesh owners draw the two bridge chains. On the private r16 row only
// these adjacent ground ways use the same signed sections as ConnectorTraffic.
const eastGround = new Set([369529886, 187141934, 38981774, 1020867018, 38983363, 306143022, 9238434, 38981773]);

export function eastGroundRoad(city: TerrainCity, road: Road) {
  return 'name' in city && city.name === 'r16' && road.cls === 'motorway' && road.pts.length > 1 &&
    eastGround.has(matchRibbon(road.pts[0], road.pts[1], road.sub==='link')?.id ?? -1);
}

/** How far past a street deck's edge its approach fill lies on the ground texture. */
export const DECK_APPROACH_REACH_M = 3;
// Only links that end at street grade share the deck's approach fill.
// Other links and the through lanes need their paint under the bridge.
const ontoStreet = (r: Ribbon) => r.link && ONTO_STREET.includes(r.id);
export function offStreetDecks(city: TerrainCity, strips: { r: Ribbon; rows: Section[] }[]) {
  if (!strips.some(({ r }) => ontoStreet(r))) return strips;
  const decks = (city.terrainTransport?.roads ?? []).filter(r => r.kind === 'bridge' && r.cls !== 'motorway' && !['footway', 'path', 'steps', 'pedestrian', 'cycleway'].includes(r.cls) && r.pts.length > 1)
    .map(r => ({ pts: r.pts, reach: roadWidth(r) / 2 + DECK_APPROACH_REACH_M }));
  if (!decks.length) return strips;
  const on = (row: Section) => {
    const x = (row.inner[0] + row.outer[0]) / 2, z = (row.inner[1] + row.outer[1]) / 2;
    return decks.some(({ pts, reach }) => pts.some((q, i) => i > 0 && segDist(x, z, pts[i - 1], q) < reach));
  };
  return strips.flatMap(strip => {
    const { r, rows } = strip;
    if (!ontoStreet(r)) return [strip];
    const out: { r: Ribbon; rows: Section[] }[] = [];
    let run: Section[] = [];
    for (const row of rows) {
      if (on(row)) { if (run.length > 1) out.push({ r, rows: run }); run = []; } else run.push(row);
    }
    if (run.length > 1) out.push({ r, rows: run });
    return out;
  });
}

function groundStrips(city: TerrainCity) {
  const covered = new Map<Ribbon, [number, number][]>();
  for (const part of city.terrainTransport?.roads ?? []) {
    if (part.kind !== 'bridge' || part.cls !== 'motorway') continue;
    for (let i = 1; i < part.pts.length; i++) {
      const a = part.pts[i - 1],
        b = part.pts[i];
      const r = matchRibbon(a, b, part.sub === 'link');
      if (!r || r.kind !== 'ground') continue;
      const ranges = covered.get(r) ?? [];
      ranges.push([alongOn(r, a).s, alongOn(r, b).s]);
      covered.set(r, ranges);
    }
  }
  const box = city.bounds,
    strips: { r: Ribbon; rows: Section[] }[] = [];
  for (const r of ribbons) {
    if (
      r.kind !== 'ground' ||
      !r.rows.some(
        (row) =>
          row.inner[0] > box.minX - 38 &&
          row.inner[0] < box.maxX + 38 &&
          row.inner[1] > box.minZ - 38 &&
          row.inner[1] < box.maxZ + 38,
      )
    )
      continue;
    const intervals = covered.get(r);
    if (!intervals) {
      strips.push({ r, rows: r.rows });
      continue;
    }
    const add = (a: number, b: number) => {
      if (b - a > 0.05)
        strips.push({
          r,
          rows: [sectionAt(r, a), ...r.rows.filter((p) => p.s > a && p.s < b), sectionAt(r, b)],
        });
    };
    let end = 0;
    for (const [a, b] of intervals.sort((a, b) => a[0] - b[0])) {
      add(end, a);
      end = Math.max(end, b);
    }
    add(end, r.line.length);
  }
  return offStreetDecks(city, strips);
}

// Historic shoulder infill for the ground texture. The raised concrete divider is
// paired separately from the directed carriageway edges in freeway-median.ts.
const oppositeEdge = new PlacementIndex<[P2, P2]>();
for (const r of ribbons)
  if (!r.link && r.direction === 'southbound' && r.kind === 'ground') {
    for (let i = 1; i < r.rows.length; i++) {
      const seg: [P2, P2] = [r.rows[i - 1].inner, r.rows[i].inner];
      oppositeEdge.add(seg, seg, 12);
    }
  }
function medianAt(p: P2) {
  let nearest: P2 | undefined,
    // I-20 at Cherokee exceeds 10 m between inside stripes on both sides of
    // the board cut. Match the raised divider's pairing distance here.
    distance = p[0] >= 1770 && p[0] <= 2300 && p[1] > 1160 && p[1] < 1170 ? 12 : 10;
  for (const [a, b] of oppositeEdge.at(...p)) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const t = Math.max(
      0,
      Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)),
    );
    const q = mix(a, b, t),
      d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < distance) {
      distance = d;
      nearest = q;
    }
  }
  return nearest;
}

function medianShoulderPaint(city: TerrainCity, strips: ReturnType<typeof groundStrips>) {
  const runs: Section[][] = [];
  if (!isConnectorCity(city)) return runs;
  for (const {r,rows} of strips) {
    if (r.link || r.direction !== 'northbound') continue;
    let run: Section[] | undefined;
    for (const row of rows) {
      const opposite = medianAt(row.inner);
      const middle = opposite && mix(row.inner,opposite,.5);
      // The median may carry an independently mapped exit or entrance.
      if (!opposite || !middle || inConnectorLanes(...middle,.6)) { run=undefined; continue; }
      if (!run) { run=[]; runs.push(run); }
      run.push({s:row.s,inner:row.inner,outer:opposite});
    }
  }
  return runs.filter(rows=>rows.length>1);
}

/** Dev and tests: the strips paintConnector filled on each board, by board name (road-lint.ts). */
export const paintedStrips = new Map<string, { r: Ribbon; rows: Section[] }[]>();
/** Dev and tests: the merge and diverge joints whose gore was painted on each board. */
export const paintedGores = new Map<string, Set<string>>();

/** Consecutive runs of rows that share one edge treatment; each run starts at the row before it. */
function edgeRuns(rows: Section[], side: 'inner' | 'outer') {
  const runs: { kind: 'solid' | 'dash' | 'none'; rows: Section[] }[] = [];
  rows.forEach((row, i) => {
    const kind = row.joined?.[side] ?? 'solid';
    const last = runs.at(-1);
    if (last?.kind === kind) last.rows.push(row);
    else runs.push({ kind, rows: i ? [rows[i - 1], row] : [row] });
  });
  return runs.filter(r => r.rows.length > 1);
}

export function paintConnector(ctx: CanvasRenderingContext2D, city: TerrainCity, texelM: number, nativeHigh = false) {
  const east = 'name' in city && city.name === 'r16';
  if (!isConnectorCity(city) && !east) return;
  const box = city.bounds;
  const visible = groundStrips(city).filter(({r}) => !east || eastGround.has(r.id));
  // What is drawn: a section's part under a sibling that owns the surface is left to it.
  if (import.meta.env.DEV) paintedStrips.set(String((city as { name?: string }).name), visible.map(({ r, rows }) => ({ r, rows: rows.map(paintedSection) })));
  // Beyond a lane taper's widened edges the shoulder stays its own width: metres, not a share of
  // the widened section (travel = the ribbon's own lanes; Codex round 2).
  function at(r: Section, f: number, travel?: number) {
    if (!travel || !r.lanes || (f >= 0 && f <= 1)) return stripePoint(r, f);
    const w = Math.hypot(r.outer[0] - r.inner[0], r.outer[1] - r.inner[1]) || 1;
    const ux = (r.outer[0] - r.inner[0]) / w, uz = (r.outer[1] - r.inner[1]) / w;
    const beyond = (f < 0 ? f : f - 1) * travel, from = f < 0 ? r.inner : r.outer;
    return [from[0] + ux * beyond, from[1] + uz * beyond] as P2;
  }
  function fill(rows: Section[], left: number, right: number, color: string, travel?: number) {
    path(ctx, [
      ...rows.map((r) => at(r, left, travel)),
      ...rows.map((r) => at(r, right, travel)).reverse(),
    ]);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  // Keep native High's fine line art. On the other east maps a minimum
  // footprint keeps a stripe sampled, but should not add extra paint.
  const coverage = !nativeHigh && (east || ('name' in city && (city.name === 'east-s10' || city.name === 'east-s11')));
  // Blend only the last approach on each adjoining board. I-20 enters
  // East S11 heading east, while the Connector enters R16 heading north.
  const approach = !nativeHigh && 'name' in city ? city.name : undefined;
  const alpha = ctx.globalAlpha;
  function marking(width: number, pixels: number, color: string) {
    const drawn = Math.max(width, texelM * pixels);
    ctx.lineWidth = drawn;
    const opacity = Math.min(1, width / drawn);
    if (coverage) ctx.globalAlpha = alpha * opacity;
    if (opacity < 1 && (approach === 'summerhill-north' || approach === 'brookwood-station')) {
      const fade = approach === 'summerhill-north'
        ? ctx.createLinearGradient(box.maxX - 200, 0, box.maxX - 40, 0)
        : ctx.createLinearGradient(0, box.minZ + 200, 0, box.minZ + 40);
      fade.addColorStop(0, color);
      fade.addColorStop(1, color + Math.round(255 * opacity).toString(16).padStart(2, '0'));
      ctx.strokeStyle = fade;
    } else ctx.strokeStyle = color;
  }
  const exitOrigin = ribbons.find(r => r.id === deeringThrough)!.line.length;
  function stroke(rows: Section[], i: number, n: number, edge: boolean, color: string, phase = 0) {
    path(
      ctx,
      rows.map((r) => stripePoint(r, i / n)),
    );
    marking(edge ? .35 : .24, edge ? .85 : .65, color);
    ctx.setLineDash(edge ? [] : [3, 9]);
    ctx.lineDashOffset = phase + (east || phase ? rows[0].s : 0);
    ctx.stroke();
  }
  /** A dashed lane line at a per-row position (fraction across), drawn over the rows that have one. */
  function strokeAt(rows: Section[], at: (row: Section) => number | null) {
    let run: P2[] = [];
    const flush = () => {
      if (run.length > 1) { path(ctx, run); marking(.24, .65, PAL.lineWhite); ctx.setLineDash([3, 9]); ctx.lineDashOffset = 0; ctx.stroke(); }
      run = [];
    };
    for (const row of rows) { const f = at(row); if (f === null) flush(); else run.push(stripePoint(row, f)); }
    flush();
  }
  ctx.save();
  // Paint shoulders first so a joining pavement always owns its travel surface.
  for (const rows of medianShoulderPaint(city, visible)) {
    fill(rows,0,1,'#66666c');
    fill(rows,.44,.56,'#aaa596');
  }
  for (const { r, rows } of visible) {
    const w = 3.55 * r.lanes;
    fill(rows.map(paintedSection), -(r.link ? 0.6 : 2.2) / w, 1 + (r.link ? 0.8 : 2.8) / w, '#66666c', w);
  }
  for (const { rows } of visible) fill(rows.map(paintedSection), 0, 1, PAL.asphaltHwy);
  for (const { r, rows } of visible)
    for (let i = 0; i <= r.lanes; i++) {
      const start = deeringEdgeStart(r.id,i,r.lanes);
      const painted = start ? rows.filter(row=>row.s>=start) : rows;
      if (painted.length<2) continue;
      const phase = r.id === exitMain || r.id === exitRamp ? exitOrigin : 0;
      const edge = i === 0 ? 'inner' : i === r.lanes ? 'outer' : null;
      if (!edge) {
        // A lane line under a sibling that owns the surface (a shared option lane) is the
        // owner's to draw: stroke only the runs clear of the covered part.
        const clear = (row: Section) => {
          const w = Math.hypot(row.outer[0] - row.inner[0], row.outer[1] - row.inner[1]), at = w * i / r.lanes;
          return at > (row.covered?.inner ?? 0) + 0.3 * Math.sign(row.covered?.inner ?? 0) && w - at > (row.covered?.outer ?? 0) + 0.3 * Math.sign(row.covered?.outer ?? 0);
        };
        let run: Section[] = [];
        // Through a lane taper the existing lanes keep their own width: their dividers follow the
        // section before widening, so they meet the continuation's dividers at the joint.
        for (const row0 of painted) { const row = row0.lanes ? { ...row0, ...row0.lanes } : row0; if (clear(row)) run.push(row); else { if (run.length > 1) stroke(run, i, r.lanes, false, PAL.lineWhite, phase); run = []; } }
        if (run.length > 1) stroke(run, i, r.lanes, false, PAL.lineWhite, phase);
        continue;
      }
      // Where a merge or diverge shares this edge with a sibling, the owner draws one dashed
      // lane line and the other branch draws nothing (connector-corridor, one surface owner).
      for (const run of edgeRuns(painted, edge)) {
        if (run.kind === 'none') continue;
        if (run.kind === 'dash') stroke(run.rows, i, r.lanes, false, PAL.lineWhite, phase);
        else stroke(run.rows, i, r.lanes, true, i === 0 && !r.link ? '#dfba6d' : PAL.lineWhite, phase);
      }
    }
  // Lane tapers (connector-corridor TAPER_M): an edge add's lane line runs straight from the edge
  // that opens; a split's lane line starts in the middle once there is room for two lanes.
  for (const { rows } of visible) {
    if (!rows.some(r => r.added)) continue;
    const width = (r: Section) => Math.hypot(r.outer[0] - r.inner[0], r.outer[1] - r.inner[1]);
    // An edge add of k lanes opens k lines: from the old edge, one per added lane across the opening.
    const k = Math.max(1, ...rows.map(r => r.added?.k ?? 1));
    for (let j = 0; j < k; j++) strokeAt(rows, row => {
      const a = row.added;
      if (!a) return null;
      if (a.split) return j === 0 && width(row) >= 6 ? 0.5 : null;
      const m = a.outer ?? a.inner ?? 0;
      const at = m * (1 - j / k);
      if (at < 0.3) return null;
      return a.outer !== undefined ? 1 - at / width(row) : at / width(row);
    });
  }
  // Gores: chevrons in the wedge where a merge or diverge's edges part, up to a lane apart.
  const onBoard = new Set(visible.map(v => v.r));
  const painted = new Set<string>();
  for (const g of gores) {
    if (g.left.kind !== 'ground' || g.right.kind !== 'ground' || !onBoard.has(g.left) || !onBoard.has(g.right)) continue;
    if (!g.ring.some(([x, z]) => x > box.minX - 38 && x < box.maxX + 38 && z > box.minZ - 38 && z < box.maxZ + 38)) continue;
    painted.add(g.joint);
    const half = g.ring.length / 2, a = g.ring[0], b = g.ring[half - 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d: P2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    ctx.save();
    path(ctx, g.ring);
    ctx.closePath();
    ctx.clip();
    marking(.45, .85, PAL.lineWhite);
    ctx.setLineDash([]);
    // Bars at 45 degrees to the wedge's axis, every 4 m.
    const bar: P2 = [(d[0] - d[1]) * Math.SQRT1_2, (d[1] + d[0]) * Math.SQRT1_2];
    for (let s = -8; s < len + 8; s += 4) {
      const c: P2 = [a[0] + d[0] * s, a[1] + d[1] * s];
      ctx.beginPath();
      ctx.moveTo(c[0] - bar[0] * 12, c[1] - bar[1] * 12);
      ctx.lineTo(c[0] + bar[0] * 12, c[1] + bar[1] * 12);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (import.meta.env.DEV) paintedGores.set(String((city as { name?: string }).name), painted);
  // Through the rail crossing two branches temporarily occupy adjoining lanes.
  // Redraw this measured continuous surface and the narrow concrete divider over
  // the overlapping link shoulders. Its eight stripes are shared with traffic.
  if (box.minX < 850 && box.maxX > 650 && box.minZ < 610 && box.maxZ > 460) {
    for (const dir of ['southbound', 'northbound'] as const) {
      const rows = [-76, 77].map((s) => {
        const edges = connectorLanes(dir, s)!.edges;
        return { s, inner: edges[0], outer: edges[7] };
      });
      fill(rows, 0, 1, PAL.asphaltHwy);
      for (let i = 0; i <= 7; i++)
        stroke(rows, i, 7, i === 0 || i === 7, i === 0 ? '#dfba6d' : PAL.lineWhite);
    }
    const median = [
      [-76, -13.2],
      [77, -6.2],
    ].map(([s, u]) => ({
      s,
      inner: connectorPoint(s, u - 0.35),
      outer: connectorPoint(s, u + 0.35),
    }));
    fill(median, 0, 1, '#a9a394');
  }
  ctx.restore();
}
