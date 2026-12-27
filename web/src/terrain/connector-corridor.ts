import { deeringBranch, deeringDonor, deeringThrough, deeringSection, deeringStations } from '../../../pipeline/prototypes/highway-four/deering';
import ownerFile from './connector-owners.json';
import eastWays from '../../../pipeline/prototypes/highway-four/east-ways.json';
import midtownWays from '../city/fixtures/midtown-connector/ways.json';
import downtownWays from '../../../pipeline/prototypes/connector-footprint/ways.json';
import { Line, type P2 } from '../vignette/geom';
import { PlacementIndex } from '../vignette/spatial';
import { surveyedEdges } from './connector-survey';
import { connectorLanes, type ConnectorDirection } from './connector-lanes';

type Kind = 'ground' | 'bridge' | 'tunnel';
/** `road` names a freeway other than the Connector (I-20, road kit step 3): the Connector's surveyed
 * edges and lane data never apply to it. */
type Way = { version: number; lanes: number; link: boolean; kind: Kind; hov: boolean; road?: 'I-20'; pts: P2[] };
export interface Ribbon extends Way {
  id: number;
  key: string;
  line: Line;
  /** Directed mainline metres at this ribbon's first node, relative to Georgia State. */
  station0?: number;
  rows: Section[];
  direction: ConnectorDirection;
}
export interface Section {
  s: number;
  inner: P2;
  outer: P2;
  /** Where this edge is shared with a sibling at a merge or diverge: the owner draws one dashed
   * lane line ('dash') and the other branch draws none ('none'). Unset: an ordinary edge line. */
  joined?: { inner?: 'dash' | 'none'; outer?: 'dash' | 'none'; innerWith?: Ribbon; outerWith?: Ribbon };
  /** Metres of this section, measured in from that edge, that lie under a sibling that owns
   * the surface there: a shared option lane before the gore opens. Paint and deck treads stop
   * at the owner's edge (paintedSection); traffic keeps the whole section. */
  covered?: { inner?: number; outer?: number };
  /** A lane add or drop taper (road kit, primitive 4): metres of this section, at that edge, that
   * are the lane still opening (an edge add), or `split` where one lane widens into two from the
   * middle. Paint draws the opening lane's line from it. */
  /** `shoulder`: on a branch taper, the deck shoulder on the added side, metres (the branch's at
   * the node easing to the carriageway's own), so its wall runs on from the branch's wall. */
  added?: { inner?: number; outer?: number; split?: boolean; k?: number; shoulder?: number };
  /** On a taper row, the section before widening: traffic keeps driving its own lane there
   * (connector-traffic-routes.ts); only the pavement widens. */
  lanes?: { inner: P2; outer: P2 };
}
type End = { ribbon: Ribbon; start: boolean; offset: number };
type Joint = { incoming: End[]; outgoing: End[] };
export const mix = (a: P2, b: P2, f: number): P2 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
export const stripePoint = (row: Section, fraction: number) => mix(row.inner, row.outer, fraction);
/** The part of a section that is drawn: without what a sibling covers (one surface owner). */
export function paintedSection(row: Section): Section {
  const a = row.covered?.inner ?? 0, b = row.covered?.outer ?? 0;
  if (!a && !b) return row;
  const w = Math.hypot(row.outer[0] - row.inner[0], row.outer[1] - row.inner[1]) || 1;
  const f0 = Math.min(1, a / w), f1 = Math.max(f0, 1 - b / w);
  return { s: row.s, inner: mix(row.inner, row.outer, f0), outer: mix(row.inner, row.outer, f1), joined: row.joined };
}
const rawWays = { ...downtownWays, ...midtownWays, ...eastWays };
const joints = new Map<string, Joint>();
const sourceEnds = new Set(
  Object.values(rawWays).flatMap((w) => [w.pts[0].join(','), w.pts.at(-1)!.join(',')]),
);
// Ramp 181272994 has turn:lanes=none|merge_to_left. By its last node the
// single lane is already hard against the I-20 shoulder. Start the 90 m
// closure on the ramp itself, at the last source vertex with that much room.
const mergeLeft = '181272994';
sourceEnds.add(rawWays[mergeLeft].pts[1].join(','));
export const ribbons: Ribbon[] = [];
/** Ways OSM tags as tunnels that are really open freeway under a wide street deck: the
 * Fifth Street park deck (51 m, lidar) over the Connector. Drawn and driven as ground; the deck
 * is Fifth Street's own profiled run (landbridges.json). */
const UNDER_LAND_BRIDGE = new Set(['560940890', '560940891']);
for (const [id, raw] of Object.entries(rawWays)) {
  const way = UNDER_LAND_BRIDGE.has(id) ? { ...(raw as Way), kind: 'ground' as Kind } : raw as Way;
  let first = 0;
  for (let i = 1; i < way.pts.length; i++) {
    if (i < way.pts.length - 1 && !sourceEnds.has(way.pts[i].join(','))) continue;
    const pts = way.pts.slice(first, i + 1);
    // The SB managed entrance joins an internal OSM node at Edgewood. The
    // five general lanes and its contiguous HOV lane continue to the right entrance.
    const lanes = id === mergeLeft && first >= 1 ? 1 : (Number(id) === 38945231 && first > 0) || Number(id) === 1450888995 ? 6 : way.lanes;
    const ribbon: Ribbon = {
      ...way,
      id: Number(id),
      key: id + '/' + first,
      lanes,
      pts,
      line: new Line(pts),
      rows: [],
      direction: pts.at(-1)![1] < pts[0][1] ? 'northbound' : 'southbound',
    };
    ribbons.push(ribbon);
    for (const start of [true, false]) {
      const key = (start ? pts[0] : pts.at(-1)!).join(',');
      const joint = joints.get(key) ?? { incoming: [], outgoing: [] };
      (start ? joint.outgoing : joint.incoming).push({ ribbon, start, offset: 0 });
      joints.set(key, joint);
    }
    first = i;
  }
}

// Each Georgia State crossing supplies a fixed origin even as boards or source
// ways are added upstream. Links retain their own distance from the ramp start.
for (const id of [119686423, 316454382]) {
  const origin = ribbons.find(r => r.id === id)!;
  origin.station0 = 0;
  for (const forward of [true, false]) {
    let r = origin;
    while (true) {
      const endpoint = forward ? r.pts.at(-1)! : r.pts[0];
      const joint = joints.get(endpoint.join(','))!;
      const mains = (forward ? joint.outgoing : joint.incoming).filter(e => !e.ribbon.link);
      if (mains.length !== 1) break;
      const next = mains[0].ribbon;
      if (next.station0 !== undefined) break;
      next.station0 = forward ? r.station0! + r.line.length : r.station0! - next.line.length;
      r = next;
    }
  }
}

function frame(r: Ribbon, s: number) {
  const a = r.line.at(s - 2),
    b = r.line.at(s + 2),
    p = r.line.at(s);
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: p.x, z: p.z, rx: (a.z - b.z) / length, rz: (b.x - a.x) / length };
}

function typical(r: Ribbon, s: number): Section {
  const { x, z, rx, rz } = frame(r, s),
    half = (r.lanes * 3.55) / 2;
  return { s, inner: [x - rx * half, z - rz * half], outer: [x + rx * half, z + rz * half] };
}

// At a branching node the OSM centrelines share a point even when the
// physical carriageways are already side by side. Intersect the local normal
// with the surveyed median-side edge before assigning any of the lane slots.
const picksFor = (direction: ConnectorDirection) =>
  surveyedEdges.filter((p) => {
    const r = ribbons.find((w) => w.id === p.way);
    return r && !r.link && !r.road && r.direction === direction;
  });
