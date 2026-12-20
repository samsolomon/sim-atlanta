/**
 * The Gulch deck as a built slab (docs/plans/gulch-deck-slab.md): a flat deck and ramps standing over the
 * drawn ground, which stays as it is. The top is drawn with the board's own ground material and map,
 * so its lawns, paths and street paint come up with it; the edges are concrete. Footprint, heights
 * and lawns: city/fixtures/gulch-slab.json (pipeline/scripts/gulch_slab.py).
 *
 * The street and its approaches carry their own traffic. Garage entrances
 * and Elliott Street remain on their original levels below the deck.
 */
import * as THREE from 'three';
import { Builder, compactAttributes, pointInRing, segDist, type P2 } from '../vignette/geom';
import { hallTracks, hasHallTracks } from './gwcc';
import { PlacementIndex } from '../vignette/spatial';
import { PAL } from '../vignette/world';
import { parallelPath } from './street-profile';
import { roadWidth } from './transport-data';
import fixture from '../city/fixtures/gulch-slab.json';

/** Default for both the Node street bake and City. A comparison visit can opt out. */
export const slab = { on: true };

/** `street`: the street past the arena, with a lighter edge. `ys`: a ramp, its height at each of
 * its four corners (top, bottom, bottom, top). `road`: a ramp that a way has moved up onto. */
type Level = { y: number; rings: P2[][]; street?: boolean; ys?: number[]; road?: boolean };
const DATA = fixture as unknown as { gridSha256: string; slabs: Level[]; lawn: P2[][][] };

export const slabApplies = (manifest: { sha256: string }) => slab.on && manifest.sha256 === DATA.gridSha256;

/** Lookups are asked about points all over the city, so each first rejects on bounding boxes
 * (`by` metres of reach). Off only in tests, which compare the answers. */
export const reject = { on: true };
type Box = [number, number, number, number];
const boxOf = (pts: readonly P2[]): Box => {
  const box: Box = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, z] of pts) { box[0] = Math.min(box[0], x); box[1] = Math.max(box[1], x); box[2] = Math.min(box[2], z); box[3] = Math.max(box[3], z); }
  return box;
};
const BOXES = new Map<Level, Box>(DATA.slabs.map(l => [l, boxOf(l.rings[0])]));
const levels = new PlacementIndex<Level>();
for (const level of DATA.slabs) levels.add(level, level.rings[0]);
const ALL = boxOf(DATA.slabs.flatMap(l => l.rings[0])), ROAD_BOX = boxOf(DATA.slabs.filter(l => l.road).flatMap(l => l.rings[0]));
const within = (x: number, z: number, b: Box, by: number) => !reject.on || (x >= b[0] - by && x <= b[1] + by && z >= b[2] - by && z <= b[3] + by);
/** Whether the segment's own box comes within `by` of `b`. */
const reaches = (a: P2, c: P2, b: Box, by: number) => !reject.on ||
  (Math.max(a[0], c[0]) >= b[0] - by && Math.min(a[0], c[0]) <= b[1] + by && Math.max(a[1], c[1]) >= b[2] - by && Math.min(a[1], c[1]) <= b[3] + by);

const inside = (x: number, z: number, level: Level) => within(x, z, BOXES.get(level)!, 0) &&
  pointInRing(x, z, level.rings[0]) && !level.rings.some((r, i) => i > 0 && pointInRing(x, z, r));

/** A level's height at a point inside it: flat, or the ramp's two triangles. */
function heightIn(level: Level, x: number, z: number): number {
  if (!level.ys) return level.y;
  const p = level.rings[0], h = level.ys;
  for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) {
    const d = (p[j][1] - p[k][1]) * (p[i][0] - p[k][0]) + (p[k][0] - p[j][0]) * (p[i][1] - p[k][1]);
    const u = ((p[j][1] - p[k][1]) * (x - p[k][0]) + (p[k][0] - p[j][0]) * (z - p[k][1])) / d;
    const v = ((p[k][1] - p[i][1]) * (x - p[k][0]) + (p[i][0] - p[k][0]) * (z - p[k][1])) / d;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return h[i] * u + h[j] * v + h[k] * (1 - u - v);
  }
  return level.y;
}

/** The slab's top at a point (the highest level or ramp over it), or null off the slab. */
export function slabAt(x: number, z: number): number | null {
  let y: number | null = null;
  if (!within(x, z, ALL, 0)) return y;
  for (const level of reject.on ? levels.at(x, z) : DATA.slabs) if (inside(x, z, level)) y = Math.max(y ?? -Infinity, heightIn(level, x, z));
  return y;
}

type Height<A extends unknown[]> = (x: number, z: number, ...rest: A) => number | null;

