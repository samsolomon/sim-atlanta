import survey from '../../../pipeline/prototypes/connector-footprint/street-bridges.json';
import { Builder, Line, segDist, type P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import { alongOn, matchRibbon, sectionAt, stripePoint } from './connector-corridor';
import { roadWidth, type TerrainCity, type TransportRun } from './transport-data';

type Point = [number, number, number]; // x, scene y, z
type Box = TerrainCity['bounds'];
type Deck = (typeof survey)[number];
type Ground = (x: number, z: number) => number | null;
const mix = (a: number, b: number, t: number) => a + t * (b - a);
const distance = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Both edges of a skew abutment reach land on the same row. Row coordinates
// are (x,z,NAVD88) for each edge, followed by two curbs and the road centre.
function position(row: number[], fraction: number): P2 {
  return [mix(row[0], row[3], fraction), mix(row[1], row[4], fraction)];
}

/** Dashed lane lines: 3 m of paint every 12 m, as on the ramps. */
const DASH_M = 3, DASH_EVERY_M = 12, LANE_LINE_M = 0.14;

/** A deck's lane lines on the half of its row left (0) or right (1) of the centre line, as shares of
 * the way across at a row. Empty without a surveyed lane count (street-bridges.json lanes). */
function laneShares(deck: Deck, half: 0 | 1, row: number[]): number[] {
  const n = ('lanes' in deck ? (deck.lanes as number[])[half] : 0);
  const curb = row[half ? 8 : 6];
  return Array.from({ length: Math.max(0, n - 1) }, (_, k) => mix(row[7], curb, (k + 1) / n));
}

function overlaps(deck: Deck, b: Box) {
  return deck.rows.some(
    (r) =>
      Math.max(r[0], r[3]) >= b.minX &&
      Math.min(r[0], r[3]) <= b.maxX &&
      Math.max(r[1], r[4]) >= b.minZ &&
      Math.min(r[1], r[4]) <= b.maxZ,
  );
}

// A scoped run may be split at a way or board boundary. Match the actual
// line, including its interior, never a nearby or crossing pedestrian bridge.
export function follows(points: P2[], lines: number[][][]) {
  const on = (p: P2) =>
    lines.some((line) =>
      line.some((b, i) => i > 0 && segDist(p[0], p[1], line[i - 1] as P2, b as P2) < 0.09),
    );
  return (
    points.every(on) &&
    points.slice(1).every((b, i) => on([(points[i][0] + b[0]) / 2, (points[i][1] + b[1]) / 2]))
  );
}

type MountedDeck = { deck: Deck; streets: TransportRun[]; walks: TransportRun[][] };
const byCity = new WeakMap<TerrainCity, MountedDeck[]>();
function mountedDecks(city: TerrainCity) {
  const cached = byCity.get(city);
  if (cached) return cached;
  const result: MountedDeck[] = [];
  const runs = city.terrainTransport?.roads.filter((r) => r.kind === 'bridge' && r.pts.length >= 2) ?? [];
  for (const deck of survey) {
    if (!overlaps(deck, city.bounds)) continue;
    const streets = runs.filter(
      (r) => ['secondary', 'tertiary'].includes(r.cls) && follows(r.pts, deck.roads),
    );
    if (!streets.length) continue;
    const walks = deck.walks.map((lines) =>
      runs.filter((r) => r.cls === 'footway' && follows(r.pts, lines)),
    );
    result.push({ deck, streets, walks });
  }
  byCity.set(city, result);
  return result;
}

/** A motorway-link ramp deck ending within this height of a surveyed street deck's surface meets it
 * (road kit, Fulton Street's ramp mouths). The ramps 11 m below also end inside Fulton's outline. */
export const MOUTH_GAP_M = 1.5;
export type RampMouth = { run: TransportRun; end: number; deck: Deck; gapM: number };

/** The surveyed surface (NAVD88) at a plan point on a deck, or null off its rows. */
export function deckSurfaceAt(deck: Deck, x: number, z: number): number | null {
  for (let i = 1; i < deck.rows.length; i++) {
    const a = deck.rows[i - 1], b = deck.rows[i];
    for (const [p, q, r] of [[a.slice(0, 3), b.slice(0, 3), b.slice(3, 6)], [a.slice(0, 3), b.slice(3, 6), a.slice(3, 6)]]) {
      const d = (q[1] - r[1]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[1] - r[1]);
      if (!d) continue;
      const u = ((q[1] - r[1]) * (x - r[0]) + (r[0] - q[0]) * (z - r[1])) / d;
      const v = ((r[1] - p[1]) * (x - r[0]) + (p[0] - r[0]) * (z - r[1])) / d;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return u * p[2] + v * q[2] + (1 - u - v) * r[2];
    }
  }
  return null;
}

/** Every ramp deck end that meets a surveyed street deck on this board. */
export function rampMouths(city: TerrainCity): RampMouth[] {
  const ramps = city.terrainTransport?.roads.filter(r => r.kind === 'bridge' && r.cls === 'motorway' &&
    r.sub === 'link' && r.deckNavd88M && r.pts.length > 1 && !r.replaced) ?? [];
  return mountedDecks(city).flatMap(({ deck }) => ramps.flatMap(run => [0, run.pts.length - 1].flatMap(end => {
    const h = deckSurfaceAt(deck, ...run.pts[end]);
    if (h === null) return [];
    const gapM = run.deckNavd88M![end] - h;
    return Math.abs(gapM) <= MOUTH_GAP_M ? [{ run, end, deck, gapM }] : [];
  })));
}

/** A ramp's tread sits this far under the deck it meets, and the correction fades over this
 * distance past the deck's edge (road kit, Fulton Street's ramp mouths). */
const MOUTH_UNDER_M = 0.04;
export const MOUTH_FADE_M = 6;
const MOUTH_STEP_M = 0.25;
/** The sidewalk drops this far past each side of the ramp's slab, as a kerb return does at a ramp
 * mouth (an estimate; coordinator, 2026-12-01). It stays raised on either side. */
export const KERB_RETURN_M = 1.5;
const LANE_M = 3.55, LINK_SHOULDERS_M = 1.4;

/** One ramp's mouth in a street deck: where it crosses the deck's side edge. */
export type MouthCut = {
  run: TransportRun;
  deck: Deck;
  /** The deck side it comes in from: 0 is the first row edge, 1 the second. */
  side: 0 | 1;
  /** The ramp slab's span across that side edge, in row stations (row i plus a share of i to i+1). */
  open: [number, number];
  /** The span whose sidewalk drops to road level: the slab and a kerb return either side. */
  drop: [number, number];
  /** Centreline points where the centre and each slab edge cross the deck edge. */
  cross: P2[];
};

function sideLine(deck: Deck, side: 0 | 1): P2[] {
  return deck.rows.map((r) => (side ? [r[3], r[4]] : [r[0], r[1]]) as P2);
}

/** The row station of a point's nearest place on a side edge, and that place. */
function onSide(deck: Deck, side: 0 | 1, [x, z]: P2): { u: number; at: P2; d: number } {
  const line = sideLine(deck, side);
  let best = { u: 0, at: line[0], d: Infinity };
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const at: P2 = [ax + t * dx, az + t * dz], d = Math.hypot(x - at[0], z - at[1]);
    if (d < best.d) best = { u: i - 1 + t, at, d };
  }
  return best;
}