const mainEdges = { northbound: picksFor('northbound'), southbound: picksFor('southbound') };
function jointBoundary(r: Ribbon, s: number, picks: P2[]) {
  const f = frame(r, s);
  const along = (p: P2) => (p[0] - f.x) * f.rz - (p[1] - f.z) * f.rx;
  const near = picks
    .filter((p) => Math.hypot(p[0] - f.x, p[1] - f.z) < 210)
    .sort((a, b) => along(a) - along(b));
  const i = near.findIndex((p) => along(p) >= 0);
  if (i <= 0) return undefined;
  const a = near[i - 1],
    b = near[i],
    u = along(a),
    v = along(b);
  return mix(a, b, -u / (v - u || 1));
}
function junctionSection(trunk: End, ends: End[]) {
  const r = trunk.ribbon,
    s = trunk.start ? 0 : r.line.length,
    row = typical(r, s);
  const f = frame(r, s),
    width = r.lanes * 3.55;
  if (!r.link) {
    // The surveyed median edges are the Connector's: another freeway keeps its typical section.
    if (r.road) return row;
    // Across a median-side HOV split the outside edge continues straight.
    const outside = ends.some((e) => e.ribbon.hov);
    const picks = mainEdges[r.direction].map((p) => (outside ? p.outer : p.inner));
    const edge = jointBoundary(r, s, picks);
    if (!edge) return row;
    const inner: P2 = outside ? [edge[0] - f.rx * width, edge[1] - f.rz * width] : edge;
    return { s, inner, outer: [inner[0] + f.rx * width, inner[1] + f.rz * width] as P2 };
  }
  // Short consecutive ramp ways can have separate bridge tags along one physical
  // lane. Carry the stripe across those metadata boundaries without recentering.
  const family = new Set<number>();
  function walk(e: End, remaining: number) {
    if (family.has(e.ribbon.id) || remaining <= 0 || !e.ribbon.link || e.ribbon.lanes !== r.lanes)
      return;
    family.add(e.ribbon.id);
    const end = (e.start ? e.ribbon.pts.at(-1)! : e.ribbon.pts[0]).join(',');
    const j = joints.get(end)!;
    if (j.incoming.length === 1 && j.outgoing.length === 1)
      walk((e.start ? j.outgoing : j.incoming)[0], remaining - e.ribbon.line.length);
  }
  ends.forEach((e) => walk(e, 220));
  const observations = surveyedEdges.filter((p) => family.has(p.way));
  const inner = jointBoundary(
      r,
      s,
      observations.map((p) => p.inner),
    ),
    outer = jointBoundary(
      r,
      s,
      observations.map((p) => p.outer),
    );
  return inner && outer ? { s, inner, outer } : row;
}
const pins = new Map<Ribbon, Section[]>(ribbons.map((r) => [r, []]));
export interface LaneEnd {
  ribbon: Ribbon;
  lane: number;
}
export const laneKey = ({ ribbon, lane }: LaneEnd) => ribbon.key + '/' + lane;
export const successors = new Map<string, LaneEnd[]>();
for (const joint of joints.values()) {
  const all = [...joint.incoming, ...joint.outgoing];
  // The widest mainline supplies the common stripe grid. Outer slip lanes share
  // their exit choice at the nose. Median-side HOV ramps take the inside slot.
  const trunk = all.reduce((a, b) =>
    (a.ribbon.link === b.ribbon.link ? a.ribbon.lanes >= b.ribbon.lanes : !a.ribbon.link) ? a : b,
  );
  const total = trunk.ribbon.lanes;
  const basis = junctionSection(trunk, all);
  for (const side of [joint.incoming, joint.outgoing]) {
    const ordered = side.slice().sort((a, b) => {
      const f = frame(trunk.ribbon, trunk.start ? 0 : trunk.ribbon.line.length);
      const sideOf = (e: End) => {
        const s = e.start ? 16 : e.ribbon.line.length - 16,
          p = e.ribbon.line.at(s);
        return (p.x - f.x) * f.rx + (p.z - f.z) * f.rz;
      };
      return sideOf(a) - sideOf(b);
    });
    let assigned = 0;
    for (const e of ordered) {
      const leftRamp = e.ribbon.hov;
      const medianBranch = side.some((o) => o !== e && o.ribbon.hov);
      e.offset =
        e === trunk
          ? 0
          : e.ribbon.link && !leftRamp
            ? total - e.ribbon.lanes
            : !e.ribbon.link && medianBranch
              ? Math.min(1, total - e.ribbon.lanes)
              : 0;
      if (trunk.ribbon.link || side.filter(branch => !branch.ribbon.link).length > 1) e.offset = Math.min(assigned, total - e.ribbon.lanes);
      if (trunk.ribbon.id === deeringDonor && !trunk.start && e.start) {
        if (e.ribbon.id === deeringBranch) e.offset = 0;
        if (e.ribbon.id === deeringThrough) e.offset = 2;
      }
      assigned += e.ribbon.lanes;
      const s = e.start ? 0 : e.ribbon.line.length;
      pins.get(e.ribbon)!.push({
        s,
        inner: stripePoint(basis, e.offset / total),
        outer: stripePoint(basis, (e.offset + e.ribbon.lanes) / total),
      });
      if (e.ribbon.link && !trunk.ribbon.link) e.ribbon.direction = trunk.ribbon.direction;
    }
  }
  for (const from of joint.incoming)
    for (let i = 0; i < from.ribbon.lanes; i++) {
      const to: LaneEnd[] = [];
      for (const end of joint.outgoing) {
        const lane = from.offset + i - end.offset;
        if (lane >= 0 && lane < end.ribbon.lanes) to.push({ ribbon: end.ribbon, lane });
      }
      successors.set(laneKey({ ribbon: from.ribbon, lane: i }), to);
    }
}

export function alongOn(r: Pick<Ribbon, "pts" | "line">, p: P2) {
  // Squared distances, and a segment whose box lies farther than the best so far is skipped (deck
  // builds ask this per station and probe); the winner's distance is measured as before.
  let best = Infinity, at = 0, fat = 0;
  const [x, z] = p, pts = r.pts;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const ox = x < Math.min(a[0], b[0]) ? Math.min(a[0], b[0]) - x : x > Math.max(a[0], b[0]) ? x - Math.max(a[0], b[0]) : 0;
    const oz = z < Math.min(a[1], b[1]) ? Math.min(a[1], b[1]) - z : z > Math.max(a[1], b[1]) ? z - Math.max(a[1], b[1]) : 0;
    if (ox * ox + oz * oz > best) continue;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    const ex = a[0] + dx * f - x, ez = a[1] + dz * f - z, d2 = ex * ex + ez * ez;
    if (d2 < best) { best = d2; at = i; fat = f; }
  }
  if (!at) return { s: 0, distance: Infinity };
  const a = pts[at - 1], b = pts[at];
  return { s: r.line.cum[at - 1] + fat * (r.line.cum[at] - r.line.cum[at - 1]), distance: Math.hypot(a[0] + (b[0] - a[0]) * fat - x, a[1] + (b[1] - a[1]) * fat - z) };
}

// At Georgia State a mapped junction lies *within* the measured span. Each
// approach owns its actual subset of that cross-section, including the SB choice.
const underRail: Record<number, [number, number]> = {
  949112684: [0, 5],
  39160892: [5, 7],
  119686423: [0, 7],
  316454382: [0, 7],
  119686426: [0, 6],
  9236888: [5, 7],
};
const railStation = (p: P2) => (p[0] - 760) * 0.8 - (p[1] - 545) * 0.6;
function measured(r: Ribbon, s: number, station: number) {
  const [first, last] = underRail[r.id],
    lanes = connectorLanes(r.direction, Math.max(-76, Math.min(77, station)))!;
  return { s, inner: lanes.edges[first], outer: lanes.edges[last] };
}

// Survey cross-sections are inserted on the source polyline, preserving every
// original bend. Interpolate the lateral correction rather than cutting a chord
// across a curve between two widely spaced measurements.
for (const pick of surveyedEdges) {
  const midpoint = mix(pick.inner, pick.outer, 0.5);
  const r = ribbons
    .filter((w) => w.id === pick.way)
    .sort((a, b) => alongOn(a, midpoint).distance - alongOn(b, midpoint).distance)[0];
  if (!r) continue;
  const s = alongOn(r, mix(pick.inner, pick.outer, 0.5)).s;
  if (s > 0.1 && s < r.line.length - 0.1) pins.get(r)!.push({ s, inner: pick.inner, outer: pick.outer });
}
const index = new PlacementIndex<Ribbon>();
/** Rows that are measured, not inferred: the rail-crossing section and the surveyed edges.
 * The one-surface-owner pass never moves them. */