/** A ground lookup for things that stand on the deck (figures, lamps, buses): the slab's top over its
 * footprint, else `base`. `base` itself when the slab does not apply. */
export function onSlab(manifest: { sha256: string }, base: Height<[]>): Height<[]> {
  return slabApplies(manifest) ? (x, z) => slabAt(x, z) ?? base(x, z) : base;
}

/** A road or deck height for what drives on it: raised to the slab where it lies under it. A way
 * that already stands above keeps its height, a tunnel stays where it is, and no height (off its own
 * tread: bus headlight pools stop there) stays none. */
export function roadOnSlab<R extends object>(manifest: { sha256: string }, base: Height<[R]>): Height<[R]> {
  if (!slabApplies(manifest)) return base;
  return (x, z, road) => {
    const h = base(x, z, road);
    const way = road as Partial<Way> & { name?: string | null };
    if (way.tunnel || way.name === 'Elliott Street') return h;
    const top = slabAt(x, z);
    if (top !== null && lowerService(way)) return h;
    return h !== null && top !== null && h < top ? top : h;
  };
}

type Way = { cls: string; pts: P2[]; bridge?: boolean; tunnel?: boolean; kind?: string };

// The bridge tag alone cannot distinguish State Farm Drive from the lower
// garage entrances. These six runs end under the arena street, at least 6 m
// below it in both release 50 bakes. Use the shared end node in the source
// road and split transport run (the latter has neither a name nor a way id).
const GARAGE_ENDS: P2[] = [[-453.63, -264.22], [-226.32, -401.85], [-363.90, -300.52],
  [-369.51, -297.96], [-280.27, -353.41], [-276.02, -356.64]];

export function lowerService(way: Partial<Way>): boolean {
  if (way.cls !== 'service' || !way.pts?.length) return false;
  const end = ([x, z]: P2) => GARAGE_ENDS.some(([a, b]) => Math.abs(a - x) < 0.1 && Math.abs(b - z) < 0.1);
  return end(way.pts[0]) || end(way.pts[way.pts.length - 1]);
}

const WALKS = ['footway', 'steps', 'path', 'cycleway', 'pedestrian'];

/** The stretches of a way that keep `keep`'s points, cut at steps of 2 m. */
function runsWhere(pts: readonly P2[], keep: (x: number, z: number) => boolean, lap = false): P2[][] {
  const runs: P2[][] = [];
  let run: P2[] = [], previous: P2 | undefined;
  const flush = () => { if (run.length > 1) runs.push(run); run = []; };
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const p: P2 = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n];
      if (keep(...p)) {
        if (lap && !run.length && previous) run.push(previous);
        run.push(p);
      } else {
        if (lap && run.length) run.push(p);
        flush();
      }
      previous = p;
    }
  }
  flush();
  return runs;
}

/** Paint through the boundary to the next sample. The slab clips it exactly
 * at the edge, without a strip of concrete across the end of the road. */
const onTop = (pts: readonly P2[]) => pts.some((p, i) => i > 0 && reaches(pts[i - 1], p, ALL, 0)) ? runsWhere(pts, (x, z) => slabAt(x, z) !== null, true) : [];

/** A street's paint, without any stretch passing far under a road ramp: it is not on the ramp. Walks
 * stay: the one beside the east ramp is the boulevard's own sidewalk, mapped on the low ground. */
function notUnderRamp<W extends Way>(road: W, ground: (x: number, z: number) => number | null): W[] {
  if (road.bridge || road.tunnel || WALKS.includes(road.cls)) return [road];
  if (!road.pts.some((p, i) => i > 0 && reaches(road.pts[i - 1], p, ROAD_BOX, 0)) || movedToRamp(road.pts)) return [road];
  const under = (x: number, z: number) => DATA.slabs.some(l => l.road && inside(x, z, l) && heightIn(l, x, z) - (ground(x, z) ?? Infinity) >= BELOW_CLEAR_M);
  const whole = runsWhere(road.pts, () => true)[0];
  if (!whole?.some(p => under(...p))) return [road];
  return runsWhere(road.pts, (x, z) => !under(x, z)).map(pts => ({ ...road, pts }));
}

/**
 * The board data as its ground map should paint it with the slab: paving over the footprint, the
 * lawns over that, and the bridge ways that run on the deck painted like the streets they are.
 * Given the `ground`, a street passing far under a road ramp is left off it.
 * For the paint only: geometry, trees and traffic keep the data as it was.
 */
