/**
 * Covered spans: rail that runs under something, drawn as a solid lid with a portal at each end.
 *
 * Downtown's freight mains pass under the GWCC halls, Georgia International Plaza and the Red Deck,
 * The CTR, the Gulch parking deck, Underground Atlanta and the 90 Central Ave garage. Overture tags
 * those stretches `is_tunnel`; the transport bake drops them, so City drew the track ending on grass
 * at every deck edge. The real structures are multi-level decks too varied to model, so (Sam,
 * 2026-11-28) a covered span reads as a tunnel:
 *
 * - **Lid.** The cover over the track. Where the board already draws it (a building over the span,
 *   or lidar ground standing a clearance over the bed) that is the lid. Elsewhere a solid block is
 *   drawn at deck height along the corridor, like a building, with an optional open side: a dark
 *   recessed band with flat column shapes, where the real side is open (the west edge of
 *   Georgia International Plaza).
 * - **Portal.** One component at every place a track leaves a lid: a concrete headwall round a dark
 *   opening sized to freight clearance, with a short recess (dark sides and soffit, a black back
 *   face) that the track runs into.
 * - **Inside.** Track and freight treads stop at the back of each portal's recess: the illustrative
 *   train runs into the portal and is clipped there, and nothing is drawn under the lid. CSX spans
 *   keep the freight distances of their gap, so the train comes out of the far portal on time. The
 *   hidden-vehicles ghosts read the same span and lid data (`coveredSpanData`).
 *
 * Positions come from the mapped track (fixtures/undercroft-rail.json, pipeline/scripts/
 * undercroft_rail.py) and the lidar. Clearance, lid height and the extents Sam marked are
 * estimates (docs/undercroft.md). Everything draws into the transport's structural mesh.
 */
