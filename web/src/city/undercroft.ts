/**
 * The Gulch undercroft: downtown's freight mains run under decks on columns, not through
 * tunnels. Georgia International Plaza (on the Red Deck garage), the Gulch parking decks, The
 * CTR and Underground Atlanta's street deck all stand over the CSX and Norfolk Southern tracks.
 * Overture tags those stretches `is_tunnel`, the transport bake drops them, and City used to draw
 * the track ending on grass at every deck edge. Here each covered span (fixtures/undercroft-rail
 * .json, from pipeline/scripts/undercroft_rail.py) is drawn as an open undercroft:
 *
 * - the track, continuous through it, on an illustrative bed graded straight between the two
 *   drawn mouths (the transport draws it with the rest of the freight, so trains run under);
 * - a dark floor under the deck, with a retaining wall where the ground beside it stands higher
 *   and a skirt where it falls away;
 * - the deck: its soffit 7 m over the bed (AREMA's 23 ft freight clearance), columns on both
 *   sides, and a slab with fascias. Where the drawn ground already stands that high over the
 *   track (The CTR, Five Points) the ground is the deck top and a terrain slot opens the void;
 *   elsewhere the slab is drawn at that height;
 * - garages standing on the track at grade (the Gulch deck, 90 Central Ave) are redrawn as a
 *   slab over a grid of columns, so the track is seen running under them.
 *
 * Positions come from the mapped track and the lidar. Clearance, column bays, slab depth and the
 * garages' column grids are estimates (docs/undercroft.md). Structure heights are illustrative.
 */
