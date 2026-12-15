// People walking, jogging and cycling in parks (docs/park-people-plan.md). All of it is
// illustrative: nothing measures how busy a park is. Boards add and remove routes as they mount;
// StreetFigures draws whoever this offers into its one kit mesh.
//
// A figure's position is a pure function of the scene clock. Whether it shows follows its seeded
// rank against the hour, season and weather, and, when more would show than the cap, against what
// fits in the view.
import * as THREE from 'three';
import type { Atmosphere } from '../core/atmosphere';
import type { Build } from '../core/slice';
import { bridgeOf, eastTrailCity, TRAIL_DECK_WIDTH, trailDeck } from '../terrain/eastside-trail';
import { roadWidth, type TerrainCity } from '../terrain/transport-data';
import { hashStr, pointInRing, rng, segDist, type P2 } from '../vignette/geom';
import { PlacementIndex } from '../vignette/spatial';
import { local } from '../vignette/time';
import { KIND, type Kind } from './figure-kit';
import { figureLooks } from './figure-looks';
import { strideAngle } from './walkways';

export const parkPeopleTier = 'illustrative' as const;

/** The boards that hold a listed park or the Eastside Trail; the east rows load only under ?east=1.
 * Figures are read in this order. */
export const PARK_BOARDS = ['downtown', 'auburn', 'north-band', 'midtown-south', 'midtown-central', 'midtown-upper',
  'brookwood-south', 'r16', 'south-band', 'summerhill-north', 'east-s1', 'east-s2', 'east-s3', 'east-s4', 'east-s5',
  'east-s6', 'east-s7', 'east-s8', 'east-s9', 'east-s10', 'east-s11'];
/** Named parks of at least 1 ha with at least 100 m of mapped path on those boards
 * (docs/park-people-plan.md). */
export const PARKS = new Set(['Piedmont Park', 'Centennial Olympic Park', 'Pemberton Place', 'Central Park',
  'Rosa L. Burney Park', 'Butler Park Recreation Center', 'Georgia International Plaza', 'Capitol Hill',
  'The Home Depot Backyard', 'Renaissance Park', 'Rawson-Washington Park', 'Tanyard Creek Park', 'Grant Park',
  'Woodruff Park', 'Midtown Green', 'Dale Way Park', 'Historic Fourth Ward Park', 'Freedom Park',
  'Morningside Nature Preserve', 'Cabbagetown Park', 'Orme Park', 'Springvale Park', 'John Howell Memorial Park']);
/** A trail, not a park: walked along its whole length, in or out of any park. The data spells it
 * three ways. */
const TRAIL = /beltline eastside trail/i;
/** Parks whose wide `pedestrian` ways also take bikes. An estimate: the boards' part of Piedmont
 * has no mapped cycleway, and people do ride its paths. */
const BIKES_ON_PEDESTRIAN = new Set(['Piedmont Park']);

/** Most figures drawn at once. */
export const PARK_CAP = { low: 150, high: 300 };
/** Metres of path per figure when the park is at its busiest. */
const SPACING = { low: 40, high: 20 };
/** The Eastside Trail is the city's busiest walk, busier than any park: on a November Saturday
 * afternoon High shows one figure about every 10 m. */
const TRAIL_SPACING = { low: 16, high: 8 };

const STEP = 4;
const MAX_ROUTE = 300;
const MIN_ROUTE = 24;
const BINS = 64;
/** A figure under this height on screen, in CSS px, is not drawn. */
const MIN_PIXELS = 1.5;
/** How far a figure still stands that tall: every walker and rider in City stops there. */
export const figureReach = (focalPixels: number) => 1.7 * focalPixels / MIN_PIXELS;

const walkable = new Set(['footway', 'path', 'pedestrian', 'cycleway']);
const streetside = new Set(['sidewalk', 'crosswalk', 'crossing']);
const carriageways = new Set(['service', 'residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway', 'living_street']);

type GroundAt = (x: number, z: number) => number | null;