import type { GroundGrid } from '../terrain/grid';
import type { OpenSlot } from '../terrain/openings';
import type { TransportRun } from '../terrain/transport-data';
import type { GroundYield } from '../terrain/surface-build';
import { Line, pointInRing, segDist, type Builder, type P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import fixture from './fixtures/undercroft-rail.json';

type Span = { source: string; between: [number, number]; minRadius: number | null; pts: P2[] };
export const COVERED_SPANS = fixture as unknown as Span[];

export interface CoveredSpec {
  id: string;
  name: string;
  /** First point of each fixture span under this lid (scene metres, 1 m tolerance). */
  spans: P2[];
  /** Carry the lid along the drawn track past a span end (the end nearest `at`) by `metres`:
   * covered stretches the mapped tunnel tags miss (Sam's marks, 2026-11-28). */
  extend?: { at: P2; metres: number }[];
  /** Open sides, from one point to another beside the lid (scene metres): that stretch of the
   * nearer side draws as a dark recessed band. */
  open?: { from: P2; to: P2 }[];
  evidence: string;
}

export const COVERED: CoveredSpec[] = [
  {
    id: 'ns-gwcc-plaza', name: 'Norfolk Southern under the GWCC halls, Georgia International Plaza and the Red Deck',
    // South: to just north of the Centennial Olympic Park Dr bridge and its sidewalk footbridges
    // (z -203 to -227), which cross the tracks beyond the portal.
    spans: [[-571.21, -532.64], [-566.52, -307.01], [-562.87, -532.13]], extend: [{ at: [-567, -532], metres: 260 }, { at: [-566, -307], metres: 72 }],
    evidence: 'Three NS mains between GWCC Building B and the main halls, then under the plaza (on the Red Deck garage) and the Red Deck to Centennial Olympic Park Dr (OSM 40741534 tunnel=yes; Sam\'s marks 2026-11-28).',
  },
  {
    id: 'csx-ctr', name: 'CSX under Centennial Olympic Park Dr, the Omni and The CTR', spans: [[-367.71, -592.44]],
    evidence: 'The main runs in a slot between garages into an opening under the Omni and The CTR (OSM 9254104 tunnel=yes).',
  },
  {
    id: 'csx-gulch', name: 'CSX under the Gulch parking deck', spans: [[-250.96, -287.88]],
    evidence: 'The main passes at grade under the Gulch deck (OSM 1051329139 tunnel=yes; 586620626, 1047000885 bridge driveways).',
  },
  {
    id: 'csx-five-points', name: 'CSX under Underground Atlanta and Five Points', spans: [[9.66, -40.77]],
    evidence: 'The railroad gulch under the viaduct streets and Underground Atlanta (OSM 54032238 tunnel=yes).',
  },
  {
    id: 'csx-courtland', name: 'CSX under the 90 Central Ave garage and Courtland St', spans: [[247.7, 191.58]],
    evidence: 'The main runs at grade under the 90 Central Ave garage and the Courtland St bridge (OSM 54032235 tunnel=yes).',
  },
];

/** Opening height over the bed: AREMA's 23 ft freight clearance. */
export const CLEARANCE_M = 7;
/** Lid deck over the opening (estimated). */
const DECK_M = 1.2;
const TRACK_HALF_M = 2.1;
/** Opening margin beside the outer tracks. */
const SIDE_M = 1.5;
/** Recess behind each portal face, where the track and train are still seen. */
export const RECESS_M = 8;
const HEADWALL_M = 1.4;

const DARK = '#2b2926';
const BLACK = '#0d0c0b';
const WALL = PAL.concreteDark;
const FACE = PAL.concrete;
const LID_TOP = '#bdb6a8';
const COLUMN = '#9e978b';

type Ground = Pick<GroundGrid, 'sample'> & { manifest: { vertical: { sceneZeroNavd88M: number } } };
type Height = ((x: number, z: number) => number | null) & {
  /** True where the height is a fixed tread (the east cut's illustrative bed), not ground. */
  fixed?: (x: number, z: number) => boolean;
};

export interface CoveredTrack {
  span: Span;
  line: Line;
  /** Bed height at each mapped end (scene metres): the drawn track at the mouths. */
  ends: [number, number];
}

export interface Portal {
  x: number;
  z: number;
  /** Unit heading into the lid. */
  dx: number;
  dz: number;
  /** Half the opening's width; bed under it. */
  half: number;
  bed: number;
  /** Recess depth behind the face: RECESS_M, or less where a building footprint stops the terrain
   * slot short (fitRecesses). */
  depth: number;
}

export interface CoveredPlan {
  spec: CoveredSpec;
  tracks: CoveredTrack[];
  /** The lid's axis: the middle track, carried along the drawn track by `extend`. */
  axis: Line;
  /** Half-width of the corridor and opening. */
  half: number;
  /** Bed at the two portals (axis ends). */
  beds: [number, number];
  portals: [Portal, Portal];
}

const near = (a: P2, b: P2, d: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;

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

/** Like a freight tread, the mean of the ground 2.1 m to either side of the centreline. */
function treadAt(height: Height, p: { x: number; z: number; nx: number; nz: number }) {
  const centre = height(p.x, p.z);
  if (height.fixed?.(p.x, p.z)) return centre;
  const l = height(p.x + p.nx * TRACK_HALF_M, p.z + p.nz * TRACK_HALF_M);
  const r = height(p.x - p.nx * TRACK_HALF_M, p.z - p.nz * TRACK_HALF_M);
  return l !== null && r !== null && Number.isFinite(l) && Number.isFinite(r) ? (l + r) / 2 : centre;
}

/** Walk `metres` along drawn track from `from`, leaving it on the straightest continuation. */
function walk(rail: readonly TransportRun[], from: P2, heading: [number, number], metres: number): P2[] {
  const out: P2[] = [from];
  let at = from, dir = heading, left = metres, guard = 0;
  while (left > 0.01 && guard++ < 20) {
    let best: P2[] | null = null, score = -2;
    for (const r of rail) {
      if (r.cls !== 'standard_gauge' || r.pts.length < 2) continue;
      for (const pts of [r.pts, [...r.pts].reverse()]) {
        if (!near(pts[0], at, 0.05)) continue;
        const d = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]], n = Math.hypot(d[0], d[1]) || 1;
        // Straightest, but never a short crossover when the main track runs on.
        let length = 0;
        for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        const c = (d[0] * dir[0] + d[1] * dir[1]) / n - (length < 120 ? 0.05 : 0);
        if (c > score) { score = c; best = pts; }
      }
    }
    if (!best || score < 0.85) break;
    for (let i = 1; i < best.length && left > 0.01; i++) {
      const a = best[i - 1], b = best[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-6) continue;
      const take = Math.min(len, left), t = take / len;
      at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      out.push(at);
      dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      left -= take;
    }
  }
  return out;
}