const fixedRows = new Set<Section>();
for (const r of ribbons) {
  const anchors = pins.get(r)!;
  if (underRail[r.id]) {
    for (let i = 1; i < r.pts.length; i++) {
      const a = railStation(r.pts[i - 1]),
        b = railStation(r.pts[i]);
      for (const station of [-76, 77]) {
        const f = (station - a) / (b - a);
        if (f > 0 && f < 1) {
          const s = r.line.cum[i - 1] + f * (r.line.cum[i] - r.line.cum[i - 1]);
          anchors.push(measured(r, s, station));
        }
      }
    }
  }
  anchors.sort((a, b) => a.s - b.s);
  const stations = new Set([...r.line.cum, ...anchors.map((a) => a.s), ...deeringStations(r.id).filter(s=>s>0 && s<r.line.length)]);
  for (const p of anchors)
    for (const delta of [-50, 50]) {
      const s = p.s + delta;
      if (s > 0 && s < r.line.length && anchors.every((a) => Math.abs(s - a.s) >= 49.99)) {
        stations.add(s);
      }
    }
  // Paint, structural treads and lane centre paths share these sections.
  // Continue the eight-metre sampling grid through source way boundaries.
  const start = r.station0 ?? 0;
  for (let station = (Math.floor(start / 8) + 1) * 8; station < start + r.line.length; station += 8)
    stations.add(station - start);
  for (const s of [...stations].sort((a, b) => a - b)) {
    const row = typical(r, s),
      p = r.line.at(s),
      station = railStation([p.x, p.z]);
    if (underRail[r.id] && station >= -76 - 1e-6 && station <= 77 + 1e-6) {
      const row = measured(r, s, station);
      fixedRows.add(row);
      r.rows.push(row);
      continue;
    }
    const right = anchors.find((a) => a.s >= s) ?? anchors.at(-1)!;
    const left = anchors[anchors.indexOf(right) - (right.s > s ? 1 : 0)] ?? anchors[0];
    const gap = right.s - left.s;
    const t = gap ? (s - left.s) / gap : 0;
    for (const [anchor, weight] of [
      [left, 1 - t],
      [right, t],
    ] as const) {
      // Long unsurveyed gaps return to the local OSM alignment. Close observed
      // sections carry their correction continuously through the bend.
      const w = gap > (r.link ? 140 : 300) ? Math.max(0, 1 - Math.abs(anchor.s - s) / 50) : weight;
      if (!w) continue;
      const base = typical(r, anchor.s);
      for (const k of ['inner', 'outer'] as const)
        for (const j of [0, 1]) row[k][j] += (anchor[k][j] - base[k][j]) * w;
    }
    const fitted = deeringSection(r.id,row);
    // A surveyed pick inside the way (not a junction pin, which the owner pass may extend).
    if (anchors.some(a => Math.abs(a.s - s) < 1e-6 && a.s > 0.1 && a.s < r.line.length - 0.1)) fixedRows.add(fitted);
    r.rows.push(fitted);
  }
  index.add(r, r.pts, 32);
}

/**
 * One surface owner at merges and diverges (docs/road-kit.md, primitive 5).
 *
 * Sibling ways share their OSM node, so once the 50 m junction blend fades each ribbon's width
 * is laid around its own centreline, and the two lie over each other until the ways separate.
 * The branch that does not own the surface (a link beside a mainline, else the narrower way) is
 * pushed sideways row by row until its edge meets its neighbour's. The push falls to zero where
 * the ways separate on their own, so it never adds a kink. The shared edge is one dashed lane
 * line, and the wedge where the edges part is a gore, painted with chevrons (connector-paint).
 */
export interface Gore {
  /** The joint's node, "x,z" as in the source ways. */
  joint: string;
  left: Ribbon;
  right: Ribbon;
  /** The wedge between the two edges, from where they part to where they are a lane apart. */
  ring: P2[];
}
export const gores: Gore[] = [];
/** Rows moved in the current separation pass. */
let moved = 0;
/** Ribbons with a row moved in the current pass, and in the previous one (null: the first pass). */
let movedRibbons = new Set<Ribbon>(), dirty: Set<Ribbon> | null = null;
const GORE_GAP_M = 3.6, GORE_MAX_M = 150, ZONE_MAX_M = 400, BLEND_M = 60;
/** A push grows at most 1 m per 10 m from a fixed joint (about 6 degrees), so a row at a node
 * never moves and the edge never kinks. Where OSM lane counts do not balance, a branch starts
 * inside its neighbour's lane at the node; it tapers out at this rate (lane tapers, part 4). */
const PUSH_SLOPE = 0.1;
/** Beside a mainline with no shared node, a branch's ends at real joints stay put; 1 m per 4 m. */
const PARALLEL_SLOPE = 0.25;
/** Total sideways push per row, across passes. */
const pushed = new WeakMap<Section, number>();
/** The unit direction of a row's push, and the edge that faces its owner (for the median pass). */
const pushedAlong = new WeakMap<Section, P2>(), facingOwner = new WeakMap<Section, 'inner' | 'outer'>();
/** Record how much of a row stays under its owner after the push (or clear it). */
function cover(row: Section, side: 'inner' | 'outer', metres: number) {
  if (pushed.has(row)) facingOwner.set(row, side);
  const { [side]: _, ...rest } = row.covered ?? {};
  row.covered = metres > 0.02 ? { ...rest, [side]: metres } : Object.keys(rest).length ? rest : undefined;
}
/** Tests: how far the one-surface-owner pass moved this row sideways, in metres. */
export const pushOf = (row: Section) => pushed.get(row) ?? 0;
/** Push a row sideways along unit u by up to t metres, within its cap; returns the push made. */
function push(ribbon: Ribbon, row: Section, u: P2, t: number, cap: number) {
  if (fixedRows.has(row)) return 0;
  // Beside a measured row, and from either end of the ribbon at a real joint (where lanes meet
  // their successors), the push grows from zero, so nothing at a joint moves or kinks.
  for (const q of ribbon.rows) if (fixedRows.has(q)) cap = Math.min(cap, 0.3 * Math.abs(q.s - row.s));
  cap = Math.min(cap, PARALLEL_SLOPE * fixedDistance(ribbon, row.s));
  const done = pushed.get(row) ?? 0, room = Math.max(0, cap - done), m = Math.sign(t) * Math.min(Math.abs(t), room);
  if (Math.abs(m) < 1e-6) return 0;
  for (const k of ['inner', 'outer'] as const) row[k] = [row[k][0] + u[0] * m, row[k][1] + u[1] * m];
  pushed.set(row, done + Math.abs(m));
  movedRibbons.add(ribbon);
  pushedAlong.set(row, [u[0] * Math.sign(m), u[1] * Math.sign(m)]);
  moved++;
  return m;
}

/** A push never closes a median: a moved edge stays this far from traffic running the other way.
 * At Midtown's North Avenue an HOV ramp OSM counts among the mainline's lanes (7 in, 7 plus the
 * ramp out) would otherwise be pushed into the median under the bridge's bent. The median there
 * is 5.0 m between edge lines; a bent column (2.2 m along the lanes) with 1.2 m road clearance
 * each side (road kit, primitive 2) needs 4.6 m, and 6 m keeps every push out of such medians. */
const MEDIAN_M = 6.0;
/** How far a row may move along unit dir before its leading edge comes within MEDIAN_M of a
 * ribbon carrying traffic the other way. */
function medianRoom(ribbon: Ribbon, row: Section, dir: P2) {
  const lead = (row.outer[0] - row.inner[0]) * dir[0] + (row.outer[1] - row.inner[1]) * dir[1] > 0 ? row.outer : row.inner;
  const here = ribbon.line.at(row.s);
  let room = Infinity;
  for (const other of index.at(lead[0], lead[1])) {
    // Traffic the other way on the same level, running alongside (a ramp crossing over or under
    // at another level, or at an angle, is not a median).
    if (other === ribbon || other.kind !== ribbon.kind) continue;
    const there = other.line.at(alongOn(other, lead).s);
    if (here.dx * there.dx + here.dz * there.dz > -0.9) continue;
    for (const edge of [other.rows.map(q => q.inner), other.rows.map(q => q.outer)]) {
      const t = crossing(lead, dir, edge, 40);
      if (t !== undefined && t > -1e-6) room = Math.min(room, t - MEDIAN_M);
    }
  }
  return room;
}