export function slabPaint<C extends { ground?: { kind: string; rings: P2[][] }[]; roads: Way[]; terrainTransport?: { roads: Way[] } }>(city: C, ground?: (x: number, z: number) => number | null): C {
  const cover = (kind: string, rings: P2[][]) => ({ kind, sub: null, name: null, rings });
  const decks = (city.terrainTransport?.roads ?? []).filter(r => r.kind === 'bridge' && !lowerService(r)).flatMap(r => onTop(r.pts).map(pts => ({ ...r, kind: 'ground', bridge: false, pts })));
  return { ...city,
    roads: ground ? city.roads.flatMap(r => notUnderRamp(r, ground)) : city.roads,
    ground: [...(city.ground ?? []), ...DATA.slabs.map(l => cover('slab_paving', l.rings)), ...DATA.lawn.map(rings => cover('slab_lawn', rings))],
    terrainTransport: city.terrainTransport && { ...city.terrainTransport, roads: [...city.terrainTransport.roads, ...decks] } };
}

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

/** Only the deck's second paint pass. Keep each way whole for dashed lines
 * and junctions. The margin includes the widest road casing and its joins.
 * Keep the transport network intact for bridge approaches. */
export function slabMapArea<C extends { ground?: { rings: P2[][] }[]; roads: Way[] }>(city: C): C {
  const near = (points: P2[]) => {
    const [x0, x1, z0, z1] = boxOf(points);
    return x0 <= ALL[1] + 40 && x1 >= ALL[0] - 40 && z0 <= ALL[3] + 40 && z1 >= ALL[2] - 40;
  };
  return { ...city, roads: city.roads.filter(r => near(r.pts)),
    ground: city.ground?.filter(g => g.rings.length && near(g.rings[0])) };
}

/** The ground the deck's own map covers: the slab's extent. */
export function slabBounds(): Bounds {
  const pts = DATA.slabs.flatMap(l => l.rings[0]), xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
  return { minX: Math.floor(Math.min(...xs)), maxX: Math.ceil(Math.max(...xs)), minZ: Math.floor(Math.min(...zs)), maxZ: Math.ceil(Math.max(...zs)) };
}

const BELOW = '#8f897d';

/** A ramp piece this far over the ground hides it; nearer, the ground still shows beside it. */
const BELOW_CLEAR_M = 3;
/** A road ramp has moved its street off the ground, so the paint goes slice by slice, wherever the
 * ramp is this far over it. */
const ROAD_CLEAR_M = 0.15, SLICE_M = 2, LAP_M = 0.2;

/** The slices of a road ramp that stand clear of `ground`, each lapped onto the next. */
function clearSlices(level: Level, ground: (x: number, z: number) => number | null): P2[][] {
  const r = level.rings[0], h = level.ys!, len = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]), n = Math.max(1, Math.ceil(len / SLICE_M));
  const at = (a: number, b: number, t: number): P2 => [r[a][0] + (r[b][0] - r[a][0]) * t, r[a][1] + (r[b][1] - r[a][1]) * t];
  const clear = (a: number, b: number, t: number) => h[a] + (h[b] - h[a]) * t - (ground(...at(a, b, t)) ?? Infinity) >= ROAD_CLEAR_M;
  return Array.from({ length: n }, (_, k) => [k / n, Math.min(1, (k + 1) / n + LAP_M / len)])
    .filter(ts => ts.every(t => clear(0, 1, t) && clear(3, 2, t)))
    .map(([s, t]) => [at(0, 1, s), at(0, 1, t), at(3, 2, t), at(3, 2, s)]);
}

/** What lies under the deck is not drawn: plain bare concrete over its footprint on the board's map
 * (whose streets and lawns the deck's own map carries), and under the ramps that stand clear of
 * `ground`. A ramp piece down at the ground keeps the ground's paint; a road ramp, only where it
 * comes down to it. */
export function paintBelow(canvas: { width: number; height: number; getContext(id: '2d'): CanvasRenderingContext2D | null }, bounds: Bounds,
  ground: (x: number, z: number) => number | null, roads: readonly (Way & { name?: string | null })[] = []) {
  const ctx = canvas.getContext('2d')!, sx = canvas.width / (bounds.maxX - bounds.minX), sz = canvas.height / (bounds.maxZ - bounds.minZ);
  ctx.setTransform(sx, 0, 0, sz, -bounds.minX * sx, -bounds.minZ * sz);
  ctx.fillStyle = BELOW;
  const path = (rings: readonly P2[][]) => {
    for (const ring of rings) { ring.forEach(([x, z], i) => i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)); ctx.closePath(); }
  };
  // Keep the board painter's asphalt and 2.5 m sidewalk casing where Elliott
  // passes beneath Andrew Young. Intersect successive clips so joins stay protected.
  if (roads.length) {
    ctx.save();
    for (const road of roads) {
      if (road.name !== 'Elliott Street' || road.pts.length < 2) continue;
      const half = roadWidth(road) / 2 + 2.5;
      ctx.beginPath();
      ctx.rect(bounds.minX, bounds.minZ, bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
      path([[...parallelPath(road.pts, half), ...parallelPath(road.pts, -half).reverse()]]);
      ctx.clip('evenodd');
    }
  }
  for (const level of DATA.slabs) {
    if (level.road) {
      const slices = clearSlices(level, ground);
      if (slices.length) { ctx.beginPath(); path(slices); ctx.fill('nonzero'); }
      continue;
    }
    if (level.ys) {
      const ring = level.rings[0], x = ring.reduce((n, q) => n + q[0], 0) / ring.length, z = ring.reduce((n, q) => n + q[1], 0) / ring.length;
      if (heightIn(level, x, z) - (ground(x, z) ?? Infinity) < BELOW_CLEAR_M) continue;
    }
    ctx.beginPath();
    path(level.rings);
    ctx.fill('evenodd');
  }
  if (roads.length) ctx.restore();
}