export interface ParkPerson { kind: Kind; look: number; size: number; speed: number; phase: number; rank: number }
export interface ParkRoute {
  /** x, ground y, z per sample. */
  points: Float32Array;
  along: Float32Array;
  loop: boolean;
  people: ParkPerson[];
  /** How many people have a rank in each of BINS equal steps. */
  ranks: Uint16Array;
  bounds: THREE.Sphere;
}

// ---- how busy, by clock and sky ------------------------------------------------------------

// Local hour and share of the busiest crowd, interpolated between.
const WEEKDAY = [[5.5, 0], [6.5, .15], [8, .45], [10.5, .35], [13, .6], [15.5, .45], [18.5, .8], [20.5, .4], [22, .12], [23.5, 0]];
const WEEKEND = [[5.5, 0], [6.5, .1], [8, .3], [10.5, .7], [13, 1], [15.5, 1], [18.5, .75], [20.5, .45], [22, .15], [23.5, 0]];
// Day of year: mid winter, spring, summer, autumn, and winter again.
const SEASON = [[-77, .95], [15, .55], [105, 1], [196, .8], [288, .95], [380, .55]];

function between(knots: number[][], x: number) {
  if (x <= knots[0][0]) return knots[0][1];
  for (let i = 1; i < knots.length; i++) {
    const [b, vb] = knots[i];
    if (x > b) continue;
    const [a, va] = knots[i - 1];
    return va + (vb - va) * (x - a) / (b - a);
  }
  return knots[knots.length - 1][1];
}

export type Sky = Pick<Atmosphere, 'dark' | 'rain' | 'snow' | 'fog'>;

export function parkDensity(ms: number, sky: Sky) {
  const { hour, weekend, doy } = local(new Date(ms));
  return between(weekend ? WEEKEND : WEEKDAY, hour) * between(SEASON, doy)
    * (1 - .85 * sky.rain) * (1 - .7 * Math.min(1, sky.snow / .7)) * (1 - .15 * sky.fog) * (1 - .3 * sky.dark);
}

// ---- routes ---------------------------------------------------------------------------------

interface Piece { pts: P2[]; bikes: boolean; trail: boolean }

const heading = (a: P2, b: P2) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Join ways that meet end to end, taking the straightest continuation, so a walk is not cut at
 * every mapped junction. */
function chain(pieces: Piece[]): Piece[] {
  const key = (p: P2) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;
  const ends = new Map<string, number[]>();
  pieces.forEach((piece, i) => {
    for (const p of [piece.pts[0], piece.pts[piece.pts.length - 1]]) {
      const at = ends.get(key(p));
      if (at) at.push(i); else ends.set(key(p), [i]);
    }
  });
  const used = new Set<number>();
  const out: Piece[] = [];
  function extend(line: P2[], bikes: boolean, trail: boolean) {
    for (;;) {
      const tip = line[line.length - 1], going = heading(line[line.length - 2], tip);
      let best = -1, bestTurn = Math.PI / 3, next: P2[] = [];
      for (const i of ends.get(key(tip)) ?? []) {
        if (used.has(i) || pieces[i].bikes !== bikes || pieces[i].trail !== trail) continue;
        const pts = key(pieces[i].pts[0]) === key(tip) ? pieces[i].pts : [...pieces[i].pts].reverse();
        const t = turn(going, heading(pts[0], pts[1]));
        if (t < bestTurn) { best = i; bestTurn = t; next = pts; }
      }
      if (best < 0) return;
      used.add(best);
      for (let i = 1; i < next.length; i++) line.push(next[i]);
    }
  }
  pieces.forEach((piece, i) => {
    if (used.has(i)) return;
    used.add(i);
    const line = [...piece.pts];
    extend(line, piece.bikes, piece.trail);
    line.reverse();
    extend(line, piece.bikes, piece.trail);
    out.push({ pts: line, bikes: piece.bikes, trail: piece.trail });
  });
  return out;
}