/** The signed height change (metres) that lays a ramp's tread just under the deck it meets:
 * the full difference on the deck, fading to nothing MOUTH_FADE_M past its edge. `navd` is the
 * ramp's own height at (x, z). */
export function mouthLift(cuts: readonly MouthCut[], x: number, z: number, navd: number): number {
  for (const { deck, side } of cuts) {
    const on = deckSurfaceAt(deck, x, z);
    if (on !== null) return on - MOUTH_UNDER_M - navd;
    const near = onSide(deck, side, [x, z]);
    if (near.d >= MOUTH_FADE_M) continue;
    const i = Math.min(Math.floor(near.u), deck.rows.length - 2), t = near.u - i, k = side ? 5 : 2;
    return (mix(deck.rows[i][k], deck.rows[i + 1][k], t) - MOUTH_UNDER_M - navd) * (1 - near.d / MOUTH_FADE_M);
  }
  return 0;
}

export const onMouth = (cuts: readonly MouthCut[], x: number, z: number) =>
  cuts.some(({ deck }) => deckSurfaceAt(deck, x, z) !== null);

const cutsByCity = new WeakMap<TerrainCity, Map<TransportRun, MouthCut[]>>();
/** Each ramp mouth's cut through its street deck's edge, by ramp run. */
export function rampMouthCuts(city: TerrainCity): Map<TransportRun, MouthCut[]> {
  const cached = cutsByCity.get(city);
  if (cached) return cached;
  const out = new Map<TransportRun, MouthCut[]>();
  for (const { run, end, deck } of rampMouths(city)) {
    const ribbon = matchRibbon(run.pts[0], run.pts[1], true);
    const half = (ribbon ? ribbon.lanes * LANE_M + LINK_SHOULDERS_M : run.crossSection?.width ?? roadWidth(run)) / 2;
    const line = new Line(end === 0 ? run.pts : [...run.pts].reverse());
    // The slab's centre and two edges, walked from the mouth outward until each leaves the deck.
    const crossings: { u: number; side: 0 | 1; centre: P2 }[] = [];
    for (const share of [0, -1, 1]) {
      const edgeAt = (s: number): P2 => {
        const p = line.at(s);
        if (!share) return [p.x, p.z];
        if (!ribbon) return [p.x + share * half * p.nx, p.z + share * half * p.nz];
        const row = sectionAt(ribbon, alongOn(ribbon, [p.x, p.z]).s), beyond = LINK_SHOULDERS_M / 2 / (ribbon.lanes * LANE_M);
        return stripePoint(row, share < 0 ? -beyond : 1 + beyond);
      };
      const onDeck = (s: number) => deckSurfaceAt(deck, ...edgeAt(s)) !== null;
      let out = 0;
      while (out <= line.length && onDeck(out)) out += MOUTH_STEP_M;
      if (!out || out > line.length) continue;
      // Bisected to the edge itself: the step alone left up to 12 cm of parapet in the slab.
      let inside = out - MOUTH_STEP_M;
      for (let i = 0; i < 20; i++) {
        const mid = (inside + out) / 2;
        if (onDeck(mid)) inside = mid; else out = mid;
      }
      const at = edgeAt(inside), side = onSide(deck, 0, at).d < onSide(deck, 1, at).d ? 0 : 1;
      const centre = line.at(inside);
      crossings.push({ u: onSide(deck, side, at).u, side, centre: [centre.x, centre.z] });
    }
    if (crossings.length < 3) continue;
    const side = crossings[0].side;
    const edges = crossings.slice(1).filter((c) => c.side === side).map((c) => c.u);
    if (edges.length < 2) continue;
    const open: [number, number] = [Math.min(...edges), Math.max(...edges)];
    // A kerb return in row stations, by the length of the side edge's span it falls in.
    const edge = sideLine(deck, side), last = deck.rows.length - 1;
    const past = (u: number) => {
      const i = Math.min(Math.floor(u), last - 1);
      return KERB_RETURN_M / distance(edge[i], edge[i + 1]);
    };
    const drop: [number, number] = [Math.max(0, open[0] - past(open[0])), Math.min(last, open[1] + past(open[1]))];
    out.set(run, [...(out.get(run) ?? []), { run, deck, side, open, drop, cross: crossings.map((c) => c.centre) }]);
  }
  cutsByCity.set(city, out);
  return out;
}