type Step = { ribbon: Ribbon; forward: boolean };
/** A ribbon and the ones that continue it away from the joint through plain chain joints. */
function chainFrom(first: Step) {
  const out = [first];
  for (let length = first.ribbon.line.length; length < ZONE_MAX_M; ) {
    const last = out.at(-1)!;
    const node = (last.forward ? last.ribbon.pts.at(-1)! : last.ribbon.pts[0]).join(',');
    const j = joints.get(node);
    if (!j || j.incoming.length !== 1 || j.outgoing.length !== 1) break;
    const next = (last.forward ? j.outgoing : j.incoming)[0].ribbon;
    if (out.some(o => o.ribbon === next)) break;
    out.push({ ribbon: next, forward: last.forward });
    length += next.line.length;
  }
  return out;
}
/** Rows of a chain in walk order, with the distance walked from the joint. */
function walkRows(chain: Step[]) {
  const out: { row: Section; ribbon: Ribbon; d: number }[] = [];
  let base = 0;
  for (const { ribbon, forward } of chain) {
    const rows = forward ? ribbon.rows : [...ribbon.rows].reverse();
    for (const row of rows) out.push({ row, ribbon, d: base + (forward ? row.s : ribbon.line.length - row.s) });
    base += ribbon.line.length;
  }
  return out;
}
/** Index of the last row at or before s. */
function sectionIndex(r: Ribbon, s: number) {
  let lo = 0, hi = r.rows.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.rows[m].s <= s) lo = m; else hi = m; }
  return lo;
}
/** Signed distance t along unit u from p to the polyline, nearest crossing within reach. */
function crossing(p: P2, u: P2, line: P2[], reach: number) {
  let best: number | undefined;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], ex = b[0] - a[0], ez = b[1] - a[1];
    const den = u[0] * ez - u[1] * ex;
    if (Math.abs(den) < 1e-9) continue;
    const wx = a[0] - p[0], wz = a[1] - p[1];
    const t = (wx * ez - wz * ex) / den, v = (wx * u[1] - wz * u[0]) / den;
    if (v < -1e-9 || v > 1 + 1e-9 || Math.abs(t) > reach) continue;
    if (best === undefined || Math.abs(t) < Math.abs(best)) best = t;
  }
  return best;
}
/** The owner keeps its sections: a mainline over a link, else the wider way, else the first. */
const owns = (a: Ribbon, b: Ribbon) => a.link !== b.link ? !a.link : a.lanes !== b.lanes ? a.lanes > b.lanes : true;
/** Distance from a point on a branch to the nearest mainline at grade. */
function toMainline(r: Ribbon, s: number) {
  const p = r.line.at(s);
  let best = Infinity;
  for (const m of index.at(p.x, p.z)) if (!m.link && m.kind === 'ground') best = Math.min(best, alongOn(m, [p.x, p.z]).distance);
  return best;
}
function separate(joint: string, left: End, right: End, forward: boolean) {
  // Two equal links: the one nearer the mainline keeps its place and the other moves away,
  // so a branch already beside the mainline is never pushed back into it.
  const tie = left.ribbon.link === right.ribbon.link && left.ribbon.lanes === right.ribbon.lanes;
  const at = (e: End) => forward ? Math.min(16, e.ribbon.line.length) : Math.max(0, e.ribbon.line.length - 16);
  const leftOwns = tie ? toMainline(left.ribbon, at(left)) <= toMainline(right.ribbon, at(right)) : owns(left.ribbon, right.ribbon);
  const owner = leftOwns ? left : right, minor = leftOwns ? right : left;
  const ownerRows = walkRows(chainFrom({ ribbon: owner.ribbon, forward }));
  // The owner's edge that faces the minor branch.
  const edge = ownerRows.map(o => leftOwns ? o.row.outer : o.row.inner);
  const minorRows = walkRows(chainFrom({ ribbon: minor.ribbon, forward }));
  let parted = 0, clear = 0, cap = Infinity;
  const edgeOfMinor: P2[] = [], edgeOfOwner: P2[] = [];
  for (const { row, ribbon, d } of minorRows) {
    if (d > ZONE_MAX_M) break;
    const len = Math.hypot(row.outer[0] - row.inner[0], row.outer[1] - row.inner[1]);
    if (len < 1e-6) continue;
    const u: P2 = [(row.outer[0] - row.inner[0]) / len, (row.outer[1] - row.inner[1]) / len];
    const p = leftOwns ? row.inner : row.outer;
    const t = crossing(p, u, edge, 40);
    if (t === undefined) break;
    // Overlap: the owner's edge lies inside the minor branch (right of its inner edge when the
    // owner is on the left, left of its outer edge when the owner is on the right).
    const overlap = leftOwns ? t : -t;
    // Balanced lanes abut at the node, and the push grows only as the centrelines meet. Where
    // the lane counts do not balance, the branch starts inside its neighbour: it tapers out. On a
    // deck merge or diverge the branch abuts its neighbour too (Sam's M3: its edge runs along the
    // shoulder), and the single carriageway beyond the node tapers out the extra lane
    // (taperBranch) instead of the branch tapering inside its neighbour to the lane's corner.
    if (d < 0.5 && overlap > 0.05 && !deckBranch(joint)) cap = 0;
    const facing = leftOwns ? 'inner' : 'outer';
    if (overlap > 0.02 || (overlap > -0.02 && row.joined?.[facing] === 'none')) {
      // Moved here, or already moved to abut on an earlier pass. What the push could not take
      // out (a shared option lane, tapering out at 1:10) stays under the owner: covered.
      const m = overlap > 0.02 ? push(ribbon, row, u, t, cap === Infinity ? Infinity : PUSH_SLOPE * d) : 0;
      cover(row, facing, overlap - Math.abs(m));
      row.joined = { ...row.joined, [facing]: 'none', [facing + 'With']: owner.ribbon };
      parted = d;
      clear = 0;
      edgeOfMinor.length = edgeOfOwner.length = 0;
      continue;
    }
    // Parted: collect the gore wedge until the edges are a lane apart.
    if (-overlap < GORE_GAP_M && d - parted < GORE_MAX_M) {
      const q = leftOwns ? row.inner : row.outer;
      edgeOfMinor.push(q);
      edgeOfOwner.push([q[0] + u[0] * t, q[1] + u[1] * t]);
    }
    if (d > BLEND_M && ++clear >= 3 && (-overlap >= GORE_GAP_M || d - parted >= GORE_MAX_M)) break;
  }
  // The owner draws the shared edge as one dashed lane line up to where the edges part.
  for (const { row, d } of ownerRows) {
    if (d > parted) break;
    if (parted > 0) row.joined = { ...row.joined, [leftOwns ? 'outer' : 'inner']: 'dash', [(leftOwns ? 'outer' : 'inner') + 'With']: minor.ribbon };
  }
  if (edgeOfMinor.length > 1) gores.push({ joint, left: left.ribbon, right: right.ribbon, ring: [...edgeOfMinor, ...edgeOfOwner.reverse()] });
}
function separateSiblings() {
for (const [key, joint] of joints)
  for (const [side, forward] of [[joint.outgoing, true], [joint.incoming, false]] as const) {
    if (side.length < 2 || side.some(e => e.ribbon.kind === 'tunnel')) continue;
    // Left to right across the carriageway, 16 m from the node along each branch.
    const lateral = (e: End) => {
      const ref = side[0].ribbon, f = frame(ref, forward ? 0 : ref.line.length);
      const p = e.ribbon.line.at(forward ? Math.min(16, e.ribbon.line.length) : Math.max(0, e.ribbon.line.length - 16));
      return (p.x - f.x) * f.rx + (p.z - f.z) * f.rz;
    };
    const ordered = side.slice().sort((a, b) => a.offset - b.offset || lateral(a) - lateral(b));
    for (let i = 1; i < ordered.length; i++) separate(key, ordered[i - 1], ordered[i], forward);
  }
}

/** Distance along a ribbon to its nearest end at a real joint (a plain chain node is not fixed). */
function fixedDistance(r: Ribbon, s: number) {
  const fixed = (p: P2) => { const j = joints.get(p.join(',')); return !j || j.incoming.length !== 1 || j.outgoing.length !== 1; };
  return Math.min(fixed(r.pts[0]) ? s : Infinity, fixed(r.pts.at(-1)!) ? r.line.length - s : Infinity);
}
/** Same-direction candidate pairs for the parallel pass, in its iteration order: computed once,
 * since the index and the ribbons' plan lines do not move (boot cost, release 22). A pair whose
 * boxes stay more than 40 m apart can hold no crossing and is left out. */