/** Plans for every covered span, with mouth heights from `height` and extensions along `rail`. */
export function coveredPlans(height: Height, rail: readonly TransportRun[] = []): CoveredPlan[] {
  const plans: CoveredPlan[] = [];
  for (const spec of COVERED) {
    const tracks: CoveredTrack[] = [];
    for (const start of spec.spans) {
      const span = COVERED_SPANS.find(s => near(s.pts[0], start, 1));
      if (!span) throw new Error(`Covered span ${spec.id}: no fixture span starts at ${start}`);
      const line = new Line(span.pts);
      const a = treadAt(height, line.at(0)), b = treadAt(height, line.at(line.length));
      if (a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b)) throw new Error(`Covered span ${spec.id}: no ground at a mouth`);
      tracks.push({ span, line, ends: [a, b] });
    }
    // The middle track by its offset at mid-span from the first one; the corridor spans them all.
    const ref = tracks[0].line, mid = ref.at(ref.length / 2);
    const offset = (t: CoveredTrack) => { const p = t.line.at(project(t.line, mid.x, mid.z)); return (p.x - mid.x) * mid.nx + (p.z - mid.z) * mid.nz; };
    const middle = [...tracks].sort((p, q) => offset(p) - offset(q))[Math.floor(tracks.length / 2)];
    const spread = Math.max(...tracks.map(t => Math.abs(offset(t) - offset(middle))));
    let pts = middle.span.pts;
    if (spec.extend) {
      const l = middle.line, s0 = l.at(0), s1 = l.at(l.length);
      const by = (p: P2) => spec.extend!.find(e => near(e.at, p, 5))?.metres ?? 0;
      const head = walk(rail, pts[0], [-s0.dx, -s0.dz], by(pts[0])).reverse();
      const tail = walk(rail, pts[pts.length - 1], [s1.dx, s1.dz], by(pts[pts.length - 1]));
      pts = [...head.slice(0, -1), ...pts, ...tail.slice(1)];
    }
    const axis = new Line(pts);
    const half = spread + TRACK_HALF_M + SIDE_M;
    const ends = [axis.at(0), axis.at(axis.length)];
    const beds: [number, number] = spec.extend
      ? [treadAt(height, ends[0]) ?? middle.ends[0], treadAt(height, ends[1]) ?? middle.ends[1]]
      : [middle.ends[0], middle.ends[1]];
    const portals: [Portal, Portal] = [
      { x: ends[0].x, z: ends[0].z, dx: ends[0].dx, dz: ends[0].dz, half, bed: beds[0], depth: RECESS_M },
      { x: ends[1].x, z: ends[1].z, dx: -ends[1].dx, dz: -ends[1].dz, half, bed: beds[1], depth: RECESS_M },
    ];
    plans.push({ spec, tracks, axis, half, beds, portals });
  }
  return plans;
}

/** The lid's underside along its axis: the opening's top, graded between the two portals. */
function soffitAt(plan: CoveredPlan, s: number) {
  const t = Math.max(0, Math.min(1, s / (plan.axis.length || 1)));
  return plan.beds[0] + (plan.beds[1] - plan.beds[0]) * t + CLEARANCE_M;
}

/**
 * Terrain slots that clear each portal's recess, from the face to just behind the back wall. A
 * building's foundation samples the drawn ground round its outline, and a sample in a slot's hole
 * drops the whole building (the Gulch garage), so recesses are fitted short of footprints first.
 */
export function coveredSlots(plans: readonly CoveredPlan[], buildings: readonly { rings: P2[][] }[] = []): OpenSlot[] {
  fitRecesses(plans, buildings);
  const slots: OpenSlot[] = [];
  for (const plan of plans) for (const p of plan.portals) {
    if (p.depth < 2) continue;
    // From in front of the headwall (its floor starts 0.6 m out) to just behind the back wall.
    const start = -1, end = p.depth + 0.5;
    slots.push({ start: [p.x + p.dx * start, p.bed - 0.4, p.z + p.dz * start], end: [p.x + p.dx * end, p.bed - 0.4, p.z + p.dz * end],
      halfWidthM: plan.half + 0.2, cutHeightM: CLEARANCE_M + 0.4 });
  }
  return slots;
}