// The upper surface continues landward from the surveyed abutment. Use the
// connected street direction even when the deck crosses the bank obliquely.
export function streetPortals(city: TerrainCity) {
  return mountedDecks(city).flatMap(({ deck }) => deck.approaches.map((approach, i) => {
    const row = i === 0 ? deck.rows[0] : deck.rows.at(-1)!;
    const inner = i === 0 ? deck.rows[1] : deck.rows.at(-2)!;
    const run = distance(position(row, .5), position(inner, .5));
    const slope = ((row[2]+row[5])-(inner[2]+inner[5]))/(2*run);
    const [a, b] = approach.centre;
    const len = distance(a, b);
    return { slope, edge: [row.slice(0, 3), row.slice(3, 6)], curbs: [row[6], row[8]],
      direction: [(b[0]-a[0])/len, (b[1]-a[1])/len] };
  }));
}

function clip(face: Point[], bounds: Box) {
  for (const [axis, edge, sign] of [
    [0, bounds.minX, 1],
    [0, bounds.maxX, -1],
    [2, bounds.minZ, 1],
    [2, bounds.maxZ, -1],
  ] as const) {
    if (!face.length) break;
    if (face.every((p) => sign * (p[axis] - edge) >= 0)) continue;
    const next: Point[] = [];
    let a = face.at(-1)!;
    for (const b of face) {
      const inside = sign * (b[axis] - edge) >= 0;
      if (inside !== sign * (a[axis] - edge) >= 0) {
        const t = (edge - a[axis]) / (b[axis] - a[axis]);
        next.push([mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]);
      }
      if (inside) next.push(b);
      a = b;
    }
    face = next;
  }
  return face;
}