let pairs: [Ribbon, Ribbon][] | null = null;
function parallelPairs() {
  if (pairs) return pairs;
  pairs = [];
  const ends = (r: Ribbon) => [r.pts[0].join(','), r.pts.at(-1)!.join(',')];
  for (const minor of ribbons) {
    if (minor.kind !== 'ground') continue;
    const near = new Set<Ribbon>();
    for (const p of minor.pts) for (const r of index.at(...p)) near.add(r);
    const mb = boxOf(minor, 20);
    for (const owner of near) {
      if (owner === minor || owner.kind !== 'ground' || !owns(owner, minor) || owns(minor, owner) && owner.id > minor.id) continue;
      // Pieces that meet at a node (a chain, or siblings already separated above) are not parallel.
      if (ends(owner).some(e => ends(minor).includes(e))) continue;
      const ob = boxOf(owner, 40);
      if (mb.maxX < ob.minX || mb.minX > ob.maxX || mb.maxZ < ob.minZ || mb.minZ > ob.maxZ) continue;
      pairs.push([minor, owner]);
    }
  }
  return pairs;
}
/** A ribbon's plan box grown by a margin, metres (cached per margin). */
const boxes = new Map<string, { minX: number; maxX: number; minZ: number; maxZ: number }>();
function boxOf(r: Ribbon, margin: number) {
  const k = r.key + '|' + margin;
  let b = boxes.get(k);
  if (!b) {
    const xs = r.pts.map(p => p[0]), zs = r.pts.map(p => p[1]);
    b = { minX: Math.min(...xs) - margin, maxX: Math.max(...xs) + margin, minZ: Math.min(...zs) - margin, maxZ: Math.max(...zs) + margin };
    boxes.set(k, b);
  }
  return b;
}
function separateParallel() {
// Same-direction neighbours at grade that share no node (a ramp's upstream piece beside the
// mainline before their joint): the same rule, row by row, with no gore. Only ground pairs:
// two OSM bridges side by side may be at different levels (the stacked ramps).
for (const [minor, owner] of parallelPairs()) {
  // After the first pass, a pair neither of whose ribbons moved would recompute the same result.
  if (dirty && !dirty.has(minor) && !dirty.has(owner)) continue;
  {
    const box = boxOf(owner, 40);
    for (const row of minor.rows) {
      const len = Math.hypot(row.outer[0] - row.inner[0], row.outer[1] - row.inner[1]);
      if (len < 1e-6) continue;
      const u: P2 = [(row.outer[0] - row.inner[0]) / len, (row.outer[1] - row.inner[1]) / len];
      const mid = mix(row.inner, row.outer, 0.5);
      // Cheap reject first: a row more than 40 m outside the owner's box has no crossing.
      if (mid[0] < box.minX || mid[0] > box.maxX || mid[1] < box.minZ || mid[1] > box.maxZ) continue;
      const nearest = alongOn(owner, mid);
      if (nearest.distance > 40) continue;
      const f = owner.line.at(nearest.s), t0 = minor.line.at(row.s);
      if (f.dx * t0.dx + f.dz * t0.dz < 0.9) continue;
      // Right of the owner (frame(): right is (-dz, dx)) faces its outer edge, left its inner.
      const right = (mid[0] - f.x) * -f.dz + (mid[1] - f.z) * f.dx > 0;
      // Only the owner's rows near this one can hold the crossing (reach 40 m): a window of
      // ±60 m along the owner instead of its whole edge (boot cost, release 22).
      const k0 = Math.max(0, sectionIndex(owner, nearest.s - 60)), k1 = Math.min(owner.rows.length - 1, sectionIndex(owner, nearest.s + 60) + 1);
      const t = crossing(right ? row.inner : row.outer, u, owner.rows.slice(k0, k1 + 1).map(q => right ? q.outer : q.inner), 40);
      if (t === undefined || (right ? t : -t) <= 0.02) continue;
      const m = push(minor, row, u, t, PARALLEL_SLOPE * fixedDistance(minor, row.s));
      cover(row, right ? 'inner' : 'outer', Math.abs(t) - Math.abs(m));
      row.joined = { ...row.joined, [right ? 'inner' : 'outer']: 'none', [(right ? 'inner' : 'outer') + 'With']: owner };
      // The owner's facing edge here becomes the one dashed line.
      const o = sectionIndex(owner, nearest.s);
      for (const q of [owner.rows[o], owner.rows[o + 1]].filter(Boolean)) q.joined = { ...q.joined, [right ? 'outer' : 'inner']: 'dash', [(right ? 'outer' : 'inner') + 'With']: minor };
    }
  }
}
}
// A ramp beside its mainline is moved first, then each sibling pair from its node. One move
// can press a branch into another (a link pushed off its mainline into its own sibling), so
// the passes repeat until nothing moves.
function runPasses() {
for (let pass = 0; pass < 4; pass++) {
  moved = 0;
  movedRibbons = new Set();
  gores.length = 0;
  separateParallel();
  separateSiblings();
  dirty = movedRibbons;
  if (!moved) break;
}
}
// No push closes a median: a row moved toward traffic running the other way is pulled back to
// MEDIAN_M from it, and what it no longer clears of its owner stays covered (drawn by the owner).
// What a push keeps grows at most 1 m per 10 m from a row that had to give some back (along the
// road, through chain nodes), so the pull-back never kinks an edge.
function pullMedians() {
  const need = new Map<Section, number>();
  for (const r of ribbons)
    for (const row of r.rows) {
      const along = pushedAlong.get(row);
      const n = along ? Math.min(pushed.get(row)!, Math.max(0, -medianRoom(r, row, along))) : 0;
      if (n > 0) need.set(row, n);
    }
  const pulls: [Ribbon, Section, number][] = [];
  for (const r of need.size ? ribbons : []) {
    const near = [
      ...walkRows(chainFrom({ ribbon: r, forward: true })).map(q => ({ row: q.row, at: q.d })),
      ...walkRows(chainFrom({ ribbon: r, forward: false })).map(q => ({ row: q.row, at: r.line.length - q.d })),
    ].filter(q => need.has(q.row));
    if (!near.length) continue;
    for (const row of r.rows) {
      if (!pushedAlong.has(row) || !facingOwner.has(row)) continue;
      // The push left here: at most what each needy row keeps, plus 1 m per 10 m from it.
      const keep = Math.min(...near.map(q => pushed.get(q.row)! - need.get(q.row)! + PUSH_SLOPE * Math.abs(q.at - row.s)));
      const back = Math.max(0, pushed.get(row)! - Math.max(0, keep));
      if (back > 1e-6) pulls.push([r, row, back]);
    }
  }
  for (const [, row, back] of pulls) {
    const along = pushedAlong.get(row)!, side = facingOwner.get(row)!;
    for (const k of ['inner', 'outer'] as const) row[k] = [row[k][0] - along[0] * back, row[k][1] - along[1] * back];
    pushed.set(row, pushed.get(row)! - back);
    cover(row, side, (row.covered?.[side] ?? 0) + back);
  }
}
/** A push releases no faster than it grows a kink's worth: walking each ribbon back from where the
 * push ends, a row keeps at most the next row's push plus RELEASE_SLOPE per metre, and the rest
 * stays under the owner (covered), as the median pull-back does. Road kit step 3: an I-20 ramp's
 * push fell 0.37 m per metre where its overlap ended. */
const RELEASE_SLOPE = 0.34;
function limitRelease() {
  for (const r of ribbons) for (const order of [[...r.rows].reverse(), r.rows]) {
    for (let i = 1; i < order.length; i++) {
      const a = order[i], b = order[i - 1], along = pushedAlong.get(a), side = facingOwner.get(a);
      if (!along || !side) continue;
      const keep = (pushed.get(b) ?? 0) + RELEASE_SLOPE * Math.abs(a.s - b.s), back = (pushed.get(a) ?? 0) - keep;
      if (back <= 1e-6) continue;
      for (const k of ['inner', 'outer'] as const) a[k] = [a[k][0] - along[0] * back, a[k][1] - along[1] * back];
      pushed.set(a, keep);
      cover(a, side, (a.covered?.[side] ?? 0) + back);
    }
  }
}
// Pieces of one road pushed separately meet again exactly at their chain node.
function meetChains() {
for (const joint of joints.values()) {
  if (joint.incoming.length !== 1 || joint.outgoing.length !== 1) continue;
  const into = joint.incoming[0].ribbon, from = joint.outgoing[0].ribbon;
  if (into.lanes !== from.lanes || into.kind === 'tunnel' || from.kind === 'tunnel') continue;
  const a = into.rows.at(-1)!, b = from.rows[0];
  if (!pushed.has(a) && !pushed.has(b)) continue;
  for (const k of ['inner', 'outer'] as const) a[k] = b[k] = mix(a[k], b[k], 0.5);
}
}

/**
 * Lane add and drop tapers (road kit, primitives 3 and 4; Sam's S3 and E2). Where one way
 * continues with a different lane count and nothing else joins, the narrower piece widens over
 * its last (or first) TAPER_M to the wider piece's full width, so the pavement and any deck are
 * full width at the joint and never step. Which pattern, from the data: an edge that stays put
 * means a lane added on the other side (its lane line starts from that edge and runs straight
 * while the edge line follows the widening pavement); both edges moving means one lane splitting
 * into two from the middle (Sam's preferred E2 pattern, the default).
 */