/**
 * Each recess only as deep as its terrain slot can be cut: a slot stays 1.5 m clear of building
 * footprints, and the back wall moves forward with it, so no ground stands inside a recess.
 */
export function fitRecesses(plans: readonly CoveredPlan[], buildings: readonly { rings: P2[][] }[]) {
  for (const plan of plans) for (const p of plan.portals) {
    let depth = RECESS_M;
    while (depth >= 1.5 && touchesBuilding(p, plan.half + 0.2, depth + 0.5, buildings, -1)) depth -= 1;
    p.depth = Math.max(depth, 1);
  }
}

function touchesBuilding(p: Portal, half: number, length: number, buildings: readonly { rings: P2[][] }[], from = 0) {
  const nx = -p.dz, nz = p.dx, margin = 1.5;
  const inRect = (x: number, z: number) => {
    const a = (x - p.x) * p.dx + (z - p.z) * p.dz, c = (x - p.x) * nx + (z - p.z) * nz;
    return a >= from - margin && a <= length + margin && Math.abs(c) <= half + margin;
  };
  const rect: P2[] = [[from, -half], [length, -half], [length, half], [from, half], [length / 2, 0]]
    .map(([a, c]) => [p.x + p.dx * a + nx * c, p.z + p.dz * a + nz * c]);
  return buildings.some(b => {
    const ring = b.rings[0];
    if (!ring || ring.length < 3) return false;
    if (rect.some(([x, z]) => pointInRing(x, z, ring))) return true;
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [cx, cz] = ring[(i + 1) % ring.length];
      const n = Math.max(1, Math.ceil(Math.hypot(cx - ax, cz - az) / 1.5));
      for (let k = 0; k <= n; k++) if (inRect(ax + (cx - ax) * k / n, az + (cz - az) * k / n)) return true;
    }
    return false;
  });
}

/**
 * The covered tracks as freight runs on their illustrative bed, joined to the drawn runs at both
 * mouths. They draw track and freight treads only inside a portal's recess (`drawEnds`); under a
 * lid carried past a mouth (`extend`) they draw nothing. A CSX span takes the freight distances of
 * the gap it fills, so the train enters one portal and leaves the other on time; NS carries none.
 */
export function coveredRuns(plans: readonly CoveredPlan[], rail: readonly TransportRun[]): TransportRun[] {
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
      drawEnds: plan.spec.extend ? 0 : Math.min(...plan.portals.map(p => p.depth)),
    });
  }
  return runs;
}

/** A city's terrain transport with the covered runs added: what City hands to the transport build. */
export function withCoveredRail<T extends { terrainTransport?: { version: 1; roads: TransportRun[]; rail: TransportRun[] } }>(city: T, plans: readonly CoveredPlan[]): T {
  const data = city.terrainTransport;
  if (!data) return city;
  return { ...city, terrainTransport: { ...data, rail: [...data.rail, ...coveredRuns(plans, data.rail)] } };
}

/** What the hidden-vehicles ghosts need: each lid's axis and corridor, and its portals. */
export function coveredSpanData(plans: readonly CoveredPlan[]) {
  return plans.map(p => ({ id: p.spec.id, name: p.spec.name, axis: p.axis.pts, halfWidth: p.half,
    portals: p.portals.map(q => ({ at: [q.x, q.z] as P2, heading: [q.dx, q.dz] as P2, bed: q.bed, recess: q.depth })) }));
}

/** A triangle wound to face up (1) or down (-1): the ground audit reads the winding. */
function facingTri(b: Builder, dir: 1 | -1, p: number[], q: number[], r: number[], color: string) {
  const ny = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]);
  if (ny * dir >= 0) b.tri(p, q, r, color); else b.tri(p, r, q, color);
}
function facing(b: Builder, dir: 1 | -1, p: number[], q: number[], r: number[], t: number[], color: string) {
  facingTri(b, dir, p, q, r, color);
  facingTri(b, dir, p, r, t, color);
}