function route(samples: number[], loop: boolean, bikes: boolean, spacing: number): ParkRoute {
  const points = new Float32Array(samples);
  const n = points.length / 3;
  const along = new Float32Array(n);
  const bounds = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    bounds.expandByPoint(v.fromArray(samples, i * 3));
    if (i) along[i] = along[i - 1] + Math.hypot(points[i * 3] - points[i * 3 - 3], points[i * 3 + 2] - points[i * 3 - 1]);
  }
  const length = along[n - 1];
  const random = rng(hashStr(`park-people:${samples[0].toFixed(1)},${samples[2].toFixed(1)},${length.toFixed(1)}`));
  const count = Math.floor(length / spacing) + (random() < (length / spacing) % 1 ? 1 : 0);
  const ranks = new Uint16Array(BINS);
  const people: ParkPerson[] = [];
  for (let i = 0; i < count; i++) {
    const pick = random();
    const kind: Kind = bikes && random() < .25 ? KIND.cyclist
      : pick < .71 ? KIND.walker : pick < .87 ? KIND.jogger : KIND.dogWalker;
    const f = random();
    const speed = kind === KIND.cyclist ? 3.5 + f * 1.1 : kind === KIND.jogger ? 2.4 + f * .8
      : kind === KIND.dogWalker ? .9 + f * .4 : 1.05 + f * .45;
    const rank = random();
    ranks[Math.floor(rank * BINS)]++;
    people.push({ kind, speed, rank, look: Math.floor(random() * figureLooks.length), size: .94 + random() * .11,
      phase: random() * (loop ? length : 2 * length) });
  }
  const sphere = bounds.getBoundingSphere(new THREE.Sphere());
  sphere.radius += 2;
  return { points, along, loop, people, ranks, bounds: sphere };
}