export const TAPER_M = 25;
/** Whether a plan point lies more than 0.3 m inside another ribbon's section. */
function insideOther(p: P2, mine: Ribbon[]) {
  for (const r of index.at(p[0], p[1])) {
    if (mine.includes(r) || r.kind === 'tunnel') continue;
    // An I-20 carriageway on another level (its deck over the Connector's at-grade ramps) is not in
    // the way. (Elsewhere the rule stays as it was; levelling it City-wide is a separate change.)
    if (r.road && mine.length && (r.kind === 'bridge') !== (mine[0].kind === 'bridge')) continue;
    const along = alongOn(r, p);
    if (along.distance > 40 || along.s <= 0 || along.s >= r.line.length) continue;
    const row = sectionAt(r, along.s);
    const ux = row.outer[0] - row.inner[0], uz = row.outer[1] - row.inner[1], w = Math.hypot(ux, uz) || 1;
    const f = ((p[0] - row.inner[0]) * ux + (p[1] - row.inner[1]) * uz) / (w * w);
    const off = Math.abs(((p[0] - row.inner[0]) * uz - (p[1] - row.inner[1]) * ux) / w);
    // The other carriageway's shoulder counts too (a deck draws it).
    const sh = r.link ? 0.7 : 1.8;
    if (off < 2 && f * w > -sh && (1 - f) * w > -sh) return true;
  }
  return false;
}
/** Joints ("x,z") that carry a taper (the lint's abrupt lane steps skip them). */
export const taperedJoints = new Set<string>();
function taperLanes() {
for (const [key, joint] of joints) {
  if (joint.incoming.length + joint.outgoing.length === 3) { taperBranch(key, joint); continue; }
  if (joint.incoming.length !== 1 || joint.outgoing.length !== 1) continue;
  const into = joint.incoming[0].ribbon, from = joint.outgoing[0].ribbon;
  if (into.lanes === from.lanes || into.kind === 'tunnel' || from.kind === 'tunnel') continue;
  // One road continuing, not a hairpin: the two pieces head within 45 degrees of each other.
  const tIn = into.line.at(into.line.length - 0.1), tOut = from.line.at(0.1);
  if (tIn.dx * tOut.dx + tIn.dz * tOut.dz < Math.SQRT1_2) continue;
  const adding = into.lanes < from.lanes;
  const narrow = adding ? into : from, wide = adding ? from : into;
  const nEnd = adding ? narrow.rows.at(-1)! : narrow.rows[0], wEnd = adding ? wide.rows[0] : wide.rows.at(-1)!;
  const dIn: P2 = [wEnd.inner[0] - nEnd.inner[0], wEnd.inner[1] - nEnd.inner[1]];
  const dOut: P2 = [wEnd.outer[0] - nEnd.outer[0], wEnd.outer[1] - nEnd.outer[1]];
  const gapIn = Math.hypot(...dIn), gapOut = Math.hypot(...dOut);
  if (gapIn + gapOut < 0.5) continue;
  const side = gapIn < 0.5 && gapOut > 1 ? 'outer' : gapOut < 0.5 && gapIn > 1 ? 'inner' : 'split';
  // A piece tapers once, over its own length: a short piece between two lane changes keeps its steps.
  // East of Cherokee, the frozen I-20 graph extends through the next genuine
  // turn-lane changes. Use §4 lengths where clear. On the two return links
  // the shoulder check below rejects a longer wedge against I-20 (west)
  // or the U-turn merge (east). Keep those within the clear stations.
  const east = narrow.road === 'I-20' && into.pts.at(-1)![0] > 1800;
  const target = narrow.link ? (adding ? 60 : 90) : (adding ? 90 : 220);
  if (narrow.line.length < 1.5 * TAPER_M || narrow.rows.some(r => r.lanes)) continue;
  const clear = narrow.id === 883793717 ? 40 : narrow.id === 181273015 ? 50 : narrow.line.length;
  const L = east ? Math.min(target, clear) : TAPER_M;
  const toJoint = (row: Section) => adding ? narrow.line.length - row.s : row.s;
  if (narrow.rows.some(r => toJoint(r) < L && fixedRows.has(r))) continue;
  // A row where the taper starts, so nothing changes before it.
  const startS = adding ? narrow.line.length - L : L;
  if (!narrow.rows.some(r => Math.abs(r.s - startS) < 0.5)) {
    const row = sectionAt(narrow, startS);
    const k = narrow.rows.findIndex(r => r.s > startS);
    const made = { ...row, joined: narrow.rows[Math.max(0, k - 1)]?.joined };
    // Its push, between its neighbours' (its edges already lie between theirs): a row with none
    // read as a kink of the push (954973173, I-20 row 1).
    const a = narrow.rows[Math.max(0, (k < 0 ? narrow.rows.length : k) - 1)], b = k < 0 ? undefined : narrow.rows[k];
    const pa = a ? pushOf(a) : 0, pb = b ? pushOf(b) : pa, f = a && b && b.s > a.s ? (startS - a.s) / (b.s - a.s) : 0;
    if (pa || pb) pushed.set(made, pa + f * (pb - pa));
    narrow.rows.splice(k < 0 ? narrow.rows.length : k, 0, made);
  }
  const widened = narrow.rows.filter(r => toJoint(r) < L).map(row => {
    const w = 1 - toJoint(row) / L;
    return { row, w, inner: [row.inner[0] + dIn[0] * w, row.inner[1] + dIn[1] * w] as P2, outer: [row.outer[0] + dOut[0] * w, row.outer[1] + dOut[1] * w] as P2 };
  });
  // A taper never widens into another carriageway: where it would, the joint keeps its step.
  // The widening, out to the narrow piece's own shoulder beyond its new edge.
  const own = narrow.link ? 0.7 : 1.8;
  const wedge = (a: P2, b: P2) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const out = l > 1e-6 ? (l + own) / l : 1; return [0.25, 0.5, 0.75, 1, out].map(f => mix(a, b, f)); };
  if (widened.some(({ row, inner, outer }) => [...wedge(row.inner, inner), ...wedge(row.outer, outer)].some(p => insideOther(p, [narrow, wide])))) continue;
  for (const { row, w, inner, outer } of widened) {
    row.lanes = { inner: row.inner, outer: row.outer };
    row.inner = inner;
    row.outer = outer;
    row.added = side === 'split' ? { split: true } : { [side]: (side === 'inner' ? gapIn : gapOut) * w, k: wide.lanes - narrow.lanes };
  }
  taperedJoints.add(key);
}
}

/**
 * An unbalanced merge or diverge (road kit; Sam's M3): two carriageways meeting one with fewer lanes
 * between them (I-20 at -16,961: 3 and a 1-lane ramp into 3). The single carriageway starts as wide
 * as both branches together at the node and tapers to its own width over TAPER_M, so the branch's
 * outer edge (and its wall) runs on along the shoulder into the gutter, not across to the corner
 * of the outer lane. The same guards as a lane taper: never into another carriageway, a piece long
 * enough, no measured rows.
 */