/** One portal: headwall round the opening, then the recess the track runs into. */
function drawPortal(b: Builder, p: Portal, terrain: (x: number, z: number) => number | null) {
  const nx = -p.dz, nz = p.dx; // left of the heading into the lid
  const at = (along: number, across: number, y: number) => [p.x + p.dx * along + nx * across, y, p.z + p.dz * along + nz * across];
  const top = p.bed + CLEARANCE_M, wall = p.half + HEADWALL_M;
  // The headwall rises to the deck over the opening, or to the ground behind it where that is higher.
  let crown = top + DECK_M;
  for (const across of [-wall, 0, wall]) {
    const g = terrain(p.x + p.dx * (p.depth + 1) + nx * across, p.z + p.dz * (p.depth + 1) + nz * across);
    if (g !== null) crown = Math.max(crown, Math.min(g + 0.3, top + 12));
  }
  const foot = p.bed - 1.5;
  // Face: two piers and a lintel, and the top and side returns of the headwall's thickness.
  const t = -0.6;
  b.quad(at(t, -wall, foot), at(t, -p.half, foot), at(t, -p.half, crown), at(t, -wall, crown), FACE);
  b.quad(at(t, p.half, foot), at(t, wall, foot), at(t, wall, crown), at(t, p.half, crown), FACE);
  b.quad(at(t, -p.half, top), at(t, p.half, top), at(t, p.half, crown), at(t, -p.half, crown), FACE);
  facing(b, 1, at(t, -wall, crown), at(t, wall, crown), at(0.6, wall, crown), at(0.6, -wall, crown), FACE);
  for (const s of [-1, 1]) b.quad(at(t, s * wall, foot), at(0.6, s * wall, foot), at(0.6, s * wall, crown), at(t, s * wall, crown), WALL);
  // Recess: dark sides and soffit, a black back face, a dark floor under the track.
  const d = p.depth;
  for (const s of [-1, 1]) b.quad(at(t, s * p.half, p.bed - 0.3), at(d, s * p.half, p.bed - 0.3), at(d, s * p.half, top), at(t, s * p.half, top), DARK);
  facing(b, -1, at(t, -p.half, top), at(t, p.half, top), at(d, p.half, top), at(d, -p.half, top), DARK);
  b.quad(at(d, -p.half, p.bed - 0.3), at(d, p.half, p.bed - 0.3), at(d, p.half, top), at(d, -p.half, top), BLACK);
  facing(b, 1, at(t, -p.half, p.bed - 0.05), at(t, p.half, p.bed - 0.05), at(d, p.half, p.bed - 0.05), at(d, -p.half, p.bed - 0.05), DARK);
}

/**
 * Lids and portals for every plan, into `b` (the transport's structural mesh: no new draw call).
 * `terrain` is the drawn ground; `covers` says whether a building already stands over a point.
 */