import * as THREE from 'three';
import type { GroundGrid } from '../terrain/grid';
import type { OpenSlot } from '../terrain/openings';
import type { TransportRun } from '../terrain/transport-data';
import { Builder, Line, pointInRing, segDist, type P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import fixture from './fixtures/undercroft-rail.json';

type Span = { source: string; between: [number, number]; minRadius: number | null; pts: P2[] };
export const COVERED_SPANS = fixture as unknown as Span[];

export type DeckKind = 'terrain' | 'level';

export interface UndercroftSpec {
  id: string;
  name: string;
  /** First point of each fixture span under this deck (scene metres, 1 m tolerance). */
  spans: P2[];
  /** `terrain`: the drawn ground over the track is the deck top. `level`: draw the slab. */
  deck: DeckKind;
  /** Building ids standing on the track at grade, redrawn as a slab on a column grid. */
  garages?: string[];
  /** Column bay along the track, metres (estimated). */
  bay: number;
  /** What the deck is, from the imagery and tags (docs/undercroft.md). */
  evidence: string;
}

export const UNDERCROFTS: UndercroftSpec[] = [
  {
    id: 'ns-plaza', name: 'Norfolk Southern under Georgia International Plaza',
    spans: [[-571.21, -532.16], [-566.52, -307.01], [-562.87, -531.79]], deck: 'level', bay: 9,
    evidence: 'Three NS mains in an open cut pass under the GWCC concourse and the plaza, which sits on the Red Deck garage (OSM 40741534, 471970103/4 tunnel=yes layer=-1).',
  },
  {
    id: 'csx-ctr', name: 'CSX under Centennial Olympic Park Dr, the Omni and The CTR',
    spans: [[-367.67, -592.35]], deck: 'terrain', bay: 8,
    evidence: 'The main runs in a slot between garages into a dark opening under the Omni and The CTR (OSM 9254104 tunnel=yes layer=-1); 8 m of measured ground over it.',
  },
  {
    id: 'csx-gulch', name: 'CSX under the Gulch parking deck',
    spans: [[-251.04, -288.07]], deck: 'level', bay: 9, garages: ['3fefef86-e043-48c9-950f-bc88743e1d75'],
    evidence: 'The main passes at grade under the Gulch deck and its ramps (OSM 1051329139 tunnel=yes; 586620626, 1047000885 bridge driveways over it).',
  },
  {
    id: 'csx-five-points', name: 'CSX under Underground Atlanta and Five Points',
    spans: [[9.68, -40.76]], deck: 'terrain', bay: 8,
    evidence: 'The railroad gulch under the 1920s viaduct streets; Underground Atlanta is the old street level beneath them (OSM 54032238 tunnel=yes layer=-1); 9 m of measured ground.',
  },
  {
    id: 'csx-courtland', name: 'CSX under the 90 Central Ave garage and Courtland St',
    spans: [[247.63, 191.52]], deck: 'level', bay: 9, garages: ['a11b960d-a489-433d-b10f-a5de748cbd29'],
    evidence: 'The main runs at grade under the 90 Central Ave garage and the Courtland St bridge (OSM 54032235 tunnel=yes layer=-1; 54032750 bridge).',
  },
];

/** Soffit over the bed: AREMA's 23 ft minimum for freight (estimated for each deck). */
export const CLEARANCE_M = 7;
const SLAB_M = 1.2;
const TRACK_HALF_M = 2.1;
const SIDE_MARGIN_M = 3;
const COLUMN_M = 0.8;
/** Ground this far under the floor makes the floor a slab on columns, not a shoulder. */
const RAISED_M = 1.5;
const FLOOR_SLAB_M = 0.9;
/** Columns stay this far from any track centreline (a 3.2 m car plus margin). */
const TRACK_CLEAR_M = 2.9;

const FLOOR = '#5f574e';
const SOFFIT = '#8b867c';
const WALL = PAL.concreteDark;
const FASCIA = PAL.concrete;
const COLUMN = '#b9b3a8';
const OPEN_BAY = '#3d3a36';

type Ground = Pick<GroundGrid, 'sample'> & { manifest: { vertical: { sceneZeroNavd88M: number } } };
type Height = ((x: number, z: number) => number | null) & {
  /** True where the height is a fixed tread (the east cut's illustrative bed), not ground. */
  fixed?: (x: number, z: number) => boolean;
};

export interface CoveredTrack {
  span: Span;
  line: Line;
  /** Bed height at each end (scene metres): the drawn track at the mouths. */
  ends: [number, number];
}

export interface UndercroftPlan {
  spec: UndercroftSpec;
  tracks: CoveredTrack[];
  /** The middle track: the corridor is measured from it. */
  axis: CoveredTrack;
  /** Corridor half-width from the axis. */
  half: number;
}

const near = (a: P2, b: P2, d: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;

/** Distance along a line of the point on it nearest (x, z). */
function project(line: Line, x: number, z: number) {
  let best = Infinity, at = 0;
  for (let i = 1; i < line.pts.length; i++) {
    const [ax, az] = line.pts[i - 1], [bx, bz] = line.pts[i];
    const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
    const d = Math.hypot(ax + t * dx - x, az + t * dz - z);
    if (d < best) { best = d; at = line.cum[i - 1] + t * Math.sqrt(len2); }
  }
  return at;
}

/** The illustrative bed of a covered track at distance s: a straight grade between its mouths. */
export function bedAlong(track: CoveredTrack, s: number) {
  const t = Math.max(0, Math.min(1, s / (track.line.length || 1)));
  return track.ends[0] + (track.ends[1] - track.ends[0]) * t;
}

/** Plans for every undercroft on the board, with mouth heights taken from `height`. */
export function undercroftPlans(height: Height): UndercroftPlan[] {
  const plans: UndercroftPlan[] = [];
  for (const spec of UNDERCROFTS) {
    const tracks: CoveredTrack[] = [];
    for (const start of spec.spans) {
      const span = COVERED_SPANS.find(s => near(s.pts[0], start, 1));
      if (!span) throw new Error(`Undercroft ${spec.id}: no covered span starts at ${start}`);
      const line = new Line(span.pts);
      const a = treadAt(height, line, 0), b = treadAt(height, line, line.length);
      if (a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b)) throw new Error(`Undercroft ${spec.id}: no ground at a mouth`);
      tracks.push({ span, line, ends: [a, b] });
    }
    // The middle track by its offset at mid-span from the first one.
    const ref = tracks[0].line, mid = ref.at(ref.length / 2);
    const offset = (t: CoveredTrack) => {
      const p = t.line.at(project(t.line, mid.x, mid.z));
      return (p.x - mid.x) * mid.nx + (p.z - mid.z) * mid.nz;
    };
    const sorted = [...tracks].sort((p, q) => offset(p) - offset(q));
    const axis = sorted[Math.floor(sorted.length / 2)];
    const am = axis.line.at(axis.line.length / 2);
    let spread = 0;
    for (const t of tracks) {
      const p = t.line.at(project(t.line, am.x, am.z));
      spread = Math.max(spread, Math.hypot(p.x - am.x, p.z - am.z));
    }
    plans.push({ spec, tracks, axis, half: spread + TRACK_HALF_M + SIDE_MARGIN_M });
  }
  return plans;
}

/** Track heights at the mouths: a mouth on the Five Points east cut takes the cut's own
 * illustrative bed (east-cut.ts), anything else the drawn ground, or else the lidar. */
export function mouthHeight(grid: Ground, drawn?: Height, cut?: { freight: TransportRun; treadY: number }): Height {
  const zero = grid.manifest.vertical.sceneZeroNavd88M;
  const ends = cut ? [cut.freight.pts[0], cut.freight.pts[cut.freight.pts.length - 1]] : [];
  const fixed = (x: number, z: number) => ends.some(p => near(p, [x, z], 0.1));
  return Object.assign((x: number, z: number) => {
    if (fixed(x, z)) return cut!.treadY - 0.13;
    const h = drawn?.(x, z);
    if (typeof h === 'number' && Number.isFinite(h)) return h;
    const g = grid.sample(x, z);
    return g === null ? null : g - zero;
  }, { fixed });
}

/** The drawn track's height at a mouth: like a freight tread, the mean of the ground 2.1 m to
 * either side of the centreline, so the covered bed meets the visible track. */
function treadAt(height: Height, line: Line, s: number) {
  const p = line.at(s);
  const centre = height(p.x, p.z);
  if (height.fixed?.(p.x, p.z)) return centre;
  const l = height(p.x + p.nx * TRACK_HALF_M, p.z + p.nz * TRACK_HALF_M);
  const r = height(p.x - p.nx * TRACK_HALF_M, p.z - p.nz * TRACK_HALF_M);
  return l !== null && r !== null && Number.isFinite(l) && Number.isFinite(r) ? (l + r) / 2 : centre;
}

/** The lowest bed under the corridor at axis distance s. */
function floorAt(plan: UndercroftPlan, s: number) {
  const p = plan.axis.line.at(s);
  let low = bedAlong(plan.axis, s);
  for (const t of plan.tracks) if (t !== plan.axis) low = Math.min(low, bedAlong(t, project(t.line, p.x, p.z)));
  return low - 0.05;
}

/**
 * Terrain slots that open the void: ground between the floor and the soffit is cut out of the
 * corridor, ground above the soffit (a deck top in the lidar) stays.
 */
export function undercroftSlots(plans: readonly UndercroftPlan[], ground?: Height): OpenSlot[] {
  const slots: OpenSlot[] = [];
  const PIECE = 8;
  for (const plan of plans) {
    const line = plan.axis.line, len = line.length;
    // Only where ground stands inside the void: a slot under a deck top cuts nothing but still
    // splits the terrain's faces (geometry), so it is left out.
    const intrudes = (s: number) => {
      const p = line.at(s), top = floorAt(plan, s) + CLEARANCE_M + 0.5;
      return [-plan.half, 0, plan.half].some(d => {
        const h = ground?.(p.x + p.nx * d, p.z + p.nz * d);
        return h === undefined || h === null || h < top;
      });
    };
    for (let s = 0; s < len - 0.01; s += PIECE) {
      const e = Math.min(s + PIECE, len);
      const p = line.at(s), q = line.at(e);
      if (Math.hypot(q.x - p.x, q.z - p.z) < 0.5) continue;
      if (!intrudes(s) && !intrudes(e) && !intrudes((s + e) / 2)) continue;
      slots.push({ start: [p.x, floorAt(plan, s) - 0.35, p.z], end: [q.x, floorAt(plan, e) - 0.35, q.z],
        halfWidthM: plan.half, cutHeightM: CLEARANCE_M + 0.35 });
    }
  }
  return slots;
}

/**
 * The covered tracks as freight runs on their illustrative bed, joined to the drawn runs at
 * both mouths. A CSX span takes the freight distances of the gap it fills, so the illustrative
 * train runs on under the deck; Norfolk Southern spans carry none (no NS train yet).
 */
export function undercroftRuns(plans: readonly UndercroftPlan[], rail: readonly TransportRun[]): TransportRun[] {
  const runs: TransportRun[] = [];
  const freightAt = (p: P2) => {
    for (const r of rail) {
      if (!r.freightS || r.pts.length < 2) continue;
      if (near(r.pts[0], p, 0.05)) return r.freightS[0];
      if (near(r.pts[r.pts.length - 1], p, 0.05)) return r.freightS[1];
    }
    return undefined;
  };
  for (const plan of plans) for (const track of plan.tracks) {
    const pts = track.span.pts;
    const a = freightAt(pts[0]), b = freightAt(pts[pts.length - 1]);
    runs.push({
      kind: 'ground', cls: 'standard_gauge', name: plan.spec.name, pts,
      freightS: a !== undefined && b !== undefined ? [a, b] : undefined,
      bedAt: (x, z) => bedAlong(track, project(track.line, x, z)),
    });
  }
  return runs;
}

/** Where the deck stands over the axis, as [from, to] distances. */
export function coveredIntervals(plan: UndercroftPlan, terrain: Height): [number, number][] {
  const len = plan.axis.line.length;
  if (plan.spec.deck === 'level') return [[0, len]];
  const out: [number, number][] = [];
  let from: number | null = null;
  const samples = Array.from({ length: Math.floor(len) + 1 }, (_, i) => i);
  if (samples[samples.length - 1] < len) samples.push(len);
  for (const [i, s] of samples.entries()) {
    const p = plan.axis.line.at(s);
    const h = terrain(p.x, p.z);
    const over = h !== null && h >= bedAlong(plan.axis, s) + CLEARANCE_M + 0.5;
    if (over && from === null) from = s;
    const last = i === samples.length - 1;
    if ((!over || last) && from !== null) {
      const to = over ? s : samples[i - 1];
      if (to - from > 4) out.push([from, to]);
      from = null;
    }
  }
  return out;
}

type Garage = { id: string; rings: P2[][]; h: number };

/** Garages standing on a covered track, taken out of the generic buildings to be redrawn here. */
export function undercroftGarages<T extends { id: string; rings: P2[][]; h?: number | null }>(buildings: readonly T[]) {
  const ids = new Set(UNDERCROFTS.flatMap(u => u.garages ?? []));
  const garages: Garage[] = [];
  const rest = buildings.filter(b => {
    if (!ids.has(b.id)) return true;
    garages.push({ id: b.id, rings: b.rings, h: b.h ?? 8 });
    return false;
  });
  return { garages, buildings: rest };
}

/** A square column, or on Low a three-sided one (six triangles, not eight). */
function column(b: Builder, x: number, z: number, y0: number, y1: number, ux: number, uz: number, low = false) {
  const h = COLUMN_M / 2, vx = -uz, vz = ux;
  const corners = low ? [[-h, -h], [h, -h], [0, h]] : [[-h, -h], [h, -h], [h, h], [-h, h]];
  const c = corners.map(([u, v]) => [x + ux * u + vx * v, z + uz * u + vz * v]);
  for (let i = 0; i < c.length; i++) {
    const p = c[i], q = c[(i + 1) % c.length];
    b.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], COLUMN);
  }
}