/** A three-ribbon deck joint whose pair carries more lanes than its single carriageway. */
function deckBranch(key: string) {
  const joint = joints.get(key);
  if (!joint || joint.incoming.length + joint.outgoing.length !== 3) return false;
  const all = [...joint.incoming, ...joint.outgoing].map(e => e.ribbon);
  // Decks only: at grade the ground paint keeps the edge line on the unwidened section, so a
  // widened ribbon showed as a shoulder patch past it (I-20 at 383,1091; Midtown verges).
  if (all.some(r => r.kind !== 'bridge')) return false;
  const merge = joint.incoming.length === 2;
  const single = (merge ? joint.outgoing : joint.incoming)[0].ribbon, pair = (merge ? joint.incoming : joint.outgoing).map(e => e.ribbon);
  if (pair[0].lanes + pair[1].lanes <= single.lanes) return false;
  // Long enough to taper: the single carriageway over the taper, the branch over its run alongside.
  const branch = pair[0].lanes >= pair[1].lanes ? pair[1] : pair[0];
  return single.line.length >= 1.2 * BRANCH_TAPER_M && branch.line.length >= BRANCH_ALONG_M;
}
function taperBranch(key: string, joint: { incoming: End[]; outgoing: End[] }) {
  const merge = joint.incoming.length === 2;
  const single = (merge ? joint.outgoing : joint.incoming)[0].ribbon, pair = (merge ? joint.incoming : joint.outgoing).map(e => e.ribbon);
  // Decks only: at grade the gore and the ground paint already carry the merge, and a widened
  // ground ribbon bit into the verge (Midtown, -292,-4695).
  if (!deckBranch(key)) return;
  const extra = pair[0].lanes + pair[1].lanes - single.lanes;
  if (extra <= 0) return;
  // The branch is the narrower of the pair (a ramp); the other runs on as the single carriageway.
  const [main, branch] = pair[0].lanes >= pair[1].lanes ? pair : [pair[1], pair[0]];
  if (single.rows.some(r => r.lanes || r.added) || branch.rows.some(r => r.lanes || r.added)) return;
  const L = BRANCH_TAPER_M;
  const singleToJoint = (row: Section) => merge ? row.s : single.line.length - row.s;
  const branchToJoint = (row: Section) => merge ? branch.line.length - row.s : row.s;
  if (single.rows.some(r => singleToJoint(r) < L && fixedRows.has(r)) || branch.rows.some(r => branchToJoint(r) < BRANCH_ALONG_M && fixedRows.has(r))) return;
  // Which side of the main carriageway the branch lies on, from BRANCH_ALONG_M back from the node.
  const probeRow = sectionAt(branch, merge ? branch.line.length - BRANCH_ALONG_M : BRANCH_ALONG_M);
  const c: P2 = mix(probeRow.inner, probeRow.outer, 0.5);
  const at = alongOn(main, c), mrow = sectionAt(main, at.s);
  const mu: P2 = [mrow.outer[0] - mrow.inner[0], mrow.outer[1] - mrow.inner[1]], mw = Math.hypot(...mu) || 1;
  const f = ((c[0] - mrow.inner[0]) * mu[0] + (c[1] - mrow.inner[1]) * mu[1]) / (mw * mw);
  const side: 'inner' | 'outer' = f > 0.5 ? 'outer' : 'inner';
  const width = branch.lanes * 3.55;
  // The branch keeps its own inner/outer orientation, read once where it still runs clear of main:
  // its edge nearer main goes to main's edge.
  const mc = mix(mrow.inner, mrow.outer, 0.5);
  const nearInner = Math.hypot(probeRow.inner[0] - mc[0], probeRow.inner[1] - mc[1]) <= Math.hypot(probeRow.outer[0] - mc[0], probeRow.outer[1] - mc[1]);
  // The branch alongside the main carriageway near the node: from main's edge on that side out by
  // its own width, blended in over BRANCH_ALONG_M (its own geometry beyond).
  const placed: { row: Section; inner: P2; outer: P2 }[] = [];
  for (const row of branch.rows) {
    const d = branchToJoint(row);
    if (d > BRANCH_ALONG_M) continue;
    const mid = mix(row.inner, row.outer, 0.5), near = alongOn(main, mid);
    const q = near.s <= 0 || near.s >= main.line.length ? (merge ? main.rows.at(-1)! : main.rows[0]) : sectionAt(main, near.s);
    const qu: P2 = [q.outer[0] - q.inner[0], q.outer[1] - q.inner[1]], ql = Math.hypot(...qu) || 1, n: P2 = [qu[0] / ql, qu[1] / ql];
    const edge = side === 'outer' ? q.outer : q.inner, dir = side === 'outer' ? 1 : -1;
    const far: P2 = [edge[0] + n[0] * width * dir, edge[1] + n[1] * width * dir];
    const tIn = nearInner ? edge : far, tOut = nearInner ? far : edge;
    const w = Math.min(1, Math.max(0, (BRANCH_ALONG_M - d) / (BRANCH_ALONG_M - BRANCH_FULL_M)));
    placed.push({ row, inner: mix(row.inner, tIn, w), outer: mix(row.outer, tOut, w) });
  }
  // The single carriageway at the node: as wide as main and the branch side by side.
  const end = merge ? single.rows[0] : single.rows.at(-1)!;
  const branchEnd = placed.find(p => branchToJoint(p.row) < 0.5);
  if (!branchEnd) return;
  const farEnd = [branchEnd.inner, branchEnd.outer].reduce((a, p) => {
    const da = Math.hypot(a[0] - (side === 'outer' ? end.outer : end.inner)[0], a[1] - (side === 'outer' ? end.outer : end.inner)[1]);
    const dp = Math.hypot(p[0] - (side === 'outer' ? end.outer : end.inner)[0], p[1] - (side === 'outer' ? end.outer : end.inner)[1]);
    return dp > da ? p : a;
  });
  const base = side === 'outer' ? end.outer : end.inner;
  const delta: P2 = [farEnd[0] - base[0], farEnd[1] - base[1]];
  if (Math.hypot(...delta) < 0.5) return;
  const rowsBefore = single.rows.slice();
  // Rows every BRANCH_ROW_M over the taper, so the eased edge reads as one curve.
  for (let d = 0; d <= L + 1e-6; d += BRANCH_ROW_M) {
    const at = merge ? d : single.line.length - d;
    if (single.rows.some(r => Math.abs(r.s - at) < 0.5)) continue;
    const row = sectionAt(single, at);
    const k = single.rows.findIndex(r => r.s > at);
    single.rows.splice(k < 0 ? single.rows.length : k, 0, { ...row, joined: single.rows[Math.max(0, k - 1)]?.joined });
  }
  const widened = single.rows.filter(r => singleToJoint(r) < L - 0.5).map(row => {
    const u = 1 - singleToJoint(row) / L, t = u * u * (3 - 2 * u);
    return { row, t, edge: [(side === 'outer' ? row.outer : row.inner)[0] + delta[0] * t, (side === 'outer' ? row.outer : row.inner)[1] + delta[1] * t] as P2 };
  });
  // Never into another carriageway.
  const others = [single, ...pair];
  if (widened.some(({ edge }) => insideOther(edge, others)) || placed.some(({ inner, outer }) => insideOther(mix(inner, outer, 0.5), others))) {
    single.rows.length = 0; single.rows.push(...rowsBefore);
    return;
  }
  for (const { row, t, edge } of widened) {
    row.lanes = { inner: row.inner, outer: row.outer };
    row[side] = edge;
    const own = single.link ? 0.7 : 1.8, theirs = branch.link ? 0.7 : 1.8;
    row.added = { [side]: Math.hypot(...delta) * t, k: extra, ...(own !== theirs ? { shoulder: Math.round((own + (theirs - own) * t) * 1e4) / 1e4 } : {}) };
  }
  for (const { row, inner, outer } of placed) {
    row.inner = inner;
    row.outer = outer;
    // Alongside, not under: nothing of it is covered on the side facing main.
    if (row.covered) row.covered = {};
  }
  taperedJoints.add(key);
}
/** Near an unbalanced merge or diverge the branch lies alongside the main carriageway over this
 * far from the node, fully alongside within BRANCH_FULL_M, metres. */
export const BRANCH_ALONG_M = 40;
const BRANCH_FULL_M = 15;
/** The single carriageway narrows from main plus branch to main over this far, eased at both
 * ends so the outer edge and wall bend without a kink, with rows this far apart. */
const BRANCH_TAPER_M = 30, BRANCH_ROW_M = 3;

/**
 * The resolution above (one surface owner, medians, chain nodes, lane tapers) is deterministic in
 * the way data, and costs about 30 ms at load in node (about 200 ms at 6x on Low, release 22).
 * Its result ships precomputed in connector-owners.json: City applies it when its version and a
 * fingerprint of the rows it starts from match, and otherwise resolves at load as before.
 * connector-owners.test.ts fails whenever the shipped result differs from a fresh resolution;
 * regenerate with `pnpm data:owners`. Bump OWNER_VERSION when any of those rules change.
 */
export const OWNER_VERSION = 5;
/** A changed row: its index among the rows the resolution starts from (or, for a row a taper
 * inserted, -1 - its final index with s and full edges), edge deltas at 0.1 mm, and its flags. */
interface OwnerRow { k: number; d?: [number, number, number, number]; s?: number; p?: number;
  c?: [number, number]; j?: [string | 0, string | 0, string | 0, string | 0];
  a?: { inner?: number; outer?: number; split?: boolean }; l?: [number, number, number, number] }
export interface OwnerFile { version: number; fingerprint?: string; ribbons?: Record<string, OwnerRow[]>;
  gores?: [string, string, string, P2[]][]; tapered?: string[] }