export function drawCoveredSpans(b: Builder, plans: readonly CoveredPlan[], drawn: (x: number, z: number) => number | null,
  covers: (x: number, z: number) => boolean, low: boolean) {
  const terrain = (x: number, z: number) => { const h = drawn(x, z); return typeof h === 'number' && Number.isFinite(h) ? h : null; };
  const stats = { portals: 0, lidM: 0, triangles: 0 };
  const before = b.pos.length / 9;
  const STEP = low ? 8 : 4;
  for (const plan of plans) {
    for (const p of plan.portals) { drawPortal(b, p, terrain); stats.portals++; }
    const axis = plan.axis, len = axis.length, half = plan.half + HEADWALL_M;
    const deck = (s: number) => soffitAt(plan, s) + DECK_M;
    // The lid is needed wherever nothing drawn already covers the track: no building over it and
    // the ground below the deck. It starts behind each portal's headwall.
    const needs = (s: number) => {
      const q = axis.at(s);
      if (covers(q.x, q.z)) return false;
      return [-plan.half, 0, plan.half].some(d => (terrain(q.x + q.nx * d, q.z + q.nz * d) ?? -Infinity) < deck(s) - 0.3);
    };
    const stations: number[] = [];
    for (let s = 0.6; s < len - 0.6; s += STEP) stations.push(s);
    stations.push(len - 0.6);
    const edge = (s: number, side: number, d = half) => { const q = axis.at(s); return [q.x + q.nx * d * side, q.z + q.nz * d * side] as P2; };
    const opens = (plan.spec.open ?? []).map(o => {
      const a = project(axis, ...o.from), c = project(axis, ...o.to), q = axis.at(a);
      const side = Math.sign((o.from[0] - q.x) * q.nx + (o.from[1] - q.z) * q.nz);
      return { from: Math.min(a, c), to: Math.max(a, c), side };
    });
    const openAt = (s: number, side: number) => opens.some(o => o.side === side && s >= o.from && s <= o.to);
    let prev: number | null = null;
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      if (!needs(s)) { if (prev !== null) cap(prev); prev = null; continue; }
      if (prev === null) cap(s);
      if (prev !== null) {
        const [l0, r0, l1, r1] = [edge(prev, 1), edge(prev, -1), edge(s, 1), edge(s, -1)];
        const y0 = deck(prev), y1 = deck(s);
        facing(b, 1, [l0[0], y0, l0[1]], [l1[0], y1, l1[1]], [r1[0], y1, r1[1]], [r0[0], y0, r0[1]], LID_TOP);
        for (const side of [1, -1]) {
          const a = side === 1 ? l0 : r0, c = side === 1 ? l1 : r1;
          const ga = (terrain(...a) ?? y0 - 12) - 0.5, gc = (terrain(...c) ?? y1 - 12) - 0.5;
          if (openAt((prev + s) / 2, side)) {
            // An open side: a recessed dark band from the bed to the soffit, flat column shapes on it.
            const sa = soffitAt(plan, prev), sc = soffitAt(plan, s), ba = sa - CLEARANCE_M, bc = sc - CLEARANCE_M;
            b.quad([a[0], sa, a[1]], [c[0], sc, c[1]], [c[0], y1, c[1]], [a[0], y0, a[1]], FACE);
            const [ia, ic] = [edge(prev, side, half - 0.8), edge(s, side, half - 0.8)];
            b.quad([ia[0], ba, ia[1]], [ic[0], bc, ic[1]], [ic[0], sc, ic[1]], [ia[0], sa, ia[1]], BLACK);
            b.quad([a[0], Math.min(ga, ba), a[1]], [c[0], Math.min(gc, bc), c[1]], [c[0], bc, c[1]], [a[0], ba, a[1]], WALL);
            const mid = edge((prev + s) / 2, side, half - 0.4), q = axis.at((prev + s) / 2), w = 0.45;
            const ym = (sa + sc) / 2, bm = (ba + bc) / 2;
            b.quad([mid[0] - q.dx * w, bm, mid[1] - q.dz * w], [mid[0] + q.dx * w, bm, mid[1] + q.dz * w], [mid[0] + q.dx * w, ym, mid[1] + q.dz * w], [mid[0] - q.dx * w, ym, mid[1] - q.dz * w], COLUMN);
          } else {
            b.quad([a[0], ga, a[1]], [c[0], gc, c[1]], [c[0], y1, c[1]], [a[0], y0, a[1]], WALL);
          }
        }
        stats.lidM += s - prev;
      }
      prev = s;
    }
    if (prev !== null) cap(prev);
    function cap(s: number) {
      // A lid end against open ground (not a portal's headwall, which closes its own end).
      if (s <= 0.6 + 1e-6 || s >= len - 0.6 - 1e-6) return;
      const l = edge(s, 1), r = edge(s, -1), y = deck(s);
      const gl = (terrain(...l) ?? y - 12) - 0.5, gr = (terrain(...r) ?? y - 12) - 0.5;
      b.quad([l[0], gl, l[1]], [r[0], gr, r[1]], [r[0], y, r[1]], [l[0], y, l[1]], WALL);
    }
  }
  stats.triangles = b.pos.length / 9 - before;
  return stats;
}

/**
 * Georgia International Plaza stands on the Red Deck garage over the NS mains. The bare-earth DEM
 * dropped the deck, so the drawn lawn sat below the tracks; the plaza ground is raised to deck
 * height over the covered span (Sam, 2026-11-29: option 3) and its paths, trees and lamps sit on
 * top. Its west edge, where the garage level is open, draws as a dark band with flat columns.
 */