export function drawStreetBridges(
  city: TerrainCity,
  zero: number,
  _ground: Ground,
  builder: Builder,
  treads: Map<TransportRun, number[]>,
  mouths: ReadonlyMap<TransportRun, MouthCut[]> = rampMouthCuts(city),
) {
  const replaced = new Set<TransportRun>();
  const cuts = [...mouths.values()].flat();
  for (const { deck, streets, walks } of mountedDecks(city)) {
    for (const r of [...streets, ...walks.flat()]) replaced.add(r);
    function face(points: Point[], color: string, owners: TransportRun[] = []) {
      const polygon = clip(points, city.bounds);
      for (let i = 1; i + 1 < polygon.length; i++) {
        const start = builder.pos.length / 3;
        builder.tri(polygon[0], polygon[i], polygon[i + 1], color);
        for (const r of owners) {
          const indices = treads.get(r) ?? [];
          indices.push(start);
          treads.set(r, indices);
        }
      }
    }
    const { rows } = deck;
    function point(row: number[], f: number, lift: number): Point {
      const [x, z] = position(row, f);
      return [x, mix(row[2], row[5], f) - zero + lift, z];
    }
    // Ramp mouths in this deck's edges: the parapet opens across the ramp's own slab and the
    // sidewalk drops to road level a kerb return wider (road kit, Fulton Street).
    const mine = cuts.filter((c) => c.deck === deck);
    const within = (side: number, u: number, span: 'open' | 'drop') =>
      mine.some((c) => c.side === side && u > c[span][0] && u < c[span][1]);
    const breaks = mine.flatMap((c) => [...c.open, ...c.drop]);
    const rowAt = (u: number) => {
      const i = Math.min(Math.floor(u), rows.length - 2), t = u - i;
      return rows[i].map((v, k) => mix(v, rows[i + 1][k], t));
    };
    const pavement = 0.12,
      sidewalk = 0.27,
      parapet = 1.0;
    for (let i = 1; i < rows.length; i++) {
      const stations = [...new Set([i - 1, i, ...breaks.filter((u) => u > i - 1 + 1e-6 && u < i - 1e-6)])].sort((p, q) => p - q);
      for (let k = 1; k < stations.length; k++) {
        const a = stations[k - 1] === i - 1 ? rows[i - 1] : rowAt(stations[k - 1]),
          b = stations[k] === i ? rows[i] : rowAt(stations[k]),
          mid = (stations[k - 1] + stations[k]) / 2;
        const dropped = [within(0, mid, 'drop'), within(1, mid, 'drop')],
          open = [within(0, mid, 'open'), within(1, mid, 'open')];
        function strip(
          leftA: number,
          rightA: number,
          leftB: number,
          rightB: number,
          height: number,
          color: string,
          owners?: TransportRun[],
        ) {
          face(
            [
              point(a, leftA, height),
              point(b, leftB, height),
              point(b, rightB, height),
              point(a, rightA, height),
            ],
            color,
            owners,
          );
        }
        function wall(fa: number, fb: number, base: number, top: number, color: string) {
          face([point(a, fa, base), point(b, fb, base), point(b, fb, top), point(a, fa, top)], color);
        }
        strip(a[6], a[7], b[6], b[7], pavement, PAL.asphalt, streets);
        strip(a[7], a[8], b[7], b[8], pavement, PAL.asphalt, streets);
        const da = 0.12 / distance(position(a, 0), position(a, 1)),
          db = 0.12 / distance(position(b, 0), position(b, 1));
        // Where a lowered band still has its parapet, it stops at the parapet's inner face: its edge
        // on the outer face showed as dark dots along the wall.
        const under = [0, 1].map((side) => dropped[side] && !open[side] ? 2.2 : 0);
        strip(under[0] * da, a[6], under[0] * db, b[6], dropped[0] ? pavement : sidewalk, dropped[0] ? PAL.asphalt : PAL.sidewalk, walks[0]);
        strip(a[8], 1 - under[1] * da, b[8], 1 - under[1] * db, dropped[1] ? pavement : sidewalk, dropped[1] ? PAL.asphalt : PAL.sidewalk, walks[1]);
        if (!dropped[0]) wall(a[6], b[6], pavement, sidewalk, PAL.concrete);
        if (!dropped[1]) wall(a[8], b[8], pavement, sidewalk, PAL.concrete);
        strip(a[7] - da, a[7] + da, b[7] - db, b[7] + db, pavement + 0.016, PAL.lineYellow);
        for (const side of [0, 1]) {
          const sign = side ? -1 : 1;
          const fa = side + sign * da * 2.2,
            fb = side + sign * db * 2.2;
          wall(side, side, -0.8, open[side] ? pavement : parapet, PAL.concreteDark);
          if (open[side]) continue;
          wall(fa, fb, dropped[side] ? pavement : sidewalk, parapet, PAL.concrete);
          strip(
            Math.min(fa, side),
            Math.max(fa, side),
            Math.min(fb, side),
            Math.max(fb, side),
            parapet,
            PAL.concrete,
          );
        }
      }
    }
    // Lane lines on a deck with a surveyed lane count (Capitol Avenue, 3 each way), dashed by
    // distance along the deck, each dash split at the rows it crosses.
    const along = [0];
    for (let i = 1; i < rows.length; i++)
      along.push(along[i - 1] + distance(position(rows[i - 1], .5), position(rows[i], .5)));
    for (let from = DASH_EVERY_M / 4; from + DASH_M <= along.at(-1)!; from += DASH_EVERY_M) {
      const station = (d: number) => {
        const i = Math.max(1, along.findIndex((v) => v >= d));
        return i - 1 + (d - along[i - 1]) / (along[i] - along[i - 1]);
      };
      const [u0, u1] = [station(from), station(from + DASH_M)];
      const cuts = [u0, ...rows.map((_, i) => i).filter((i) => i > u0 && i < u1), u1];
      for (let k = 1; k < cuts.length; k++) {
        const a = rowAt(cuts[k - 1]), b = rowAt(cuts[k]);
        for (const half of [0, 1] as const) {
          const there = laneShares(deck, half, b);
          laneShares(deck, half, a).forEach((f, j) => {
            const wa = LANE_LINE_M / distance(position(a, 0), position(a, 1)),
              wb = LANE_LINE_M / distance(position(b, 0), position(b, 1));
            face([point(a, f - wa, .136), point(b, there[j] - wb, .136), point(b, there[j] + wb, .136), point(a, f + wa, .136)], PAL.lineWhite);
          });
        }
      }
    }
    // The dropped band's riser at each end, and the parapet's end cap at each side of an opening.
    for (const c of mine) {
      const band = (row: number[]) => (c.side ? [row[8], 1] : [0, row[6]]);
      for (const u of c.drop) {
        if (u <= 0 || u >= rows.length - 1) continue;
        const row = rowAt(u), [f, g] = band(row);
        face([point(row, f, pavement), point(row, g, pavement), point(row, g, sidewalk), point(row, f, sidewalk)], PAL.concrete);
      }
      for (const u of c.open) {
        const row = rowAt(u), cap = c.side + (c.side ? -1 : 1) * (0.12 / distance(position(row, 0), position(row, 1))) * 2.2;
        face([point(row, c.side, pavement), point(row, cap, pavement), point(row, cap, parapet), point(row, c.side, parapet)], PAL.concrete);
      }
    }
  }
  return replaced;
}