/** A board's park routes. Heights are sampled once, here; drawing never samples terrain. */
export function* parkRouteSteps(city: TerrainCity, ground: GroundAt, low: boolean): Build<ParkRoute[]> {
  const parks = (city.ground ?? []).filter(g => g.kind === 'park' && g.name && PARKS.has(g.name));
  // The trail's bridges that have a drawn deck; any other bridge is left empty.
  const decks = (eastTrailCity(city) ? city.roads : []).flatMap(r => {
    const bridge = r.bridge && TRAIL.test(r.name ?? '') ? bridgeOf(r) : undefined;
    return bridge ? [{ road: r, ...trailDeck(city, r, bridge) }] : [];
  });
  const onTrail = city.roads.filter(r => walkable.has(r.cls) && TRAIL.test(r.name ?? '') && !r.tunnel
    && (!r.bridge || decks.some(d => d.road === r)));
  if (!parks.length && !onTrail.length) return [];
  const box = (pts: P2[]) => new THREE.Box2().setFromPoints(pts.map(([x, z]) => new THREE.Vector2(x, z)));
  const boxes = parks.map(p => box(p.rings[0]));
  const reach = [...boxes, ...onTrail.map(r => box(r.pts))];
  /** The deck's height under a trail walker, or null off every deck. The nearest deck wins: two stand
   * side by side at North Avenue and meet at their ends. */
  function deckAt(x: number, z: number) {
    let y: number | null = null, best = TRAIL_DECK_WIDTH / 2;
    for (const { pts, sceneY } of decks) {
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az;
        const f = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const off = Math.hypot(x - ax - f * dx, z - az - f * dz);
        if (off < best) { best = off; y = sceneY[i - 1] + (sceneY[i] - sceneY[i - 1]) * f; }
      }
    }
    return y;
  }
  const probe = new THREE.Vector2();
  function parkAt(x: number, z: number) {
    probe.set(x, z);
    return parks.find((p, i) => boxes[i].containsPoint(probe) && pointInRing(x, z, p.rings[0])
      && !p.rings.some((hole, j) => j > 0 && pointInRing(x, z, hole)));
  }
  // Only what reaches a park is indexed: downtown has thousands of buildings and one slice to spare.
  const near = (pts: P2[], pad: number) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return reach.some(b => x1 + pad >= b.min.x && x0 - pad <= b.max.x && z1 + pad >= b.min.y && z0 - pad <= b.max.y);
  };
  const buildings = new PlacementIndex<P2[]>();
  for (const { rings } of city.buildings) if (rings.length && near(rings[0], 0)) buildings.add(rings[0], rings[0]);
  yield 'park buildings';
  const lanes = new PlacementIndex<{ a: P2; b: P2; half: number }>();
  // Streets draw from both lists (cityTravellers keeps off both too).
  for (const r of [...city.roads, ...city.terrainTransport?.roads.filter(r => r.kind === 'ground') ?? []]) {
    if (('bridge' in r && r.bridge) || ('tunnel' in r && r.tunnel) || !carriageways.has(r.cls)) continue;
    const half = roadWidth(r) / 2;
    if (!near(r.pts, half)) continue;
    for (let i = 1; i < r.pts.length; i++) lanes.add({ a: r.pts[i - 1], b: r.pts[i], half }, [r.pts[i - 1], r.pts[i]], half);
  }
  yield 'park lanes';

  const pieces: Piece[] = [];
  for (const r of city.roads) {
    const trail = onTrail.includes(r);
    if (!walkable.has(r.cls) || streetside.has(r.sub ?? '') || (r.bridge && !trail) || r.tunnel || r.pts.length < 2
      || !near(r.pts, 0)) continue;
    const park = r.pts.map(([x, z]) => parkAt(x, z)).find(Boolean);
    const bikes = r.cls === 'cycleway' || (r.cls === 'pedestrian' && !!park && BIKES_ON_PEDESTRIAN.has(park.name!));
    pieces.push({ pts: r.pts, bikes, trail });
  }
  const tier = low ? 'low' : 'high';
  const routes: ParkRoute[] = [];
  for (const { pts, bikes, trail } of chain(pieces)) {
    const along = [0];
    for (let i = 1; i < pts.length; i++) along.push(along[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const length = along[along.length - 1];
    if (length < MIN_ROUTE) continue;
    const closed = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1;
    const steps = Math.ceil(length / STEP);
    let run: number[] = [], whole = true, vertex = 1, previous: number | null = null;
    const flush = (loop: boolean) => {
      const n = run.length / 3;
      if (n > 1 && (n - 1) * length / steps >= MIN_ROUTE) routes.push(route(run, loop, bikes, (trail ? TRAIL_SPACING : SPACING)[tier]));
      run = [];
    };
    for (let i = 0; i <= steps; i++) {
      const s = length * i / steps;
      while (vertex < pts.length - 1 && along[vertex] < s) vertex++;
      const a = pts[vertex - 1], b = pts[vertex];
      const f = (s - along[vertex - 1]) / (along[vertex] - along[vertex - 1] || 1);
      const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
      const deck = trail ? deckAt(x, z) : null;
      const y = deck ?? (trail || parkAt(x, z) ? ground(x, z) : null);
      // The trail crosses streets, over them on a deck or at grade, where a park path stops. Nobody
      // walks through a building: a deck's run-on passes into 725 Ponce's footprint.
      const clear = y !== null && !buildings.at(x, z).some(ring => pointInRing(x, z, ring))
        && (trail || !lanes.at(x, z).some(l => segDist(x, z, l.a, l.b) < l.half));
      // A rise steeper than one in four ends the walk on this side of it. Not on the trail: its deck
      // ends meet the drawn ground with up to a metre's step, and the walk goes on.
      const steep = !trail && clear && previous !== null && Math.abs(y - previous) > length / steps * .25;
      if (!clear || steep) { whole = false; flush(false); }
      previous = clear ? y : null;
      if (!clear) continue;
      run.push(x, y, z);
      // The trail is not cut, so nobody turns back in the middle of it.
      if (!trail && (run.length / 3 - 1) * length / steps >= MAX_ROUTE && i < steps) {
        whole = false;
        flush(false);
        run.push(x, y, z);
      }
    }
    flush(closed && whole);
    yield 'park routes';
  }
  return routes;
}

// ---- who is in view -------------------------------------------------------------------------

export interface ParkPose { x: number; y: number; z: number; angle: number; stride: number }

/** Where a person is at `seconds` of scene time, keeping right and turning back at a route's end. */
export function parkPose(r: ParkRoute, person: ParkPerson, seconds: number, out: ParkPose) {
  const { along, points } = r;
  const length = along[along.length - 1];
  const period = r.loop ? length : 2 * length;
  const travelled = seconds * person.speed + person.phase;
  const u = (travelled % period + period) % period;
  const dir = r.loop || u < length ? 1 : -1;
  const s = dir === 1 ? u : period - u;
  let lo = 0, hi = along.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (along[mid] <= s) lo = mid; else hi = mid;
  }
  const a = lo * 3, b = a + 3, run = along[lo + 1] - along[lo] || 1, f = (s - along[lo]) / run;
  const dx = (points[b] - points[a]) / run, dz = (points[b + 2] - points[a + 2]) / run;
  // Ease across the centreline over the last metre of a turnaround.
  const side = r.loop ? -.45 : -.45 * dir * Math.min(1, u, Math.abs(length - u), period - u);
  out.x = points[a] + (points[b] - points[a]) * f + side * dz;
  out.y = points[a + 1] + (points[b + 1] - points[a + 1]) * f;
  out.z = points[a + 2] + (points[b + 2] - points[a + 2]) * f - side * dx;
  out.angle = Math.atan2(dir * dx, dir * dz);
  out.stride = Math.sin(strideAngle(person.kind === KIND.cyclist, travelled));
  return out;
}