export const PLAZA_NAME = 'Georgia International Plaza';
/** The mapped plaza (OSM leisure=park), used when the scene has no polygon of that name. */
const PLAZA_RING: P2[] = [[-690, -436], [-549, -436], [-549, -321], [-690, -321]];
/** Andrew Young International Blvd runs along the plaza's north edge at z ≈ -451 and crosses the
 * span there; the plaza is carried north over it so the road crosses at deck level. */
const ROAD_NORTH_Z = -464, ROAD_SOUTH_Z = -439, ROAD_EAST_END_X = -480;
/** A fill banks back to the ground over this band inside its edge, so its edge has no spikes. */
const BANK_M = 5;

export interface Plaza {
  ring: P2[];
  /** The road's ramp down east to the arena side (Andrew Young). */
  ramp: P2[];
  /** Deck height (scene metres): the NS lid's deck over the plaza's centre. */
  top: number;
}

export function plazaFor(plans: readonly CoveredPlan[], ground?: readonly { name?: string | null; rings?: P2[][] }[]): Plaza | null {
  const plan = plans.find(p => p.spec.id === 'ns-gwcc-plaza');
  if (!plan) return null;
  const mapped = ground?.find(g => g.name === PLAZA_NAME)?.rings?.[0];
  const base = mapped && mapped.length >= 3 ? mapped.map(p => [p[0], p[1]] as P2) : PLAZA_RING;
  const xs = base.map(p => p[0]), zs = base.map(p => p[1]);
  const [minX, maxX, maxZ] = [Math.min(...xs), Math.max(...xs), Math.max(...zs)];
  const minZ = Math.min(Math.min(...zs), ROAD_NORTH_Z);
  const ring: P2[] = [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
  const ramp: P2[] = [[maxX, ROAD_NORTH_Z + 1], [ROAD_EAST_END_X, ROAD_NORTH_Z + 1], [ROAD_EAST_END_X, ROAD_SOUTH_Z], [maxX, ROAD_SOUTH_Z]];
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  return { ring, ramp, top: soffitAt(plan, project(plan.axis, cx, cz)) + DECK_M };
}

function edgeDistance(ring: readonly P2[], x: number, z: number, skip?: (a: P2, c: P2) => boolean) {
  let d = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length];
    if (skip?.(a, c)) continue;
    d = Math.min(d, segDist(x, z, a, c));
  }
  return d;
}

/**
 * The plaza raised to deck height, and the road's ramp down from it: graded fills, so scenery
 * placed after them sits on top. Each banks back to the ground inside its outer edges; where the
 * two meet, neither banks.
 */
export function plazaYields(plaza: Plaza): GroundYield[] {
  const [rx0, rx1] = [Math.min(...plaza.ramp.map(p => p[0])), Math.max(...plaza.ramp.map(p => p[0]))];
  const [rz0, rz1] = [Math.min(...plaza.ramp.map(p => p[1])), Math.max(...plaza.ramp.map(p => p[1]))];
  const atRamp = (x: number, z: number) => Math.abs(x - rx0) < 0.01 && z >= rz0 - BANK_M && z <= rz1 + BANK_M;
  const blend = (original: number | undefined, target: number, w: number) => original === undefined ? target : original + Math.max(0, Math.min(1, w)) * (target - original);
  return [
    { grade: true, ring: plaza.ring, floor: (x, z, original) => {
      const d = atRamp(x, z) ? Infinity : edgeDistance(plaza.ring, x, z);
      return blend(original, plaza.top, d / BANK_M);
    } },
    { grade: true, ring: plaza.ramp, floor: (x, z, original) => {
      // Full height where it leaves the plaza, down to the ground at its east end; banks on its sides.
      const along = (rx1 - x) / (rx1 - rx0), side = Math.min(z - rz0, rz1 - z);
      return blend(original, blend(original, plaza.top, along), side / BANK_M);
    } },
  ];
}

/** @deprecated single-ring form; see plazaYields. */
export function plazaYield(plaza: Plaza): GroundYield {
  return plazaYields(plaza)[0];
}