// The visible bridge ends can be oblique by more than a sidewalk width. Bring
// each curb back to its own mapped ground path and the asphalt back to the
// width of the adjoining City street. The ground painter adds crosswalks last.
/** Approach ends whose paint also runs this far under the deck. A paint edge exactly on the deck's
 * first row blends with the grass behind it, which showed as a line across the road (road kit,
 * row 1's Hill Street and Capitol Avenue starts). 2 m is over one texel on both tiers. */
const UNDERLAP_ENDS = [['Hill Street Southeast', 0], ['Capitol Avenue Southeast', 1]] as const;
export const UNDERLAP_M = 2;

export function paintStreetBridgeApproaches(ctx: CanvasRenderingContext2D, city: TerrainCity) {
  function path(points: number[][]) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (const [x, z] of points.slice(1)) ctx.lineTo(x, z);
  }
  for (const { deck } of mountedDecks(city)) {
    for (const [end, approach] of deck.approaches.entries()) {
      ctx.fillStyle = PAL.asphalt;
      path(approach.pavement);
      ctx.fill();
      ctx.fillStyle = PAL.sidewalk;
      for (const walk of approach.walks) {
        path(walk);
        ctx.fill();
      }
      const underlap = UNDERLAP_ENDS.some(([name, e]) => name === deck.name && e === end);
      // From just inside the approach (no hairline between the two fills) to under the deck.
      const [near, away] = approach.centre;
      const len = distance(near, away), dx = (near[0] - away[0]) / len, dz = (near[1] - away[1]) / len;
      const shift = ([x, z]: number[], m: number) => [x + dx * m, z + dz * m];
      const under = (a: number[], b: number[]) => [shift(a, -0.5), shift(b, -0.5), shift(b, UNDERLAP_M), shift(a, UNDERLAP_M)];
      if (underlap) {
        ctx.fillStyle = PAL.asphalt;
        path(under(approach.pavement[0], approach.pavement[1]));
        ctx.fill();
        ctx.fillStyle = PAL.sidewalk;
        // At these ends the first two footway pieces are one per side, starting on the row. Not
        // true of every deck: check before adding an end.
        for (const walk of approach.walks.slice(0, 2)) {
          path(under(walk[0], walk[1]));
          ctx.fill();
        }
      }
      ctx.strokeStyle = PAL.lineYellow;
      ctx.lineWidth = 0.24;
      path(underlap ? [shift(near, UNDERLAP_M), ...approach.centre] : approach.centre);
      ctx.stroke();
      // The deck's lanes narrow onto the street: each line runs on into the approach as it tapers,
      // the outer ones ending first.
      const row = end === 0 ? deck.rows[0] : deck.rows.at(-1)!;
      const [far1, far0] = [approach.pavement[2], approach.pavement[3]];
      ctx.strokeStyle = PAL.lineWhite;
      ctx.lineWidth = LANE_LINE_M * 2;
      // Short gaps, so the inner line visibly runs further than the outer on these short tapers.
      ctx.setLineDash([DASH_M, DASH_M]);
      for (const half of [0, 1] as const) {
        laneShares(deck, half, row).forEach((f, k, all) => {
          const from = position(row, f), share = (f - row[6]) / (row[8] - row[6]);
          const to = [mix(far0[0], far1[0], share), mix(far0[1], far1[1], share)];
          const reach = 1 - (k + 1) / (all.length + 1);
          path([from, [mix(from[0], to[0], reach), mix(from[1], to[1], reach)]]);
          ctx.stroke();
        });
      }
      ctx.setLineDash([]);
    }
  }
}

// The slab bottom follows the same surveyed rows and board clipping as its fascia.
export function streetSoffits(city: TerrainCity, zero: number, out: Builder) {
  for (const {deck} of mountedDecks(city)) {
    const edge = (row:number[], i:number):Point => [row[i],row[i+2]-zero-.8,row[i+1]];
    for (let i=1;i<deck.rows.length;i++) {
      const a=deck.rows[i-1], b=deck.rows[i];
      const poly=clip([edge(a,0),edge(a,3),edge(b,3),edge(b,0)], city.bounds);
      for(let j=1;j+1<poly.length;j++) out.tri(poly[0],poly[j],poly[j+1],'#928b7d');
    }
  }
}