export class ParkPeople {
  readonly cap: number;
  /** Changes whenever the same camera and tick would show something else. */
  version = 0;
  private readonly boards = new Map<string, ParkRoute[]>();
  private readonly visible: ParkRoute[] = [];
  private readonly counts = new Uint32Array(BINS);
  private readonly pose: ParkPose = { x: 0, y: 0, z: 0, angle: 0, stride: 0 };
  private readonly sphere = new THREE.Sphere(new THREE.Vector3(), 1.5);
  private sky: Sky = { dark: 0, rain: 0, snow: 0, fog: 0 };
  private density = 0;
  private densityKey = '';

  constructor(low: boolean, private readonly still = false) {
    this.cap = low ? PARK_CAP.low : PARK_CAP.high;
  }

  setBoard(id: string, routes: ParkRoute[]) {
    this.boards.set(id, routes);
    this.version++;
  }
  removeBoard(id: string) {
    if (this.boards.delete(id)) this.version++;
  }
  /** The conditions City is drawing: the target sky, not the eased one. */
  setSky(sky: Sky) {
    this.sky = sky;
  }

  /** Call before `emit`, so `version` reflects the clock and sky. */
  refresh(ms: number) {
    const { dark, rain, snow, fog } = this.sky;
    const key = `${Math.floor(ms / 60000)},${dark.toFixed(2)},${rain},${snow},${fog}`;
    if (key === this.densityKey) return;
    this.densityKey = key;
    this.density = parkDensity(Math.floor(ms / 60000) * 60000, this.sky);
    this.version++;
  }

  /** Offers each figure in view. Over the cap, everywhere in view thins alike. */
  emit(seconds: number, camera: THREE.Vector3, frustum: THREE.Frustum, focalPixels: number,
    draw: (person: ParkPerson, pose: ParkPose) => void) {
    const reach = figureReach(focalPixels);
    this.visible.length = 0;
    this.counts.fill(0);
    // Mount order must not matter, so boards are read in a fixed order.
    for (const id of PARK_BOARDS) {
      for (const r of this.boards.get(id) ?? []) {
        if (r.bounds.center.distanceTo(camera) - r.bounds.radius > reach || !frustum.intersectsSphere(r.bounds)) continue;
        this.visible.push(r);
        for (let i = 0; i < BINS; i++) this.counts[i] += r.ranks[i];
      }
    }
    let fits = 0, total = 0;
    while (fits < BINS && total + this.counts[fits] <= this.cap) total += this.counts[fits++];
    const threshold = Math.min(this.density, fits / BINS);
    if (threshold <= 0) return;
    // With reduced motion people stand, and move on once a minute.
    const t = this.still ? Math.floor(seconds / 60) * 60 : seconds;
    for (const r of this.visible) {
      for (const person of r.people) {
        if (person.rank >= threshold) continue;
        const p = parkPose(r, person, t, this.pose);
        if (this.still) p.stride = 0;
        this.sphere.center.set(p.x, p.y + .85, p.z);
        if (this.sphere.center.distanceTo(camera) > reach || !frustum.intersectsSphere(this.sphere)) continue;
        draw(person, p);
      }
    }
  }
}