/** Retaining faces round the raised plaza, down to the ground beside it; the west edge is open. */
export function drawPlazaEdges(b: Builder, plaza: Plaza, drawn: (x: number, z: number) => number | null) {
  const terrain = (x: number, z: number) => { const h = drawn(x, z); return typeof h === 'number' && Number.isFinite(h) ? h : null; };
  const ring = plaza.ring, n = ring.length;
  const cx = ring.reduce((t, p) => t + p[0], 0) / n, cz = ring.reduce((t, p) => t + p[1], 0) / n;
  const west = Math.min(...ring.map(p => p[0]));
  let triangles = 0;
  const before = b.pos.length / 9;
  for (let i = 0; i < n; i++) {
    const a = ring[i], c = ring[(i + 1) % n], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (len < 0.5) continue;
    // Outward normal, and a face 5 cm outside the ring over the fill's skirt.
    let ox = (c[1] - a[1]) / len, oz = -(c[0] - a[0]) / len;
    const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    if ((mx - cx) * ox + (mz - cz) * oz < 0) { ox = -ox; oz = -oz; }
    const open = Math.abs(a[0] - west) < 1 && Math.abs(c[0] - west) < 1;
    const steps = Math.max(1, Math.ceil(len / 4));
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps, t1 = (k + 1) / steps;
      const p = [a[0] + (c[0] - a[0]) * t0 + ox * 0.05, a[1] + (c[1] - a[1]) * t0 + oz * 0.05];
      const q = [a[0] + (c[0] - a[0]) * t1 + ox * 0.05, a[1] + (c[1] - a[1]) * t1 + oz * 0.05];
      const gp = terrain(p[0] + ox * 0.6, p[1] + oz * 0.6), gq = terrain(q[0] + ox * 0.6, q[1] + oz * 0.6);
      if (gp === null || gq === null || (gp >= plaza.top - 0.2 && gq >= plaza.top - 0.2)) continue;
      const yp = Math.min(gp, plaza.top) - 0.5, yq = Math.min(gq, plaza.top) - 0.5;
      if (!open) { b.quad([p[0], yp, p[1]], [q[0], yq, q[1]], [q[0], plaza.top, q[1]], [p[0], plaza.top, p[1]], WALL); continue; }
      // The open garage level: a concrete deck edge over a dark recess, a flat column each bay.
      const lip = plaza.top - DECK_M;
      b.quad([p[0], lip, p[1]], [q[0], lip, q[1]], [q[0], plaza.top, q[1]], [p[0], plaza.top, p[1]], FACE);
      const ip = [p[0] - ox * 0.8, p[1] - oz * 0.8], iq = [q[0] - ox * 0.8, q[1] - oz * 0.8];
      b.quad([ip[0], yp, ip[1]], [iq[0], yq, iq[1]], [iq[0], lip, iq[1]], [ip[0], lip, ip[1]], BLACK);
      const m = [(p[0] + q[0]) / 2 - ox * 0.4, (p[1] + q[1]) / 2 - oz * 0.4], dx = (c[0] - a[0]) / len * 0.45, dz = (c[1] - a[1]) / len * 0.45;
      const ym = (yp + yq) / 2;
      b.quad([m[0] - dx, ym, m[1] - dz], [m[0] + dx, ym, m[1] + dz], [m[0] + dx, lip, m[1] + dz], [m[0] - dx, lip, m[1] - dz], COLUMN);
    }
  }
  triangles = b.pos.length / 9 - before;
  return triangles;
}

/** Whether a building in `buildings` stands over a point (its outer ring). */
export function buildingCover(buildings: readonly { rings: P2[][] }[]) {
  const boxes = buildings.filter(b => b.rings[0]?.length >= 3).map(b => {
    const r = b.rings[0];
    return { r, minX: Math.min(...r.map(p => p[0])), maxX: Math.max(...r.map(p => p[0])), minZ: Math.min(...r.map(p => p[1])), maxZ: Math.max(...r.map(p => p[1])) };
  });
  return (x: number, z: number) => boxes.some(o => x >= o.minX && x <= o.maxX && z >= o.minZ && z <= o.maxZ && pointInRing(x, z, o.r));
}

