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
import { Line, pointInRing, segDist, type Builder, type P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import fixture from './fixtures/undercroft-rail.json';
import { lostDeck } from '../terrain/lost-deck';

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
  /** false: no drawn lid; the board's own ground (or a building) covers the whole span. */
  lid?: boolean;
  /** Mouths (scene metres, 1.5 m tolerance) with no recess: a street stands on the ground over the
   * tunnel right to the headwall, so there is no slot to cover (the CTR's south-east mouth). */
  flush?: P2[];
  /** Retaining walls drawn as structure beside a mouth, along the edge of the ground under a street
   * where decks stop the terrain's own wall cuts. Each line is walked with the street on its left
   * seen from above (x east, z south). No ground or deck height changes. */
  retaining?: P2[][];
}

export const COVERED: CoveredSpec[] = [
  {
    id: 'ns-gwcc-plaza', name: 'Norfolk Southern under Georgia International Plaza',
    // The lost-deck ground (terrain/lost-deck.ts) is the plaza over the span: portals only.
    spans: [[-571.21, -532.64], [-566.52, -307.01], [-562.87, -532.13]], lid: false,
    evidence: 'Three NS mains between GWCC Building B and the main halls, then under the plaza (on the Red Deck garage) and the Red Deck to Centennial Olympic Park Dr (OSM 40741534 tunnel=yes; Sam\'s marks 2026-11-28).',
  },
  {
    id: 'csx-ctr', name: 'CSX under Centennial Olympic Park Dr, the Omni and The CTR', spans: [[-367.71, -592.44]],
    // Its south-east mouth is under the street on the raised plaza (Sam, 2026-12-01).
    flush: [[-273.76, -344.77]],
    // The street's south edge either side of that mouth, open where the steps go down (x -347..-340).
    retaining: [
      [[-353, -284], [-347.5, -289]], [[-339.5, -296], [-328, -303], [-309, -314], [-285, -334], [-281, -342]],
      [[-266, -348], [-262, -352], [-232, -378]],
    ],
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
/** No lid this close to a flush mouth (its street stands on the ground over the tunnel). */
const FLUSH_BARE_M = 30;
const HEADWALL_M = 1.4;
/** An NS portal's headwall reaches past the cut walls beside its outer tracks (6.5 m out), so no notch
 * opens between its end and theirs; the ground behind it is filled level with the deck over it. */
const NS_WING_M = 6.5, NS_FILL_M = 7;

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
  /** No recess: the ground over the tunnel is the street, flush to the headwall (CoveredSpec.flush). */
  flush?: boolean;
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

/** How far in front of an NS headwall the recess track starts. The slot opens 1 m out, and the open
 * track's last 2 m quad over it is dropped, so it stops up to 3 m out: the two overlap (0.15 m apart). */
const MOUTH_LEAD_M = 3;

/** How far outside a mouth its bed is read (metres along the track). */
const MOUTH_SAMPLE_M = 3;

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

/** Plans for every covered span, with mouth heights from `height` and extensions along `rail`.
 * None while the lost deck is off (release 27): no lids, portals, covered track or ghosts. The
 * Norfolk Southern portals need the raised plaza, and the CSX ones wait for the street over them. */
export function coveredPlans(height: Height, rail: readonly TransportRun[] = []): CoveredPlan[] {
  const plans: CoveredPlan[] = [];
  for (const spec of lostDeck.on ? COVERED : []) {
    const tracks: CoveredTrack[] = [];
    for (const start of spec.spans) {
      const span = COVERED_SPANS.find(s => near(s.pts[0], start, 1));
      if (!span) throw new Error(`Covered span ${spec.id}: no fixture span starts at ${start}`);
      const line = new Line(span.pts);
      // The bed is read just outside each mouth, on the track the train arrives on: at the mouth
      // itself the ground can already be the deck standing over the portal (the lost deck).
      const out = (p: ReturnType<Line['at']>, sign: number) => ({ ...p, x: p.x + p.dx * sign * MOUTH_SAMPLE_M, z: p.z + p.dz * sign * MOUTH_SAMPLE_M });
      const shift = spec.lid === false ? 1 : 0; // only the NS span stands under the lost deck
      // Under the lost deck the bed is the approach's own: the lowest tread 3-12 m out. Read from the
      // uncarved ground, one sample 3 m out sat on the slope up to the deck (1.2 m high at the south
      // mouth), and the recess slot's floor stood that high in front of the headwall.
      const approachBed = (p: ReturnType<Line['at']>, sign: number) => {
        let low: number | null = null;
        for (let d = MOUTH_SAMPLE_M; d <= 12; d++) {
          const y = treadAt(height, { ...p, x: p.x + p.dx * sign * d, z: p.z + p.dz * sign * d });
          if (y !== null && Number.isFinite(y)) low = low === null ? y : Math.min(low, y);
        }
        return low;
      };
      // A flush mouth sits under a street on the raised ground: its bed is the approach's too.
      const flushAt = (p: { x: number; z: number }) => (spec.flush ?? []).some(f => near(f, [p.x, p.z], 1.5));
      const a = (shift || flushAt(line.at(0)) ? approachBed(line.at(0), -1) : null) ?? treadAt(height, line.at(0));
      const b = (shift || flushAt(line.at(line.length)) ? approachBed(line.at(line.length), 1) : null) ?? treadAt(height, line.at(line.length));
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
    const flush = (p: P2) => (spec.flush ?? []).some(f => near(f, p, 1.5));
    const portals: [Portal, Portal] = [
      { x: ends[0].x, z: ends[0].z, dx: ends[0].dx, dz: ends[0].dz, half, bed: beds[0], depth: flush([ends[0].x, ends[0].z]) ? 1 : RECESS_M, flush: flush([ends[0].x, ends[0].z]) },
      { x: ends[1].x, z: ends[1].z, dx: -ends[1].dx, dz: -ends[1].dz, half, bed: beds[1], depth: flush([ends[1].x, ends[1].z]) ? 1 : RECESS_M, flush: flush([ends[1].x, ends[1].z]) },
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
    if (p.flush) continue;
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
    let pts = track.span.pts;
    const a = freightAt(pts[0]), b = freightAt(pts[pts.length - 1]);
    // Under the lost deck the recess slot opens 1 m in front of the headwall, and the open track, with
    // no ground under its last quad, stops up to 3 m out: the recess track starts there, so the two meet with no gap
    // (Sam: "the rail is disconnected"). No freight runs here, so no chainage moves.
    const lead = plan.spec.lid === false ? MOUTH_LEAD_M : 0;
    if (lead) {
      const out = (p: P2, q: P2): P2 => { const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; return [p[0] + (p[0] - q[0]) / l * lead, p[1] + (p[1] - q[1]) / l * lead]; };
      pts = [out(pts[0], pts[1]), ...pts, out(pts[pts.length - 1], pts[pts.length - 2])];
    }
    runs.push({
      kind: 'ground', cls: 'standard_gauge', name: plan.spec.name, pts,
      freightS: a !== undefined && b !== undefined ? [a, b] : undefined,
      bedAt: (x, z) => bedAlong(track, project(track.line, x, z)),
      // Each end draws into its own portal's recess (The CTR's two differ: 3 m and 8 m).
      drawEnds: plan.spec.extend ? 0 : [depthAt(plan, pts[0]) + lead, depthAt(plan, pts[pts.length - 1]) + lead],
      // The open tracks at each mouth leave those metres to this one: drawn twice, out of phase, the
      // rails jogged and the ballast seamed 3 m out (south portal, 2026-11-30).
      // 5 cm short of the lead, so the two overlap rather than meet on one edge (a hairline gap).
      trimOthers: lead ? [{ at: track.span.pts[0], m: lead - 0.05 }, { at: track.span.pts[track.span.pts.length - 1], m: lead - 0.05 }] : undefined,
    });
  }
  return runs;
}

/** The recess depth of the portal nearest a span end. */
function depthAt(plan: CoveredPlan, p: P2) {
  return plan.portals.reduce((a, b) => (Math.hypot(b.x - p[0], b.z - p[1]) < Math.hypot(a.x - p[0], a.z - p[1]) ? b : a)).depth;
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
function drawPortal(b: Builder, p: Portal, terrain: (x: number, z: number) => number | null, wing = HEADWALL_M) {
  const nx = -p.dz, nz = p.dx; // left of the heading into the lid
  const at = (along: number, across: number, y: number) => [p.x + p.dx * along + nx * across, y, p.z + p.dz * along + nz * across];
  const top = p.bed + CLEARANCE_M, wall = p.half + wing;
  // The headwall rises to the deck over the opening, or to the ground behind it where that is higher.
  let crown = top + DECK_M;
  // A flush mouth's headwall tops out at the street over it, no higher: its wings stood up as a
  // post where the ground beside the street rises (coordinator, 2026-12-02).
  for (const across of p.flush ? [0] : [-wall, 0, wall]) {
    const g = terrain(p.x + p.dx * (p.depth + 1) + nx * across, p.z + p.dz * (p.depth + 1) + nz * across);
    if (g !== null) crown = Math.max(crown, Math.min(g + (p.flush ? 0 : 0.3), top + 12));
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

/** The wall stands this far out from the line and its coping reaches this far back over it: the 5 m
 * ground grid steps down within that band. The street's level is read STREET_BACK_M behind. */
const RETAIN_OUT_M = 3, RETAIN_BACK_M = 3, STREET_BACK_M = 5, RETAIN_STEP_M = 2;

function drawRetaining(b: Builder, line: readonly P2[], terrain: (x: number, z: number) => number | null, foot: number,
  covers: (x: number, z: number) => boolean) {
  const stations: { x: number; z: number; nx: number; nz: number; top: number; out: number }[] = [];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], len = Math.hypot(bx - ax, bz - az);
    // Out of the street: to the right of the walk.
    const nx = -(bz - az) / len, nz = (bx - ax) / len, n = Math.max(1, Math.ceil(len / RETAIN_STEP_M));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
      // Out as far as a building allows (it ran over the garage roof); where one stands on the line
      // itself, the building is the wall.
      let out = 0;
      while (out <= RETAIN_OUT_M && !covers(x + nx * out, z + nz * out)) out += 0.25;
      stations.push({ x, z, nx, nz, top: terrain(x - nx * STREET_BACK_M, z - nz * STREET_BACK_M) ?? NaN, out: Math.min(RETAIN_OUT_M, out - 0.25) });
    }
  }
  // One calm coping line: the street's level, averaged along the wall, and never under the ground
  // the coping covers (it showed through, 2026-12-03). Each station reads a station's length either
  // way, so the straight coping between two stations clears it too.
  const under = (i: number) => {
    const q = stations[i];
    let high = -Infinity;
    for (let along = -RETAIN_STEP_M; along <= RETAIN_STEP_M; along += 0.5) for (let out = -RETAIN_BACK_M; out <= Math.max(0, q.out); out += 0.5) {
      const y = terrain(q.x - q.nz * along + q.nx * out, q.z + q.nx * along + q.nz * out);
      if (y !== null) high = Math.max(high, y);
    }
    return high;
  };
  const level = stations.map((_, i) => {
    const near = stations.slice(Math.max(0, i - 3), i + 4).map(q => q.top).filter(Number.isFinite);
    return near.length ? Math.max(near.reduce((t, v) => t + v, 0) / near.length + 0.15, under(i) + 0.05) : NaN;
  });
  const at = (i: number, out: number, y: number) => [stations[i].x + stations[i].nx * out, y, stations[i].z + stations[i].nz * out];
  const wall = (p: number[], q: number[], r: number[], t: number[]) => { b.quad(p, q, r, t, WALL); b.quad(p, t, r, q, WALL); };
  const drawn = (i: number) => i >= 0 && i < stations.length && Number.isFinite(level[i]) && stations[i].out >= 0;
  for (let i = 1; i < stations.length; i++) {
    if (!drawn(i - 1) || !drawn(i)) continue;
    const a = level[i - 1], c = level[i], p = stations[i - 1].out, q = stations[i].out;
    wall(at(i - 1, p, foot), at(i, q, foot), at(i, q, c), at(i - 1, p, a));
    facing(b, 1, at(i - 1, -RETAIN_BACK_M, a), at(i, -RETAIN_BACK_M, c), at(i, q, c), at(i - 1, p, a), FACE);
  }
  // Closed ends, at the line's ends and where a building takes over.
  for (let i = 0; i < stations.length; i++) if (drawn(i) && (!drawn(i - 1) || !drawn(i + 1)))
    wall(at(i, -RETAIN_BACK_M, foot), at(i, stations[i].out, foot), at(i, stations[i].out, level[i]), at(i, -RETAIN_BACK_M, level[i]));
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
    for (const p of plan.portals) { drawPortal(b, p, terrain, p.flush ? FLUSH_WING_M : plan.spec.lid === false ? NS_WING_M : HEADWALL_M); stats.portals++; }
    const flushBeds = plan.portals.filter(p => p.flush).map(p => p.bed);
    if (flushBeds.length) for (const line of plan.spec.retaining ?? []) drawRetaining(b, line, terrain, Math.min(...flushBeds) - 1, covers);
    const axis = plan.axis, len = axis.length, half = plan.half + HEADWALL_M;
    const deck = (s: number) => soffitAt(plan, s) + DECK_M;
    // The lid is needed wherever nothing drawn already covers the track: no building over it and
    // the ground below the deck. It starts behind each portal's headwall.
    const needs = (s: number) => {
      if (plan.spec.lid === false) return false;
      // Under the street over a flush mouth the ground is the cover: no slab on top of it.
      if ((plan.portals[1].flush && len - s < FLUSH_BARE_M) || (plan.portals[0].flush && s < FLUSH_BARE_M)) return false;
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

/** Whether a building in `buildings` stands over a point (its outer ring). */
export function buildingCover(buildings: readonly { rings: P2[][] }[]) {
  const boxes = buildings.filter(b => b.rings[0]?.length >= 3).map(b => {
    const r = b.rings[0];
    return { r, minX: Math.min(...r.map(p => p[0])), maxX: Math.max(...r.map(p => p[0])), minZ: Math.min(...r.map(p => p[1])), maxZ: Math.max(...r.map(p => p[1])) };
  });
  return (x: number, z: number) => boxes.some(o => x >= o.minX && x <= o.maxX && z >= o.minZ && z <= o.maxZ && pointInRing(x, z, o.r));
}

/** Whether a point lies within `reachM` of an NS portal's mouth (under the lost deck). */
export function nearNsMouth(plans: readonly CoveredPlan[], reachM = 25) {
  const mouths = plans.filter(p => p.spec.lid === false).flatMap(p => p.portals);
  return (x: number, z: number) => mouths.some(p => Math.hypot(x - p.x, z - p.z) < reachM + p.half);
}

/** How far out an NS portal's apron reaches, and how much of it stays flat at the bed. */
const APRON_M = 8, APRON_FLAT_M = 3;

/** How far behind a flush mouth (under the street) the ground is held at the street's own level,
 * and how far to each side. The rail cut's corridor ran on 5-10 m past the headwall under the
 * street, leaving a dark notch in it (coordinator, 2026-12-02). */
const FLUSH_FILL_M = 18, FLUSH_SIDE_M = 14;
/** A flush mouth's headwall runs on each side as the street's retaining wall, top at the street:
 * the ground steps from the street to the cut floor behind one straight face, not in shards. */
const FLUSH_WING_M = 12;

/** Grade yields that keep the ground over a flush mouth level with the street: the cut corridors
 * stop at the headwall. The level is the ground FLUSH_FILL_M further in, where nothing was cut. */
export function flushMouthYields(plans: readonly CoveredPlan[], height: Height) {
  const out: { grade?: boolean; ring: [number, number][]; floor: (x: number, z: number, orig?: number) => number }[] = [];
  for (const plan of plans) for (const p of plan.portals) {
    if (!p.flush) continue;
    const nx = -p.dz, nz = p.dx, w = p.half + FLUSH_SIDE_M;
    const at = (d: number, c: number): [number, number] => [p.x + p.dx * d + nx * c, p.z + p.dz * d + nz * c];
    const level = height(p.x + p.dx * FLUSH_FILL_M, p.z + p.dz * FLUSH_FILL_M);
    if (level === null || !Number.isFinite(level)) continue;
    // Raise the notch to the street's level; ground already higher stays as it is.
    out.push({ grade: true, ring: [at(0.3, -w), at(0.3, w), at(FLUSH_FILL_M, w), at(FLUSH_FILL_M, -w)], floor: (x, z, orig) => (orig === undefined ? level : Math.max(orig, level)) });
  }
  return out;
}

/**
 * Aprons in front of the portals under the lost deck (Sam, 2026-11-30: "a bump, and the rail is
 * disconnected"): the ground track draped on terrain that still ramped up to the deck behind the
 * mouth, from the bed 3 m out to 3.8 m above it at the headwall. Each apron is a cut as wide as the
 * opening: flat at the bed for APRON_FLAT_M, then blending back to the ground by APRON_M, so the open
 * track runs on one level straight into the recess.
 */
export function portalApronYields(plans: readonly CoveredPlan[], height?: Height) {
  const out: { grade?: boolean; ring: [number, number][]; floor: (x: number, z: number, orig?: number) => number }[] = [];
  for (const plan of plans) {
    if (plan.spec.lid !== false) continue;
    for (const p of plan.portals) {
      // Wide enough for the outer tracks' full strips (the headwall, wider still, covers the margin).
      const nx = -p.dz, nz = p.dx, w = p.half + TRACK_HALF_M;
      // Outward from the face is -d; a little inside so the apron meets the recess slot.
      const at = (d: number, c: number): [number, number] => [p.x + p.dx * d + nx * c, p.z + p.dz * d + nz * c];
      // The floor is the approach's own bed: the lowest ground 3-12 m out along the track. Read before
      // the ground is carved, the plan's bed sits on the slope up to the deck (1.2 m high at the
      // south mouth), and the apron left that much ground over the recess track's start.
      let floor = p.bed;
      if (height) for (let d = 3; d <= 12; d++) {
        const y = height(p.x - p.dx * d, p.z - p.dz * d);
        if (y !== null && Number.isFinite(y)) floor = Math.min(floor, y);
      }
      const bed = floor - 0.15;
      // A recess too shallow for a slot (coveredSlots: under 2 m) keeps its floor at the bed to just
      // behind its back face: the ground ramping up from 0.5 m in to the deck behind stood in the
      // opening in front of it (north portal, 2026-11-30).
      const inside = p.depth < 2 ? p.depth + 0.3 : 0.5;
      out.push({ ring: [at(0.5, -w), at(0.5, w), at(-APRON_FLAT_M, w), at(-APRON_FLAT_M, -w)], floor: () => bed });
      if (inside > 0.5) out.push({ ring: [at(inside, -p.half), at(inside, p.half), at(0.5, p.half), at(0.5, -p.half)], floor: () => bed });
      // Behind the headwall, beside the opening and over it, the ground is the deck's: read NS_FILL_M
      // further in. It sloped from the plaza down to the cut floor at the wall's end: a notch 7 m deep
      // beside the headwall (coordinator, 2026-11-30: 'one flat deck').
      if (height) {
        // Beside the opening from the headwall's back; over it only behind the recess, or the recess
        // slot's skirts rose to the deck in front of its dark walls (north portal, 2026-11-30).
        const wide = p.half + NS_WING_M, open = p.half + 0.3, back = Math.max(p.depth, inside) + 0.5, far = Math.max(NS_FILL_M, back + 3);
        const fill = (x: number, z: number, orig?: number) => {
          const d = (x - p.x) * p.dx + (z - p.z) * p.dz, k = far + 1 - d;
          const y = height(x + p.dx * k, z + p.dz * k);
          return y !== null && Number.isFinite(y) ? y : orig ?? bed;
        };
        for (const [c0, c1, d0] of [[-wide, -open, 0.7], [open, wide, 0.7], [-open, open, back]] as const)
          out.push({ grade: true, ring: [at(d0, c0), at(d0, c1), at(far, c1), at(far, c0)], floor: fill });
      }
      out.push({
        ring: [at(-APRON_FLAT_M, -w), at(-APRON_FLAT_M, w), at(-APRON_M, w), at(-APRON_M, -w)],
        floor: (x, z, orig) => {
          const d = -((x - p.x) * p.dx + (z - p.z) * p.dz), t = Math.max(0, Math.min(1, (d - APRON_FLAT_M) / (APRON_M - APRON_FLAT_M)));
          const k = t * t * (3 - 2 * t);
          return orig === undefined ? bed : Math.min(orig, bed + (orig - bed) * k);
        },
      });
    }
  }
  return out;
}
