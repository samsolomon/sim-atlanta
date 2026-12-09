import { BufferAttribute, DoubleSide, Group, Matrix4, Mesh, MeshLambertMaterial } from 'three';
import { StaticLandmarkMaterial } from '../materials/landmark-batch';
import { nightWash } from '../materials/night-wash';
import { Builder, type P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
type Planting = { x: number; z: number; y: number; heightM: number; spreadM: number };
import { FIFTH_LAWN, deckAt, FIFTH_LENGTH as LENGTH, FIFTH_PARK, fifthGrades, fifthOutline, fifthPoint as parkPoint, fifthStation, parkEastEnd } from './fifth-street-ends';
import { DECK_LIFT } from './transport-data';

/**
 * The Fifth Street park deck over the Connector (Georgia Tech, 2007): a 68 m wide land bridge
 * carrying a 48 ft roadway, two 24 ft sidewalks and two landscaped decks.
 *
 * Sources: ASPIRE Winter 2008 ("Fifth Street Bridge"), Roads & Bridges "Tying a Tech", a 2007
 * Wikimedia Commons photo (CC BY-SA) and the Smallwood project photos (copyrighted, reference
 * only: no texture is taken from them). Cross-section, north to south: a 75 ft landscaped deck
 * with an open lawn, a curved low wall and planting tiers stepping up to a 9 ft outer wall; a
 * 24 ft sidewalk; the roadway (two lanes, a turn lane, two bike lanes); a 24 ft sidewalk under a
 * tubular-steel trellis; and a deck of about 52 ft with a lawn strip and tiers.
 *
 * The lawns and walks lie flat on the deck's tread and run onto the filled land at both ends; the
 * walls and tiers die down to the tread there (Sam, 2026-12-06: no step and no face at either end).
 *
 * Estimated (no published figure): tier heights between the published 1.5 ft and 9 ft, the
 * curved wall's line, how far the walls die down, trellis, lamp and tree spacing, the lamps'
 * heights and arms (from the photos), and all night lighting: the one dusk photo shows warm lamps
 * and uplit trees, but no full-night photograph of it was found.
 */
const [east, west] = [parkPoint(0, 0), parkPoint(LENGTH, 0)];
const T: P2 = [(west[0] - east[0]) / LENGTH, (west[1] - east[1]) / LENGTH];
/** Where the walls and tiers have died down to the tread, metres in from each end. */
const TAPER_M = 12;

/** Whether this board holds the whole deck. */
export const fifthStreetParkFits = (b: { minX: number; maxX: number; minZ: number; maxZ: number }) =>
  fifthOutline().every(([x, z]) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ);

// Colours: the photographs' light grey ribbed precast and the board's garden greens (ground-map.ts).
const PRECAST = '#cdc8bd', PRECAST_RIB = '#b6b1a6', CAP = '#d9d5cb', BED = '#94ad78', UPLIT = '#adbe90',
  IRON = '#26272a', TRELLIS = '#d1d7d9', VINE = '#7e9a62', BENCH = '#7a6a58', ACORN = '#f1e4c2';
const UNDERSIDE_M = 1.6; // deck top to the girders' underside (estimated)
/** A lamp globe's or uplight's share of the wash: bright enough to read as the source. */
const LAMP = 5.5;
const LAP = 0.03;
/** An outline's bounds as min x, min z, max x, max z. */
const bounds2 = (ring: [number, number][]): [number, number, number, number] =>
  [Math.min(...ring.map(p => p[0])), Math.min(...ring.map(p => p[1])), Math.max(...ring.map(p => p[0])), Math.max(...ring.map(p => p[1]))];

/**
 * The park deck's surfaces, walls, trellis and lamps, plus its trees (drawn by the shared rollout
 * batch at deck height). The decks themselves are transport runs (midtown-connector-decks.ts).
 */
export function fifthStreetPark(bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, sceneZero: number,
  ground: (x: number, z: number) => number | null) {
  if (!fifthStreetParkFits(bounds)) return null;
  const body = new Builder(), lights = new Builder();
  const top = (s: number) => deckAt(s) - sceneZero;
  const P = (s: number, t: number, lift: number) => { const [x, z] = parkPoint(s, t); return [x, top(s) + lift, z]; };
  const step = 3;
  const along = (from: number, to: number) => {
    const out: number[] = [];
    for (let s = from; s < to; s += step) out.push(s);
    out.push(to);
    return out;
  };
  /** Draws into the washed mesh, giving each new vertex its share of the night glow. */
  const wash: number[] = [];
  const glow = (draw: () => void, share: number | ((x: number, y: number, z: number) => number)) => {
    const from = lights.vertices;
    draw();
    for (let i = from; i < lights.vertices; i++)
      wash.push(typeof share === 'number' ? share : share(lights.pos[3 * i], lights.pos[3 * i + 1], lights.pos[3 * i + 2]));
  };
  /** A wall face lit from its foot, `lift` above the deck. Measured at each vertex's own station, so
   * segments of a sloping wall meet in the same light. */
  const fromFoot = (lift: (s: number) => number, height: number, bright: number) => (x: number, y: number, z: number) => {
    const s = fifthStation(x, z);
    return bright * (1 - 0.7 * Math.max(0, Math.min(1, (y - top(s) - lift(s)) / height)));
  };
  /** The deck's own tread (midtown-connector-decks.ts), which walls and furniture stand on. */
  const flat = DECK_LIFT;
  // A horizontal band between offsets t0 < t1 (from each offset's east end to the west end).
  function band(t0: number, t1: number, lift: number, color: string, west = LENGTH) {
    const from = Math.max(parkEastEnd(t0), parkEastEnd(t1));
    const ss = along(from, west);
    for (let i = 1; i < ss.length; i++) body.quad(P(ss[i - 1], t0, lift), P(ss[i], t0, lift), P(ss[i], t1, lift), P(ss[i - 1], t1, lift), color);
  }
  // A vertical face at offset t from lift y0 to y1.
  function face(t: number, y0: number, y1: number, color: string, from = parkEastEnd(t), to = LENGTH) {
    const ss = along(from, to);
    for (let i = 1; i < ss.length; i++) body.quad(P(ss[i - 1], t, y0), P(ss[i], t, y0), P(ss[i], t, y1), P(ss[i - 1], t, y1), color);
  }
  // A ribbed precast face: horizontal ribs every 0.45 m (two greys).
  function ribbed(t: number, y0: number, y1: number, from?: number, to?: number) {
    for (let y = y0, i = 0; y < y1 - 1e-6; y += 0.45, i++) face(t, y, Math.min(y1, y + 0.45), i % 2 ? PRECAST_RIB : PRECAST, from, to);
  }

  // Each landscaped deck: outer offset, and the tiers stepping up toward it (heights above the
  // tread). The north lawn's inner edge is a curved low wall; the outer wall is 2.75 m (9 ft).
  const sides = [
    { sign: 1, outer: FIFTH_PARK.north, tiers: [[0, 0.7], [0.45, 1.5], [0.78, 2.75]] as const, curve: 3.5, lawnTo: 0.62 },
    { sign: -1, outer: -FIFTH_PARK.south, tiers: [[0, 0.8], [0.55, 1.6], [0.85, 2.75]] as const, curve: 0, lawnTo: 0.6 },
  ];
  const plantings: Planting[] = [];
  const raisedBed: Planting[] = [];
  for (const side of sides) {
    const o = side.outer, w = FIFTH_PARK.walkOuter;
    const t = (d: number) => side.sign * d;
    const from = parkEastEnd(t(o));
    /** 0 at either end of this deck, 1 from TAPER_M in. */
    const rise = (s: number) => Math.max(0, Math.min(1, (s - from) / TAPER_M, (LENGTH - s) / TAPER_M));
    // The boundary between lawn and tiers at station s (the curved wall on the north deck).
    const tierStart = (s: number) => w + (o - w) * side.lawnTo + side.curve * Math.sin(Math.PI * s / LENGTH);
    const ss = along(from, LENGTH);
    // Low seat wall between sidewalk and lawn, with two openings.
    const openings = [0.3, 0.68].map(f => f * LENGTH);
    {
      for (let i = 1; i < ss.length; i++) {
        const a = ss[i - 1], b = ss[i];
        if (openings.some(c => Math.abs((a + b) / 2 - c) < 2)) continue;
        const ya = flat + 0.45 * rise(a), yb = flat + 0.45 * rise(b);
        glow(() => lights.quad(P(a, t(w), flat - LAP), P(b, t(w), flat - LAP), P(b, t(w), yb), P(a, t(w), ya), PRECAST), fromFoot(() => flat, 0.45, 1.3));
        glow(() => lights.quad(P(a, t(w), ya), P(b, t(w), yb), P(b, t(w + 0.35), yb), P(a, t(w + 0.35), ya), CAP), 0.8);
        // The washed mesh casts no shadow (that would cost a draw), so a hidden twin under the cap
        // casts the seat wall's from the shell. The risers' shadows come from the beds above them.
        body.quad(P(a, t(w), ya - 0.02), P(b, t(w), yb - 0.02), P(b, t(w + 0.35), yb - 0.02), P(a, t(w + 0.35), ya - 0.02), CAP);
      }
    }
    // Tiers: a planting bed on top and a riser facing the lawn.
    const height = (s: number, h: number) => flat + 0.02 + h * rise(s);
    side.tiers.forEach(([f, h], k) => {
      const lo = (s: number) => tierStart(s) + (o - tierStart(s)) * f;
      const hi = (s: number) => k + 1 < side.tiers.length ? tierStart(s) + (o - tierStart(s)) * side.tiers[k + 1][0] : o;
      const below = k ? side.tiers[k - 1][1] : 0;
      for (let i = 1; i < ss.length; i++) {
        const a = ss[i - 1], b = ss[i];
        body.quad(P(a, t(lo(a)), height(a, h)), P(b, t(lo(b)), height(b, h)), P(b, t(hi(b)), height(b, h)), P(a, t(hi(a)), height(a, h)),
          k + 1 === side.tiers.length ? CAP : BED);
        // Lapped past both beds: the riser is in the washed mesh, and an edge shared between meshes
        // cracks and inks as dots.
        glow(() => lights.quad(P(a, t(lo(a)), height(a, below) - LAP), P(b, t(lo(b)), height(b, below) - LAP), P(b, t(lo(b)), height(b, h) + LAP), P(a, t(lo(a)), height(a, h) + LAP), k % 2 ? PRECAST_RIB : PRECAST),
          fromFoot(s => height(s, below), h - below, 0.6));
      }
    });
    // The outer wall: ribbed precast from the girders to the cap, hiding the freeway.
    ribbed(t(o), -UNDERSIDE_M, flat);
    const top9 = side.tiers.at(-1)![1];
    for (let i = 1; i < ss.length; i++) {
      const a = ss[i - 1], b = ss[i];
      body.quad(P(a, t(o), flat), P(b, t(o), flat), P(b, t(o), height(b, top9)), P(a, t(o), height(a, top9)), PRECAST);
    }
    // A black iron fence on each cap: photographed on the north; estimated on the south, where it
    // guards the edge as the wall dies down.
    for (let k = 0; k <= Math.floor((LENGTH - from - 2) / 2.4); k++) {
      const at = from + 1 + 2.4 * k;
      const [x, y, z] = P(at, t(o - 0.3), height(at, top9));
      body.box(0.05, 1.1, 0.05, x, y + 0.55, z, IRON);
    }
    const rails = along(from + 1, LENGTH - 1);
    for (const lift of [0.65, 1.05]) for (let i = 1; i < rails.length; i++) {
      const a = P(rails[i - 1], t(o - 0.3), height(rails[i - 1], top9) + lift), b = P(rails[i], t(o - 0.3), height(rails[i], top9) + lift);
      body.quad(a, b, [b[0], b[1] + 0.05, b[2]], [a[0], a[1] + 0.05, a[2]], IRON);
    }
    // Underside, from the sidewalk's own slab out to the outer wall.
    band(Math.min(t(w), t(o)), Math.max(t(w), t(o)), -UNDERSIDE_M, '#77746d');
    // Trees on the tiers and the lawn (positions estimated; the lidar shows canopy along both
    // decks): taller on the north deck's outer tier.
    const rows = side.sign > 0
      ? [{ tier: true, frac: 0.62, every: 10, h: 10, r: 4 }, { tier: false, frac: 0.5, every: 14, h: 7.5, r: 6 }]
      : [{ tier: false, frac: 0.55, every: 11, h: 8, r: 5.5 }];
    for (const row of rows) for (let s = from + 6; s < LENGTH - 5; s += row.every) {
      const start = tierStart(s), d = row.tier ? start + (o - start) * row.frac : w + (start - w) * row.frac;
      const [x, z] = parkPoint(s, t(d));
      const bed = row.tier ? side.tiers.reduce<number>((h, [f, th]) => d >= start + (o - start) * f ? th : h, 0) : 0;
      const tree = { x, z, y: top(s) + height(s, bed), heightM: row.h, spreadM: row.r };
      plantings.push(tree);
      if (row.tier) raisedBed.push(tree);
      // The uplight's pool on the lawn or bed, fading to the surface's own colour. Each point takes
      // the deck's height where it lies, 10 cm up: a level disc buried half of itself in the sloping
      // tread, and closer to it the tread's depth offset hides the pool from afar.
      const reach = row.tier ? 1.5 : 2.8;
      // Held to its own bed or lawn strip: past the edge it would hang over the tier below.
      const next = side.tiers.findIndex(([, th]) => th === bed) + 1;
      const edges = (at: number) => {
        const inner = tierStart(at), line = (f: number) => inner + (o - inner) * f;
        if (!row.tier) return [w + 0.35, inner];
        return [line(side.tiers[next - 1][0]), next < side.tiers.length ? line(side.tiers[next][0]) : o];
      };
      const on = (at: number, across: number) => {
        const [near, far] = edges(at);
        return P(at, t(Math.max(near, Math.min(far, across))), (row.tier ? height(at, bed) : flat) + 0.1);
      };
      const hub = on(s, d), rim = Array.from({ length: 10 }, (_, i) => on(s + reach * Math.cos(i * Math.PI / 5), d + reach * Math.sin(i * Math.PI / 5)));
      glow(() => rim.forEach((p, i) => lights.tri(hub, rim[(i + 1) % 10], p, row.tier ? BED : FIFTH_LAWN)),
        (px, _y, pz) => Math.hypot(px - x, pz - z) < 0.1 ? 1 : 0);
    }
  }

  // The trellis along the south sidewalk: one row of square pale-grey posts, wide flat beams
  // reaching over the walk and its benches, and the vines grown over them.
  const trellis = [12, LENGTH - 12] as const, postT = -FIFTH_PARK.walkOuter + 0.5;
  for (let s = trellis[0]; s <= trellis[1]; s += 4.8) {
    const [x, y, z] = P(s, postT, flat);
    body.box(0.3, 3.7, 0.3, x, y + 1.85, z, TRELLIS);
  }
  for (let s = trellis[0]; s <= trellis[1] + 1e-6; s += 1.6) {
    const a = P(s, postT - 0.6, 3.82), b = P(s, -FIFTH_PARK.roadHalf - 1.9, 3.82);
    const along2 = [T[0] * 0.12, T[1] * 0.12];
    body.quad([a[0] - along2[0], a[1], a[2] - along2[1]], [b[0] - along2[0], b[1], b[2] - along2[1]], [b[0] + along2[0], b[1], b[2] + along2[1]], [a[0] + along2[0], a[1], a[2] + along2[1]], TRELLIS);
    body.quad([a[0] - along2[0], a[1] - 0.3, a[2] - along2[1]], [b[0] - along2[0], b[1] - 0.3, b[2] - along2[1]], [b[0] - along2[0], b[1], b[2] - along2[1]], [a[0] - along2[0], a[1], a[2] - along2[1]], TRELLIS);
  }
  for (const t of [postT, -FIFTH_PARK.roadHalf - 2.2]) {
    const ss = along(trellis[0], trellis[1]);
    for (let i = 1; i < ss.length; i++) body.quad(P(ss[i - 1], t, 3.52), P(ss[i], t, 3.52), P(ss[i], t, 3.82), P(ss[i - 1], t, 3.82), TRELLIS);
  }
  {
    // Vines: an uneven leafy mat over the beams.
    const ss = along(trellis[0], trellis[1]);
    for (let i = 1; i < ss.length; i++) {
      // Clumps with open beams between, as photographed.
      if (i % 3 === 0) continue;
      const a = ss[i - 1], b = ss[i], bump = (s: number) => 3.95 + 0.25 * Math.sin(s * 1.7) ** 2;
      body.quad(P(a, postT - 0.4, bump(a)), P(b, postT - 0.4, bump(b)), P(b, -FIFTH_PARK.roadHalf - 2.6, bump(b) - 0.1), P(a, -FIFTH_PARK.roadHalf - 2.6, bump(a) - 0.1), VINE);
    }
  }
  // Benches under the trellis, along the walk.
  for (let s = trellis[0] + 2.4; s < trellis[1]; s += 9.6) {
    const [x, y, z] = P(s, -FIFTH_PARK.walkOuter + 1.6, flat);
    const m = new Matrix4().makeRotationY(Math.atan2(-T[1], T[0])).setPosition(x, y, z);
    body.box(1.8, 0.45, 0.55, 0, 0.225, 0, BENCH, m);
  }

  // Lamps (from the photos): black shepherd's-crook poles at both curbs, about every 15 m, with
  // a clear acorn pendant over the road; shorter post-top lanterns between them.
  const lampRow = (t: number, inward: number) => {
    for (let s = 9, k = 0; s < LENGTH - 6; s += 7.5, k++) {
      const [x, y, z] = P(s, t, flat);
      if (k % 2 === 0) {
        body.box(0.16, 4.6, 0.16, x, y + 2.3, z, IRON);
        const [hx, , hz] = P(s, t + inward * 0.9, 0);
        body.box(0.08, 0.08, 0.9, (x + hx) / 2, y + 4.65, (z + hz) / 2, IRON);
        body.box(0.08, 0.35, 0.08, hx, y + 4.45, hz, IRON);
        glow(() => lights.box(0.34, 0.5, 0.34, hx, y + 4.0, hz, ACORN), LAMP);
      } else {
        body.box(0.12, 3.1, 0.12, x, y + 1.55, z, IRON);
        glow(() => lights.box(0.32, 0.42, 0.32, x, y + 3.3, z, ACORN), LAMP);
      }
    }
  };
  lampRow(FIFTH_PARK.roadHalf + 0.5, -1);
  lampRow(-FIFTH_PARK.roadHalf - 0.5, 1);
  // Ground uplights at each tree (estimated), standing just clear of their pools.
  for (const p of plantings) {
    const r = 0.36;
    const ring = Array.from({ length: 6 }, (_, i) => [p.x + r * Math.cos(i * Math.PI / 3), p.y + 0.14, p.z + r * Math.sin(i * Math.PI / 3)]);
    glow(() => { for (let i = 1; i < 5; i++) lights.tri(ring[0], ring[i + 1], ring[i], UPLIT); }, LAMP);
  }

  const group = new Group();
  group.name = 'Fifth Street park deck';
  const shell = new Mesh(body.geometry(), new StaticLandmarkMaterial());
  shell.castShadow = shell.receiveShadow = true;
  // One mesh for everything that glows: lamps, uplights, their pools and the washed walls.
  const night = { value: 0 }, lit = lights.geometry();
  lit.setAttribute('aWash', new BufferAttribute(new Float32Array(wash), 1));
  const lamps = new Mesh(lit, nightWash(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), night));
  lamps.receiveShadow = true;
  group.add(shell, lamps);
  return {
    group,
    buildings: [] as VBuilding[],
    plantings,
    /** The crowns over the deck, uplit at night (materials/night-wash.ts). */
    crownLight: {
      box: bounds2(fifthOutline()), base: top(LENGTH / 2) + flat,
      raisedBed: {
        box: bounds2(raisedBed.flatMap(({ x, z, spreadM }) => [[x - spreadM, z - spreadM], [x + spreadM, z + spreadM]])),
        // The north bed's trunks carry their crowns higher than the lawn trees, even above the bed.
        base: raisedBed.reduce((sum, tree) => sum + tree.y, 0) / raisedBed.length + 3,
      },
    },
    yields: fifthGrades(sceneZero, ground),
    setNight(n: number) { night.value = n; },
  };
}