/** The deck's and the ramps' tops: wound up, with map coordinates over `bounds`. */
export function slabTop(bounds: Bounds): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], normal: number[] = [];
  for (const level of DATA.slabs) {
    const contour = level.rings.map(r => r.map(([x, z]) => new THREE.Vector2(x, z)));
    const pts = level.rings.flat();
    // A ramp's two triangles are the ones heightIn reads.
    for (const t of level.ys ? [[0, 1, 2], [0, 2, 3]] : THREE.ShapeUtils.triangulateShape(contour[0], contour.slice(1))) {
      let [i, j, k] = t;
      const [a, b, c] = [pts[i], pts[j], pts[k]];
      if ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) < 0) [j, k] = [k, j];
      const corners = [i, j, k].map(n => new THREE.Vector3(pts[n][0], level.ys?.[n] ?? level.y, pts[n][1]));
      const up = new THREE.Triangle(...(corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3])).getNormal(new THREE.Vector3());
      for (const { x, y, z } of corners) {
        pos.push(x, y, z);
        normal.push(up.x, up.y, up.z);
        uv.push((x - bounds.minX) / (bounds.maxX - bounds.minX), (bounds.maxZ - z) / (bounds.maxZ - bounds.minZ));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** How far under the slab, and how far over the ground, a deck's face is before it counts as covered. */
const COVERED_M = 0.1, ELEVATED_M = 1.5;
/** The released street's own sidewalks run up to this far outside the new street's edge; they go with it. */
const SIDEWALK_REACH_M = 4;

// The old sidewalks alongside the flat street go with it. Beyond either end
// the separate footway decks must reach the street, beside the narrower ramp.
// The ramp tops overlap the flat street by 20 cm, so use their transverse lines.
const arenaEnds = DATA.slabs.filter(l => l.ys && !l.road).map(({ rings: [[a, b, , d]] }) => {
  const side = (x: number, z: number) => (x - a[0]) * (d[1] - a[1]) - (z - a[1]) * (d[0] - a[0]);
  const outward = Math.sign(side(...b));
  return {
    beyond: (x: number, z: number) => outward * side(x, z) > 0,
    near: (x: number, z: number) => Math.abs(x - (a[0] + d[0]) / 2) < 18 && Math.abs(z - (a[1] + d[1]) / 2) < 18,
  };
});

/** The street's height if this point is just outside it, else null. */
function besideStreet(x: number, z: number): number | null {
  const found = DATA.slabs.find(l => l.street && !l.ys && within(x, z, BOXES.get(l)!, SIDEWALK_REACH_M) && l.rings[0].some((p, i, r) => segDist(x, z, p, r[(i + 1) % r.length]) <= SIDEWALK_REACH_M));
  return found && !arenaEnds.some(end => end.beyond(x, z)) ? found.y : null;
}

/** A road ramp's copy below reaches this far past the ramp's sides: its walls. */
const COPY_REACH_M = 1;

/** A way runs this far along a road ramp's middle before it counts as having moved onto it: a road
 * only crossing underneath does not. */
const ALONG_M = 10;

/** Whether a way has moved up onto a road ramp. */
export function movedToRamp(pts: readonly P2[]): boolean {
  const middles = DATA.slabs.filter(l => l.road).map(l => {
    const r = l.rings[0], mid = (a: number, b: number): P2 => [(r[a][0] + r[b][0]) / 2, (r[a][1] + r[b][1]) / 2];
    return [mid(0, 3), mid(1, 2)];
  });
  let along = 0;
  for (let i = 1; i < pts.length; i++) {
    if (!reaches(pts[i - 1], pts[i], ROAD_BOX, COPY_REACH_M)) continue;
    const [a, b] = [pts[i - 1], pts[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len));
    for (let k = 0; k < n; k++) {
      const x = a[0] + (b[0] - a[0]) * (k + 0.5) / n, z = a[1] + (b[1] - a[1]) * (k + 0.5) / n;
      if (middles.some(([p, q]) => segDist(x, z, p, q) <= COPY_REACH_M)) along += len / n;
    }
  }
  return along >= ALONG_M;
}

/** The road ramp's height if this point is on it or just beside it, else null. */
function overRoadRamp(x: number, z: number): number | null {
  for (const level of DATA.slabs) {
    if (!level.road || !within(x, z, BOXES.get(level)!, COPY_REACH_M)) continue;
    const r = level.rings[0], h = level.ys!;
    if (inside(x, z, level)) return heightIn(level, x, z);
    for (const [a, b] of [[0, 1], [3, 2]]) if (segDist(x, z, r[a], r[b]) <= COPY_REACH_M) {
      const dx = r[b][0] - r[a][0], dz = r[b][1] - r[a][1];
      const t = Math.max(0, Math.min(1, ((x - r[a][0]) * dx + (z - r[a][1]) * dz) / (dx * dx + dz * dz)));
      return h[a] + (h[b] - h[a]) * t;
    }
  }
  return null;
}

/** Whether the slab covers a deck at this point and height: under the slab and clear of the ground.
 * `moved`: a face of a way that has moved onto a road ramp; under the ramp it goes however near the
 * ground it is. */
export function slabCovers(x: number, y: number, z: number, ground: (x: number, z: number) => number | null, moved = false): boolean {
  const ramp = moved ? overRoadRamp(x, z) : null;
  if (ramp !== null && ramp - y > COVERED_M) return true;
  const top = slabAt(x, z) ?? besideStreet(x, z);
  return top !== null && top - y > COVERED_M && y - (ground(x, z) ?? -Infinity) > ELEVATED_M;
}

/** A deck wall's face middles, as [share of the way to its inner line, height above its base]: the
 * outer and inner 0.85 m sides, and the cap. */
const WALL_FACES = [[0, 0.425], [1, 0.425], [0.5, 0.85]] as const;

/**
 * The stations a deck's wall is drawn between, simplified apart over each stretch the slab covers and
 * each it does not. `hideCovered` takes a face whole by its middle, so one long quad across the slab's
 * edge would lose the wall out in the open with the part under the deck.
 */
export function wallStations(pts: readonly number[][], inner: readonly number[][], ground: (x: number, z: number) => number | null,
  simplify: (part: number[][]) => number[]): number[] {
  // Judged where the culler judges: the middle of each side face, and of the cap on top.
  const covered = (i: number) => {
    const [a, b, c, d] = [pts[i], pts[i + 1], inner[i], inner[i + 1]];
    const at = (k: number, in_: number) => (a[k] + b[k]) / 2 * (1 - in_) + (c[k] + d[k]) / 2 * in_;
    return WALL_FACES.map(([in_, up]) => slabCovers(at(0, in_), at(1, in_) + up, at(2, in_), ground)).join();
  };
  const keep = [0];
  let from = 0, was = covered(0);
  for (let i = 1; i < pts.length; i++) {
    const now = i === pts.length - 1 ? null : covered(i);
    if (now === was) continue;
    for (const k of simplify(pts.slice(from, i + 1)).slice(1)) keep.push(from + k);
    from = i;
    was = now ?? was;
  }
  return keep;
}

/**
 * Bridge decks the slab covers are not drawn: a copy of `position` with each of these triangles that
 * the slab covers shrunk to a point. Two neighbours sharing an edge (a quad of tread or wall) go
 * together, by their common middle, so no half quad is left as a sawtooth. The triangle order is
 * kept, and so is the original, which the deck heights are read from.
 */
export function hideCovered(position: THREE.BufferAttribute, triangles: Iterable<number>, ground: (x: number, z: number) => number | null,
  moved: ReadonlySet<number> = new Set()): THREE.BufferAttribute {
  const out = position.clone(), v = out.array, from = position.array, list = [...triangles];
  const same = (a: number, b: number) => from[a] === from[b] && from[a + 1] === from[b + 1] && from[a + 2] === from[b + 2];
  /** How many corners of triangle `a` are corners of triangle `b` too. */
  const shared = (a: number, b: number) => {
    let n = 0;
    for (let i = 9 * a; i < 9 * a + 9; i += 3) if (same(i, 9 * b) || same(i, 9 * b + 3) || same(i, 9 * b + 6)) n++;
    return n;
  };
  const sum = (t: number, k: number, start: number) => start + from[9 * t + k] + from[9 * t + 3 + k] + from[9 * t + 6 + k];
  const collapse = (t: number) => { for (let k = 3; k < 9; k++) v[9 * t + k] = v[9 * t + (k % 3)]; };
  for (let n = 0; n < list.length;) {
    const a = list[n], b = n + 1 < list.length && shared(a, list[n + 1]) === 2 ? list[n + 1] : null;
    n += b === null ? 1 : 2;
    const mid = (k: number) => b === null ? sum(a, k, 0) / 3 : sum(b, k, sum(a, k, 0)) / 6;
    const x = mid(0), z = mid(2);
    if (!within(x, z, ALL, SIDEWALK_REACH_M) || !slabCovers(x, mid(1), z, ground, moved.has(a))) continue;
    // Keep the last tread if a corner still projects beyond the street end.
    // Testing only the centre of a 2 m quad can leave a metre of open air.
    if (arenaEnds.some(end => end.near(x, z))) {
      const projects = (t: number) => {
        for (let k = 9 * t; k < 9 * t + 9; k += 3) {
          const px = from[k], pz = from[k + 2];
          if (slabAt(px, pz) === null && arenaEnds.some(end => end.beyond(px, pz))) return true;
        }
        return false;
      };
      if (projects(a) || (b !== null && projects(b))) continue;
    }
    collapse(a);
    if (b !== null) collapse(b);
  }
  return out;
}

/** A face taller than this stands on piers with open floors (the deck over the garages); shorter
 * ones, the steps between terraces, are solid. */
const OPEN_OVER_M = 5;
const FASCIA_M = 1.6, FLOOR_EVERY_M = 5, FLOOR_M = 0.35, PIER_EVERY_M = 14, PIER_M = 1.2, STEP_M = 3;
/** A portal's side walls run this far back under the deck, stopping this far short of any track
 * that runs aslant across their way. */
const PORTAL_M = 12, PORTAL_CLEAR_M = 2.5;
/** How far outside the slab's box a track or street segment can still matter to its edges. */
const SEGMENT_REACH_M = 8;
/** An edge with at least this drop has a parapet, all along it. No way leaves the deck at its own
 * level across an edge (they all lie 3 m or more below it, or meet a ramp), so none opens it. */
const PARAPET_DROP_M = 1, PARAPET_M = 0.9, PARAPET_THICK_M = 0.28;
const FACE = '#b9b2a2', FLOOR = '#a49d8e', PIER = '#9a9384';
/** The deck's edges, and the street's: a thinner pale fascia on slim piers, no floors between. */
const DECK_EDGE = { fascia: FASCIA_M, floors: true, every: PIER_EVERY_M, pier: PIER_M, face: FACE, post: PIER };
const STREET_EDGE = { fascia: 0.9, floors: false, every: 18, pier: 0.8, face: '#d9d3c7', post: '#bdb6a7' };

/** The edges of the deck and ramps, down to the deck or the ground beyond. Piers keep off the
 * tracks in `rails` and the streets in `roads`. An edge with a drop has a parapet. Where a track runs in under a deck edge the face is
 * a portal: no floor across it, and a side wall at each end. A ramp's foot, where it meets r28's deck, has none. */
export function slabEdges(ground: (x: number, z: number) => number | null, rails: readonly Way[], roads: readonly Way[] = [],
  top = slabTop(slabBounds())): THREE.BufferGeometry {
  const b = new Builder();
  // The slab replaces road faces in the transport shadow pass. Wind its
  // underside down so the edge mesh casts from above with its existing
  // depth shader. Reuse the exact top triangulation, including the holes.
  const pos = top.getAttribute('position');
  const cornerAt = (i: number) => [pos.getX(i), pos.getY(i) - 0.1, pos.getZ(i)];
  for (let i = 0; i < pos.count; i += 3) b.tri(cornerAt(i), cornerAt(i + 2), cornerAt(i + 1), FACE);
  // Only segments near the slab can answer: every question is asked within a metre of its edges
  // (a portal's walls run inwards), and reaches 4.5 m at most.
  const nearby = (ways: readonly Way[], radius: number) => {
    const index = new PlacementIndex<[P2, P2]>(32);
    const all: [P2, P2][] = [];
    for (const way of ways) for (let i = 1; i < way.pts.length; i++) {
      const pair: [P2, P2] = [way.pts[i - 1], way.pts[i]];
      if (!reject.on) all.push(pair);
      else if (reaches(...pair, ALL, SEGMENT_REACH_M)) index.add(pair, pair, radius);
    }
    return (x: number, z: number, by = radius) =>
      (reject.on ? index.at(x, z) : all).some(([a, c]) => segDist(x, z, a, c) < by);
  };
  const groundTracks = rails.filter(r => r.kind === 'ground');
  const halls = hasHallTracks(groundTracks);
  if (halls) for (const pts of hallTracks) groundTracks.push({cls: 'standard_gauge', kind: 'ground', pts});
  const nearTrack = nearby(groundTracks, 4.5);
  const onStreet = nearby(roads.filter(r => !WALKS.includes(r.cls)), 4);
  const wall = (p: P2, q: P2, low: number, highP: number, color: string, highQ = highP, lowQ = low) => {
    const f = [[p[0], low, p[1]], [q[0], lowQ, q[1]], [q[0], highQ, q[1]], [p[0], highP, p[1]]];
    b.quad(f[0], f[1], f[2], f[3], color);
    b.quad(f[0], f[3], f[2], f[1], color);
  };
  /** A parapet piece along p→q standing on the edge, `PARAPET_THICK_M` thick inwards, with its top. */
  const parapet = (p: P2, q: P2, yp: number, yq: number, nx: number, nz: number) => {
    const t = PARAPET_THICK_M, pi: P2 = [p[0] - nx * t, p[1] - nz * t], qi: P2 = [q[0] - nx * t, q[1] - nz * t];
    const face = (a: number[], c: number[], d: number[], e: number[], toward: number[]) => {
      const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2] >= 0) b.quad(a, c, d, e, PAL.concrete); else b.quad(a, e, d, c, PAL.concrete);
    };
    const at = (x: P2, y: number) => [x[0], y, x[1]];
    face(at(p, yp), at(q, yq), at(q, yq + PARAPET_M), at(p, yp + PARAPET_M), [nx, 0, nz]);
    face(at(pi, yp), at(qi, yq), at(qi, yq + PARAPET_M), at(pi, yp + PARAPET_M), [-nx, 0, -nz]);
    face(at(p, yp + PARAPET_M), at(q, yq + PARAPET_M), at(qi, yq + PARAPET_M), at(pi, yp + PARAPET_M), [0, 1, 0]);
  };
  for (const level of DATA.slabs) for (const ring of level.rings) {
    const ordinary = level.street ? STREET_EDGE : DECK_EDGE;
    let along = 0, open: boolean | null = null;
    for (let i = 0; i < ring.length; i++) {
      if (level.ys && i === 1) continue; // the ramp's foot
      // The arena ramp's southern walk carries the outside guard. Its
      // other edge opens onto the apron and the State Farm junction.
      if (level.ys && !level.road && ring[0][0] < -400 && i === 2) continue;
      const ya = level.ys?.[i] ?? level.y, yc = level.ys?.[(i + 1) % ring.length] ?? level.y;
      const a = ring[i], c = ring[(i + 1) % ring.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 0.1) continue;
      // A full 1.6 m fascia here leaves only 6.7 m over the south rails.
      // Thin the beam along the three segments framing this oblique opening.
      const edge = halls && a[1] >= -231 && a[1] <= -217 && a[0] >= -582 && a[0] <= -556
        ? { ...ordinary, fascia: 1 } : ordinary;
      // A road ramp starts 20 cm inside the plaza. Across its crest the
      // two tops already overlap. A bevel here stripes the carriageway.
      if (!level.ys && DATA.slabs.some(r => {
        if (!r.road || r.y !== level.y) return false;
        const [u, , , v] = r.rings[0];
        return segDist(...a, u, v) < 0.3 && segDist(...c, u, v) < 0.3;
      })) { open = null; along += len; continue; }
      let nx = -(c[1] - a[1]) / len, nz = (c[0] - a[0]) / len;
      // Outward: away from this terrace.
      if (inside((a[0] + c[0]) / 2 + nx * 0.4, (a[1] + c[1]) / 2 + nz * 0.4, level)) { nx = -nx; nz = -nz; }
      const n = Math.max(1, Math.ceil(len / STEP_M));
      // The three-metre samples still decide every opening, post and
      // change of grade. Along this one straight side the parapet, fascia
      // and each floor are planar. Draw one quad per continuous face.
      type Span = { p: P2; q: P2; yp: number; yq: number; end: number };
      const parapets: Span[] = [], fascias: Span[] = [], floors: Span[][] = [];
      const posts: { left: P2; right: P2; foot: number }[] = [];
      const extend = (runs: Span[], k: number, p: P2, q: P2, yp: number, yq: number) => {
        const last = runs[runs.length - 1];
        if (last?.end === k) {
          last.q = q;
          last.yq = yq;
          last.end++;
        } else runs.push({ p, q, yp, yq, end: k + 1 });
      };
      for (let k = 0; k < n; k++) {
        const p: P2 = [a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n], q: P2 = [a[0] + (c[0] - a[0]) * (k + 1) / n, a[1] + (c[1] - a[1]) * (k + 1) / n];
        const mx = (p[0] + q[0]) / 2 + nx * 0.6, mz = (p[1] + q[1]) / 2 + nz * 0.6;
        const beside = slabAt(mx, mz), g = ground(mx, mz);
        const below = Math.max(beside ?? -Infinity, g ?? -Infinity);
        const from = along;
        along += len / n;
        const yp = ya + (yc - ya) * k / n, yq = ya + (yc - ya) * (k + 1) / n;
        // At grade, finish the shoulder with a narrow sloping kerb. A vertical
        // face this shallow breaks up into dots in the depth outline.
        // Where the arena apron borders a ramp, bevel the exposed concrete
        // into its shoulder too. The ramp and apron meet at a shallow angle.
        const apron = !level.street && beside !== null && yp > beside && yp - beside < PARAPET_DROP_M;
        if (apron || level.road && beside === null && (yp + yq) / 2 - below < 0.3 && (i === 0 || i === 2)) {
          const toe = ([x, z]: P2, y: number) => {
            const tx = x + nx * 0.55, tz = z + nz * 0.55;
            const base = apron ? slabAt(tx, tz) ?? beside : ground(tx, tz);
            return [tx, Math.min(y, base ?? y) - 0.04, tz];
          };
          const u = [p[0], yp, p[1]], v = [q[0], yq, q[1]];
          const r = toe(p, yp), s = toe(q, yq);
          if ((q[1] - p[1]) * nx > (q[0] - p[0]) * nz) b.quad(u, v, s, r, edge.face);
          else b.quad(v, u, r, s, edge.face);
          open = null;
          continue;
        }
        // Close the last 3 m of apron against the ramp. Street ends overlap
        // the ramp tops, where even a shallow wall draws across the lanes.
        const lip = beside !== null && !level.street ? 0.001 : 0.15;
        if (!Number.isFinite(below) || (yp + yq) / 2 - below < lip) { open = null; continue; }
        if ((yp + yq) / 2 - below >= PARAPET_DROP_M)
          extend(parapets, k, p, q, yp, yq);
        const track = nearTrack((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
        // A side wall where the face turns into a track's mouth, or out of it.
        if (edge.floors && open !== null && track !== open) {
          let deep = 0;
          while (deep < PORTAL_M && !nearTrack(p[0] - nx * (deep + 0.5), p[1] - nz * (deep + 0.5), PORTAL_CLEAR_M)) deep += 0.5;
          if (deep > 0) wall(p, [p[0] - nx * deep, p[1] - nz * deep], (ground(...p) ?? below) - 0.3, yp - edge.fascia, edge.face);
        }
        open = track;
        if (!track && (beside !== null || (yp + yq) / 2 - below <= OPEN_OVER_M)) { wall(p, q, below - 0.3, yp, edge.face, yq); continue; }
        extend(fascias, k, p, q, yp, yq);
        for (let j = 0, y = level.y - FLOOR_EVERY_M; edge.floors && !track && y > below + 2; j++, y -= FLOOR_EVERY_M)
          extend(floors[j] ??= [], k, p, q, y, y);
        if (Math.floor(from / edge.every) !== Math.floor(along / edge.every) && !nearTrack(...p) && !onStreet(...p)) {
          const tx = (c[0] - a[0]) / len * edge.pier / 2, tz = (c[1] - a[1]) / len * edge.pier / 2;
          const corner = (s: number, d: number): P2 => [p[0] + tx * s - nx * d, p[1] + tz * s - nz * d];
          const w = edge.pier;
          const sides: [P2, P2][] = [[corner(-1, 0), corner(1, 0)], [corner(1, 0), corner(1, w)], [corner(1, w), corner(-1, w)], [corner(-1, w), corner(-1, 0)]];
          const foot = (ground(...p) ?? below) - 0.3;
          if (edge.floors) posts.push({ left: sides[0][0], right: sides[0][1], foot });
          for (const [s, t] of sides) wall(s, t, foot, yp - edge.fascia, edge.post);
        }
      }
      for (const { p, q, yp, yq } of parapets) parapet(p, q, yp, yq, nx, nz);
      for (const { p, q, yp, yq } of fascias) wall(p, q, yp - edge.fascia, yp, edge.face, yq, yq - edge.fascia);
      // The front of a pier is coplanar with the floor bands. Stop
      // each band at the post sides so the two colours never fight.
      const alongEdge = (p: P2) => (p[0] - a[0]) * (c[0] - a[0]) + (p[1] - a[1]) * (c[1] - a[1]);
      for (const floor of floors) for (const { p, q, yp } of floor) {
        let start = p;
        for (const { left, right, foot } of posts) {
          if (alongEdge(left) >= alongEdge(q)) break;
          if (foot > yp - FLOOR_M || alongEdge(right) <= alongEdge(start)) continue;
          if (alongEdge(left) > alongEdge(start)) wall(start, left, yp - FLOOR_M, yp, FLOOR);
          start = right;
        }
        if (alongEdge(start) < alongEdge(q)) wall(start, q, yp - FLOOR_M, yp, FLOOR);
      }
    }
  }
  return compactAttributes(b.geometry({ byteNormals: true }));
}