/**
 * Draw every undercroft into `b` (the transport's structural mesh: no new draw call or program).
 * `terrain` is the drawn ground; `rail` every freight run, for column clearance.
 */
export function drawUndercrofts(b: Builder, plans: readonly UndercroftPlan[], garages: readonly Garage[], drawn: Height,
  rail: readonly TransportRun[], ground: Ground, low: boolean) {
  // The drawn ground is missing over openings; treat anything not finite as no ground.
  const terrain: Height = (x, z) => { const h = drawn(x, z); return typeof h === 'number' && Number.isFinite(h) ? h : null; };
  const stats = { columns: 0, triangles: 0, columnsAt: [] as P2[] };
  const before = b.pos.length / 9;
  // Low draws the flat floor, soffit and slab on coarser stations (the bed is a straight grade).
  const STEP = low ? 8 : 2;
  for (const plan of plans) {
    const line = plan.axis.line, len = line.length, half = plan.half;
    const stations: number[] = [];
    for (let s = 0; s < len; s += STEP) stations.push(s);
    stations.push(len);
    const edge = (s: number, side: 1 | -1, d = half) => { const p = line.at(s); return [p.x + p.nx * d * side, p.z + p.nz * d * side] as P2; };
    const intervals = coveredIntervals(plan, terrain);
    // Floor, and its side faces down to the ground or up to it.
    for (let i = 1; i < stations.length; i++) {
      const s0 = stations[i - 1], s1 = stations[i];
      const y0 = floorAt(plan, s0), y1 = floorAt(plan, s1);
      const [l0, r0, l1, r1] = [edge(s0, 1), edge(s0, -1), edge(s1, 1), edge(s1, -1)];
      facing(b, 1, [l0[0], y0, l0[1]], [l1[0], y1, l1[1]], [r1[0], y1, r1[1]], [r0[0], y0, r0[1]], FLOOR);
      for (const side of [1, -1] as const) {
        const a = side === 1 ? l0 : r0, c = side === 1 ? l1 : r1;
        const [oa, oc] = [edge(s0, side, half + 0.3), edge(s1, side, half + 0.3)];
        const ga = terrain(...oa), gc = terrain(...oc);
        if (ga === null || gc === null) continue;
        // Ground beside the floor: a wall up to it, a ballast shoulder down to it, or, where it
        // falls away further, the floor's own slab edge (the bed then stands on columns).
        const up = Math.max(ga, gc) > Math.max(y0, y1);
        const raisedFloor = Math.max(ga - y0, gc - y1) < -RAISED_M;
        const ta = up ? Math.max(ga, y0) + 0.05 : raisedFloor ? y0 - FLOOR_SLAB_M : Math.min(ga, y0) - 0.3;
        const tc = up ? Math.max(gc, y1) + 0.05 : raisedFloor ? y1 - FLOOR_SLAB_M : Math.min(gc, y1) - 0.3;
        b.quad([a[0], y0, a[1]], [c[0], y1, c[1]], [c[0], tc, c[1]], [a[0], ta, a[1]], up ? WALL : raisedFloor ? FASCIA : PAL.ballastFreight);
      }
    }
    // The deck over the covered stretches.
    for (const [from, to] of intervals) {
      const ss = stations.filter(s => s > from && s < to);
      const run = [from, ...ss, to];
      const soffit = (s: number) => bedAlong(plan.axis, s) + CLEARANCE_M;
      const over = plan.spec.deck === 'level' ? 0.5 : 0;
      for (let i = 1; i < run.length; i++) {
        const s0 = run[i - 1], s1 = run[i];
        const [l0, r0, l1, r1] = [edge(s0, 1, half + over), edge(s0, -1, half + over), edge(s1, 1, half + over), edge(s1, -1, half + over)];
        const y0 = soffit(s0), y1 = soffit(s1);
        facing(b, -1, [l0[0], y0, l0[1]], [r0[0], y0, r0[1]], [r1[0], y1, r1[1]], [l1[0], y1, l1[1]], SOFFIT);
        if (plan.spec.deck === 'level') {
          const t0 = y0 + SLAB_M, t1 = y1 + SLAB_M;
          facing(b, 1, [l0[0], t0, l0[1]], [l1[0], t1, l1[1]], [r1[0], t1, r1[1]], [r0[0], t0, r0[1]], FASCIA);
          b.quad([l0[0], y0, l0[1]], [l1[0], y1, l1[1]], [l1[0], t1, l1[1]], [l0[0], t0, l0[1]], FASCIA);
          b.quad([r1[0], y1, r1[1]], [r0[0], y0, r0[1]], [r0[0], t0, r0[1]], [r1[0], t1, r1[1]], FASCIA);
        }
      }
      // Fascia across each open end: a slab edge, or the deck edge up to the drawn ground.
      for (const s of [from, to]) {
        const n = 6, row: number[][] = [];
        for (let k = 0; k <= n; k++) {
          const d = -half - over + (2 * (half + over) * k) / n;
          const [x, z] = edge(s, 1, d);
          const top = plan.spec.deck === 'level' ? soffit(s) + SLAB_M : Math.max(terrain(x, z) ?? soffit(s), soffit(s)) + 0.05;
          row.push([x, soffit(s), z, top]);
        }
        for (let k = 1; k < row.length; k++) {
          const [ax, ay, az, at] = row[k - 1], [cx, cy, cz, ct] = row[k];
          b.quad([ax, ay, az], [cx, cy, cz], [cx, ct, cz], [ax, at, az], FASCIA);
        }
      }
      // Columns down both sides, a bay apart, clear of every track.
      const bay = low ? plan.spec.bay * 2 : plan.spec.bay;
      const count = Math.max(1, Math.floor((to - from - 2) / bay));
      const first = from + (to - from - count * bay) / 2;
      for (let k = 0; k <= count; k++) {
        const s = first + k * bay, p = line.at(s);
        for (const side of [1, -1] as const) {
          const [x, z] = edge(s, side, half - 0.7);
          if (rail.some(r => clearOf(r.pts, x, z) < TRACK_CLEAR_M)) continue;
          const floor = floorAt(plan, s), under = terrain(x, z);
          column(b, x, z, floor - 0.1, soffit(s), p.dx, p.dz, low);
          stats.columnsAt.push([x, z]);
          stats.columns++;
          // A raised floor stands on the same column line down to the ground.
          if (under !== null && under < floor - RAISED_M) column(b, x, z, under - 0.2, floor - FLOOR_SLAB_M, p.dx, p.dz, low);
        }
      }
    }
  }
  // Garages over the track at grade: the slab at their roof, open underneath on a column grid.
  const zero = ground.manifest.vertical.sceneZeroNavd88M;
  for (const g of garages) {
    const ring = g.rings[0];
    if (!ring || ring.length < 3) continue;
    let base = Infinity;
    for (const [x, z] of ring) { const h = ground.sample(x, z); if (h !== null) base = Math.min(base, h - zero); }
    if (!Number.isFinite(base)) continue;
    base = Math.floor(base);
    // The soffit clears every covered track under the garage by the full clearance, measured
    // from its bed, not the lowest ground (a double-stack car is 6.16 m tall). A garage too
    // shallow for that keeps a thin slab over it.
    let soffit = base + CLEARANCE_M;
    for (const plan of plans) for (const t of plan.tracks) {
      for (let s = 0; s <= t.line.length; s += 2) {
        const p = t.line.at(s);
        if (pointInRing(p.x, p.z, ring) || ringDistance(ring, p.x, p.z) < TRACK_HALF_M) soffit = Math.max(soffit, bedAlong(t, s) + CLEARANCE_M);
      }
    }
    const roof = Math.max(base + g.h, soffit + 0.8);
    const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
    const holes = g.rings.slice(1).map(r => r.map(([x, z]) => new THREE.Vector2(x, z)));
    const all = [...contour, ...holes.flat()];
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, holes)) {
      facingTri(b, 1, [all[i].x, roof, all[i].y], [all[j].x, roof, all[j].y], [all[k].x, roof, all[k].y], FASCIA);
      facingTri(b, -1, [all[i].x, soffit, all[i].y], [all[j].x, soffit, all[j].y], [all[k].x, soffit, all[k].y], SOFFIT);
    }
    for (const r of g.rings) for (let i = 0; i < r.length; i++) {
      const [ax, az] = r[i], [cx, cz] = r[(i + 1) % r.length];
      // A deep slab reads as one open parking level between two spandrels.
      if (roof - soffit > 3) {
        b.quad([ax, roof - 1, az], [cx, roof - 1, cz], [cx, roof, cz], [ax, roof, az], FASCIA);
        b.quad([ax, soffit + 0.9, az], [cx, soffit + 0.9, cz], [cx, roof - 1, cz], [ax, roof - 1, az], OPEN_BAY);
        b.quad([ax, soffit, az], [cx, soffit, cz], [cx, soffit + 0.9, cz], [ax, soffit + 0.9, az], FASCIA);
      } else b.quad([ax, soffit, az], [cx, soffit, cz], [cx, roof, cz], [ax, roof, az], FASCIA);
    }
    // Column grid on the garage's longest edge.
    let ux = 1, uz = 0, longest = 0;
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [cx, cz] = ring[(i + 1) % ring.length], l = Math.hypot(cx - ax, cz - az);
      if (l > longest) { longest = l; ux = (cx - ax) / l; uz = (cz - az) / l; }
    }
    const bay = low ? 18 : 9;
    const us = ring.map(([x, z]) => x * ux + z * uz), vs = ring.map(([x, z]) => -x * uz + z * ux);
    for (let u = Math.min(...us) + bay / 2; u < Math.max(...us); u += bay) {
      for (let v = Math.min(...vs) + bay / 2; v < Math.max(...vs); v += bay) {
        const x = u * ux - v * uz, z = u * uz + v * ux;
        if (!pointInRing(x, z, ring) || ringDistance(ring, x, z) < 1) continue;
        if (rail.some(r => clearOf(r.pts, x, z) < TRACK_CLEAR_M)) continue;
        const y = terrain(x, z);
        if (y === null || y > soffit - 2) continue;
        column(b, x, z, y - 0.2, soffit, ux, uz, low);
        stats.columnsAt.push([x, z]);
        stats.columns++;
      }
    }
  }
  stats.triangles = b.pos.length / 9 - before;
  return stats;
}

/** A triangle wound to face up (1) or down (-1): the ground audit reads the winding, and only
 * upward faces near the ground count as surfaces terrain must not pierce. */
function facingTri(b: Builder, dir: 1 | -1, p: number[], q: number[], r: number[], color: string) {
  const ny = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]);
  if (ny * dir >= 0) b.tri(p, q, r, color); else b.tri(p, r, q, color);
}

function facing(b: Builder, dir: 1 | -1, p: number[], q: number[], r: number[], t: number[], color: string) {
  facingTri(b, dir, p, q, r, color);
  facingTri(b, dir, p, r, t, color);
}

function clearOf(pts: P2[], x: number, z: number) {
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i - 1], pts[i]));
  return d;
}

function ringDistance(ring: P2[], x: number, z: number) {
  let d = Infinity;
  for (let i = 0; i < ring.length; i++) d = Math.min(d, segDist(x, z, ring[i], ring[(i + 1) % ring.length]));
  return d;
}