/** A cheap signature of every ribbon's rows: what the resolution starts from. */
function fingerprint() {
  let a = 0, b = 0, n = 0;
  for (const r of ribbons) for (const q of r.rows) { n++; a += q.s + q.inner[0] + q.outer[1]; b += (q.inner[1] - q.outer[0]) * ((n % 7) + 1); }
  return `${n}:${a.toFixed(3)}:${b.toFixed(3)}`;
}
const startPrint = fingerprint();
/** Every ribbon's rows (and their edges) before resolution: pushes replace edge arrays. */
const startRows = new Map(ribbons.map(r => [r, r.rows.map(q => ({ row: q, inner: q.inner, outer: q.outer }))]));
const byKey = new Map(ribbons.map(r => [r.key, r]));
const r4 = (v: number) => Math.round(v * 1e4) / 1e4;
/** The resolved state as changes to the starting rows, as connector-owners.json stores it. */
export function ownerSnapshot(): OwnerFile {
  const out: Record<string, OwnerRow[]> = {};
  for (const r of ribbons) {
    const start = startRows.get(r)!;
    const entries: OwnerRow[] = [];
    r.rows.forEach((q, final) => {
      const k = start.findIndex(e => e.row === q);
      const e: OwnerRow = { k: k < 0 ? -1 - final : k };
      if (k < 0) { e.s = r4(q.s); e.d = [r4(q.inner[0]), r4(q.inner[1]), r4(q.outer[0]), r4(q.outer[1])]; }
      else {
        const b = start[k], d: [number, number, number, number] = [r4(q.inner[0] - b.inner[0]), r4(q.inner[1] - b.inner[1]), r4(q.outer[0] - b.outer[0]), r4(q.outer[1] - b.outer[1])];
        if (d.some(v => v !== 0)) e.d = d;
      }
      if (pushed.get(q)) e.p = r4(pushed.get(q)!);
      if (q.covered) e.c = [r4(q.covered.inner ?? 0), r4(q.covered.outer ?? 0)];
      if (q.joined) e.j = [q.joined.inner ?? 0, q.joined.outer ?? 0, q.joined.innerWith?.key ?? 0, q.joined.outerWith?.key ?? 0];
      if (q.added) e.a = { ...q.added, ...(q.added.inner !== undefined ? { inner: r4(q.added.inner) } : {}), ...(q.added.outer !== undefined ? { outer: r4(q.added.outer) } : {}) };
      if (q.lanes) e.l = [r4(q.lanes.inner[0]), r4(q.lanes.inner[1]), r4(q.lanes.outer[0]), r4(q.lanes.outer[1])];
      if (Object.keys(e).length > 1) entries.push(e);
    });
    if (entries.length) out[r.key] = entries;
  }
  return { version: OWNER_VERSION, fingerprint: startPrint, ribbons: out,
    gores: gores.map(g => [g.joint, g.left.key, g.right.key, g.ring.map(([x, z]) => [r4(x), r4(z)] as P2)]), tapered: [...taperedJoints] };
}
function applyOwners(file: OwnerFile) {
  for (const [key, entries] of Object.entries(file.ribbons ?? {})) {
    const r = byKey.get(key);
    if (!r) continue;
    const rows = r.rows.slice();
    const inserted: [number, Section][] = [];
    for (const e of entries) {
      let q: Section;
      if (e.k < 0) { q = { s: e.s!, inner: [e.d![0], e.d![1]], outer: [e.d![2], e.d![3]] }; inserted.push([-1 - e.k, q]); }
      else {
        q = rows[e.k];
        if (e.d) { q.inner = [q.inner[0] + e.d[0], q.inner[1] + e.d[1]]; q.outer = [q.outer[0] + e.d[2], q.outer[1] + e.d[3]]; }
      }
      if (e.c) q.covered = { ...(e.c[0] ? { inner: e.c[0] } : {}), ...(e.c[1] ? { outer: e.c[1] } : {}) };
      if (e.j) q.joined = { ...(e.j[0] ? { inner: e.j[0] as 'dash' | 'none' } : {}), ...(e.j[1] ? { outer: e.j[1] as 'dash' | 'none' } : {}),
        ...(e.j[2] ? { innerWith: byKey.get(e.j[2] as string) } : {}), ...(e.j[3] ? { outerWith: byKey.get(e.j[3] as string) } : {}) };
      if (e.a) q.added = e.a;
      if (e.l) q.lanes = { inner: [e.l[0], e.l[1]], outer: [e.l[2], e.l[3]] };
      if (e.p) pushed.set(q, e.p);
    }
    for (const [at, q] of inserted.sort((a, b) => a[0] - b[0])) rows.splice(at, 0, q);
    r.rows = rows;
  }
  gores.length = 0;
  for (const [joint, left, right, ring] of file.gores ?? []) gores.push({ joint, left: byKey.get(left)!, right: byKey.get(right)!, ring });
  for (const k of file.tapered ?? []) taperedJoints.add(k);
}
const shipped = ownerFile as unknown as OwnerFile;
const resolveFresh = (globalThis as { __RESOLVE_OWNERS__?: boolean }).__RESOLVE_OWNERS__;
/** Whether this load applied the shipped resolution (false: resolved at load). */
export const ownersShipped = !resolveFresh && shipped.version === OWNER_VERSION && shipped.fingerprint === startPrint;
if (ownersShipped) applyOwners(shipped);
else { runPasses(); pullMedians(); limitRelease(); meetChains(); taperLanes(); }

/** The shared-edge treatment at distance s (from the row at or before s), or undefined. */
export function joinedAt(r: Ribbon, s: number, side: 'inner' | 'outer') {
  return r.rows[sectionIndex(r, s)]?.joined?.[side];
}
/** The sibling that shares this edge at distance s, if any. */
export function joinedWith(r: Ribbon, s: number, side: 'inner' | 'outer') {
  const j = r.rows[sectionIndex(r, s)]?.joined;
  return side === 'inner' ? j?.innerWith : j?.outerWith;
}

export function sectionAt(r: Ribbon, s: number): Section {
  const rows = r.rows;
  let lo = 0,
    hi = rows.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (rows[m].s <= s) lo = m;
    else hi = m;
  }
  const a = rows[lo],
    b = rows[hi],
    t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
  const row: Section = { s, inner: mix(a.inner, b.inner, t), outer: mix(a.outer, b.outer, t) };
  if (a.covered || b.covered) {
    const at = (k: 'inner' | 'outer') => (a.covered?.[k] ?? 0) * (1 - t) + (b.covered?.[k] ?? 0) * t;
    row.covered = { inner: at('inner'), outer: at('outer') };
  }
  // A taper row's edges were widened: deck shoulders beyond them are metres, not a share (S3).
  if (a.lanes || b.lanes) {
    row.added = a.added ?? b.added ?? {};
    // The section before widening, interpolated too: deck paint keeps its lane lines on it.
    row.lanes = { inner: mix(a.lanes?.inner ?? a.inner, b.lanes?.inner ?? b.inner, t), outer: mix(a.lanes?.outer ?? a.outer, b.lanes?.outer ?? b.outer, t) };
  }
  const sa = a.added?.shoulder, sb = b.added?.shoulder;
  if (sa !== undefined || sb !== undefined) row.added = { ...row.added, shoulder: (sa ?? sb!) * (1 - t) + (sb ?? sa!) * t };
  return row;
}

const mainline = (direction: ConnectorDirection) => ribbons
  .filter((r): r is Ribbon & { station0: number } => r.direction === direction && r.station0 !== undefined)
  .sort((a, b) => b.station0 - a.station0);
const carriageways = { northbound: mainline('northbound'), southbound: mainline('southbound') };

/** Half-open mainline interval in metres of travel from that direction's
 * Georgia State origin. At a source junction the downstream ribbon owns s. */
export function connectorSectionAtStation(direction: ConnectorDirection, stationM: number) {
  const ways = carriageways[direction];
  if (stationM >= ways[0].station0 + ways[0].line.length) return undefined;
  const ribbon = ways.find(r => stationM >= r.station0);
  if (ribbon) return { ribbon, section: sectionAt(ribbon, stationM - ribbon.station0) };
}

/** Match the carrying axis and travel direction, including separately mapped HOV lanes. */
export function matchRibbon(a: P2, b: P2, link: boolean, kind?: Kind) {
  const mid = mix(a, b, 0.5),
    dx = b[0] - a[0],
    dz = b[1] - a[1],
    length = Math.hypot(dx, dz);
  let best = 2.5,
    found: Ribbon | undefined;
  for (const r of index.at(...mid)) {
    if (r.link !== link || (kind && r.kind !== kind)) continue;
    const near = alongOn(r, mid),
      p = r.line.at(near.s);
    if (near.distance >= best || dx * p.dx + dz * p.dz < 0.94 * length) continue;
    found = r;
    best = near.distance;
  }
  return found;
}
