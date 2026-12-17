import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding } from '../vignette/world';

/**
 * Park Tavern, 500 10th Street NE (OSM way 181972288), at the southeast corner of Piedmont Park:
 * a granite cottage with a tile roof and a bell tower facing the drive, a long red-roofed hall, a
 * white tent over the patio, a screened pavilion facing the park, and the lawn between them.
 * Everything draws into the row's building mesh, so it costs no draw and no program. Plan
 * positions are traced from NAIP imagery and Street View; every height is a photo estimate
 * (docs/landmarks/park-tavern.md). City metres: x east, z south.
 */
export const parkTavernId = 'osm:way:181972288';

// The roofs and stone are darker and warmer than the library's terracotta and granite, which
// render bright orange and blue-grey under City's grade: the photos show brown-red tile and tan stone.
const tile = '#8c4a36';
const stone = '#b3a188';
const stoneDark = '#8d857a';
const stucco = '#cbb9a0';
const cream = '#ddd3bf';
const brick = surfaces.brick().colour;
const metal = '#863c32';
const white = '#ecebe6';
const membrane = '#f1efe8';
const trim = '#e9e4d8';
const glass = '#46525c';
const timber = '#8a6748';
const iron = '#2f302e';
const lamp = '#ffd28a';
/** Light wood by day. In the wash batch its brightness sets the night glow of the eave lights. */
const eaveLight = '#b89a6a';

type V = [number, number, number];
type Ring = P2[];

const rect = (x0: number, z0: number, x1: number, z1: number): Ring => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** Plan outlines of the masses. Each becomes one part, so each gets its own far box. */
export const parkTavernPlan = {
  cottage: rect(2061, -3134.5, 2070.4, -3119.5),
  tower: rect(2066.7, -3137.9, 2070.1, -3134.5),
  hall: [[2051.4, -3159.3], [2057.5, -3164.8], [2078.7, -3141.5], [2072.6, -3136]] as Ring,
  wing: [[2065, -3159], [2070, -3162], [2086.4, -3141.4], [2081.4, -3138.6]] as Ring,
  tent: [[2039, -3157], [2045, -3160.5], [2051.4, -3158], [2070, -3138.5], [2060, -3129.5], [2053.6, -3137], [2041.4, -3152]] as Ring,
  pavilion: rect(2026, -3166, 2042, -3145.5),
  covers: rect(2055.5, -3119.5, 2069.5, -3114),
};
/** The fenced lawn between the pavilion and the tent (artificial turf in the aerials). */
export const parkTavernLawn: Ring = [[2035.5, -3141], [2043, -3146], [2053, -3135], [2055, -3128], [2055, -3119], [2036, -3119]];
/** Warm spill on open ground beside the lit openings, painted into a small night light map
 * on the board (World.spillSteps): no draw, triangle or program. Illustrative. */
export const parkTavernPools: { at: P2; r: number }[] = [
  // The lawn, along the pavilion's south side and the tent's open side.
  { at: [2038, -3141.5], r: 7 }, { at: [2045, -3143], r: 8 }, { at: [2050.5, -3137], r: 8 }, { at: [2055, -3130], r: 7 },
  // The drive by the door.
  { at: [2074, -3127], r: 8 },
];
/** OSM fence way 231289747, from the hall round the park side to 10th Street; the north run is pulled up to 2 m in, off the path. */
export const parkTavernFence: P2[] = [[2054, -3165], [2050, -3170.5], [2045, -3172], [2037, -3172.5], [2030, -3172.5], [2029, -3171], [2026, -3164], [2027, -3115], [2050, -3110.2]];

/** The mapped outline becomes the masses the finish draws. The footprint, id and name stay. */
export function parkTavernBuildings(buildings: VBuilding[]): VBuilding[] {
  // h −1 puts the generic flat roof a metre under the footing; drawRing draws the real one.
  return buildings.map(b => b.id !== parkTavernId ? b : {
    ...b, parts: Object.entries(parkTavernPlan).map(([id, ring]) => ({ id: `park-tavern/${id}`, rings: [ring], h: -1, tier: 'inferred' })),
  });
}

/** `ground` is the drawn terrain in scene metres. Low keeps the massing and roofs, High adds the small things. */
export function parkTavernFinish(high: boolean, ground: (x: number, z: number) => number | null): BuildingFinish {
  const names = new Map<string, keyof typeof parkTavernPlan>(
    Object.entries(parkTavernPlan).map(([name, ring]) => [String(ring[0]) + String(ring[2]), name as keyof typeof parkTavernPlan]),
  );
  return {
    wall: cream, roof: tile, parapet: 0, replacesRoof: true, dressParts: true,
    dressRoof() { },
    drawRing(body, ring, hole, foot, _roof, lamps, wash = body) {
      const name = names.get(String(ring[0]) + String(ring[2]));
      if (hole || !name) return;
      draw[name](kit(body, lamps, wash, (x, z) => ground(x, z) ?? foot), high);
    },
  };
}

function kit(body: Builder, lamps: Builder, wash: Builder, ground: (x: number, z: number) => number) {
  const p = ([x, z]: P2, y: number): V => [x, y, z];
  const face = (a: P2, b: P2, y0: number, y1: number, color: string, batch = body) =>
    batch.quad(p(a, y0), p(b, y0), p(b, y1), p(a, y1), color);
  const low = (ring: Ring) => Math.min(...ring.map(([x, z]) => ground(x, z))) - .5;
  const walls = (ring: Ring, y0: number, y1: number, color: string, batch = body) =>
    ring.forEach((a, i) => face(a, ring[(i + 1) % ring.length], y0, y1, color, batch));
  const flat = (ring: Ring, y: number, color: string) => {
    for (let i = 1; i + 1 < ring.length; i++) body.tri(p(ring[0], y), p(ring[i], y), p(ring[i + 1], y), color);
  };
  /** A pane or board on the wall a→b, from t0 to t1 along it, standing `out` metres proud. */
  const panel = (a: P2, b: P2, t0: number, t1: number, y0: number, y1: number, out: number, color: string, batch = body) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    // Clockwise plan rings (x east, z south) have their outside to the left of a→b.
    const at = (t: number): P2 => [a[0] + dx * t + dz / len * out, a[1] + dz * t - dx / len * out];
    face(at(t0), at(t1), y0, y1, color, batch);
  };
  const block = (x: number, z: number, w: number, d: number, y0: number, y1: number, color: string, batch = body) => {
    const ring = rect(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
    walls(ring, y0, y1, color, batch);
    batch.quad(p(ring[0], y1), p(ring[1], y1), p(ring[2], y1), p(ring[3], y1), color);
  };
  /**
   * A pitched roof over the quad a, b, c, d, where a→b is a long side. The ridge runs from the
   * middle of d–a to the middle of b–c, pulled in by hip0 and hip1 metres; 0 leaves a gable.
   */
  const roof = ([a, b, c, d]: Ring, eave: number, ridge: number, hip0: number, hip1: number, color: string, gable = cream) => {
    const mid = (u: P2, v: P2): P2 => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2];
    const m0 = mid(d, a), m1 = mid(b, c), len = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]);
    const along = (m: P2, k: number): P2 => [m[0] + (m1[0] - m0[0]) / len * k, m[1] + (m1[1] - m0[1]) / len * k];
    const r0 = along(m0, hip0), r1 = along(m1, -hip1);
    body.quad(p(a, eave), p(b, eave), p(r1, ridge), p(r0, ridge), color);
    body.quad(p(c, eave), p(d, eave), p(r0, ridge), p(r1, ridge), color);
    body.tri(p(d, eave), p(a, eave), p(r0, ridge), hip0 ? color : gable);
    body.tri(p(b, eave), p(c, eave), p(r1, ridge), hip1 ? color : gable);
  };
  return { body, lamps, wash, ground, p, face, low, walls, flat, panel, block, roof };
}

type Kit = ReturnType<typeof kit>;

/** The cottage's floor is the drive it faces; the hall and tower share it. */
const driveFloor = (k: Kit) => k.ground(2073, -3128);

const draw: Record<keyof typeof parkTavernPlan, (k: Kit, high: boolean) => void> = {
  cottage(k, high) {
    const f = driveFloor(k), y0 = k.low(parkTavernPlan.cottage);
    const north = rect(2061, -3134.5, 2069.8, -3130), middle = rect(2062.5, -3130, 2070.4, -3123.6), south = rect(2061, -3123.6, 2069.8, -3119.5);
    for (const wing of [north, south]) {
      k.walls(wing, y0, f + 2.8, stone);
      // Ridge north to south: the long sides are east and west.
      const [a, b, c, d] = wing;
      k.roof([b, c, d, a], f + 2.8, f + 5.8, wing === north ? 0 : 2.2, wing === south ? 0 : 2.2, tile, stone);
      k.panel(b, c, .25, .75, f + .9, f + 2.3, .08, trim);
      k.panel(b, c, .29, .71, f + 1, f + 2.2, .12, glass, k.lamps);
      k.panel(b, c, -.02, 1.02, f + 2.65, f + 2.9, .25, trim);
    }
    // The central bay: a pyramid of tile with a small white lantern on its tip.
    k.walls(middle, y0, f + 3.6, stone);
    k.roof(middle, f + 3.6, f + 8.2, 3.95, 3.95, tile);
    k.block(2066.45, -3126.8, .9, .9, f + 7.7, f + 9, trim);
    k.roof(rect(2065.9, -3127.35, 2067, -3126.25), f + 9, f + 9.7, .55, .55, stoneDark);
    // Entrance: a low stone gable over an arched door, with a lantern each side.
    const [, b, c] = middle;
    const x = b[0] + .5, porch = rect(x - 1, -3128.9, x, -3124.7);
    k.walls(porch, y0, f + 3.3, stone);
    k.body.tri([x, f + 3.3, -3128.9], [x, f + 3.3, -3124.7], [x, f + 4.7, -3126.8], stone);
    for (const z of [-3129.1, -3124.5]) {
      k.body.quad([x + .1, f + 3.2, z], [x + .1, f + 3.45, z], [x + .1, f + 4.95, -3126.8], [x + .1, f + 4.7, -3126.8], trim);
    }
    const [, pb, pc] = porch;
    k.panel(pb, pc, .24, .76, f, f + 2.3, .06, iron);
    k.panel(pb, pc, .29, .71, f + .1, f + 2.2, .1, glass, k.lamps);
    k.body.tri([x + .07, f + 2.3, -3127.9], [x + .07, f + 2.3, -3125.7], [x + .07, f + 3.05, -3126.8], iron);
    for (const t of [.12, .88]) k.panel(pb, pc, t - .035, t + .035, f + 2, f + 2.45, .16, lamp, k.wash);
    for (const t of [.02, .86]) k.panel(b, c, t, t + .12, f + 1, f + 2.4, .12, glass, k.lamps);
    k.panel(b, c, 0, .18, f + 3.4, f + 3.65, .25, trim);
    k.panel(b, c, .82, 1, f + 3.4, f + 3.65, .25, trim);
    // Chimney on the south wing.
    k.block(2064.6, -3121.8, .9, .9, f + 3, f + 8.4, brick);
    // South gable's dormer window, seen from 10th Street.
    const [, , sc, sd] = south;
    k.panel(sc, sd, .3, .7, f + 3, f + 4.2, .1, trim);
    k.panel(sc, sd, .34, .66, f + 3.1, f + 4.1, .14, glass, k.lamps);
    if (high) grounds(k);
    else stoneSign(k);
  },
  tower(k) {
    const f = driveFloor(k), [a, b, c, d] = parkTavernPlan.tower, y0 = k.low(parkTavernPlan.tower);
    k.walls(parkTavernPlan.tower, y0, f + 7, stone);
    k.walls(parkTavernPlan.tower, f + 7, f + 9.8, stucco);
    // The entrance lamp washes the foot of the tower at night.
    k.panel(b, c, .2, .8, f + .1, f + 2.4, .05, stoneDark, k.wash);
    const cx = (a[0] + c[0]) / 2, cz = (a[1] + c[1]) / 2;
    // Round windows on the drive and 10th Street faces.
    for (const [n, t] of [[[1, 0], [0, 1]], [[0, 1], [-1, 0]]] as [P2, P2][]) {
      const at = (r: number, angle: number, out: number): V => [
        cx + n[0] * (1.7 + out) + t[0] * r * Math.cos(angle), f + 8.4 + r * Math.sin(angle), cz + n[1] * (1.7 + out) + t[1] * r * Math.cos(angle),
      ];
      for (let i = 0; i < 8; i++) {
        const u = i * Math.PI / 4, v = (i + 1) * Math.PI / 4;
        k.lamps.tri(at(0, 0, .09), at(.55, u, .09), at(.55, v, .09), glass);
        k.body.quad(at(.55, u, .1), at(.75, u, .1), at(.75, v, .1), at(.55, v, .1), trim);
      }
    }
    // A flared metal skirt, the open belfry on four posts, and the pyramid cap.
    const square = (half: number) => rect(cx - half, cz - half, cx + half, cz + half);
    const flare = square(2.15), neck = square(1.45);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      k.body.quad(k.p(flare[i], f + 9.7), k.p(flare[j], f + 9.7), k.p(neck[j], f + 11.5), k.p(neck[i], f + 11.5), metal);
    }
    k.flat(neck, f + 11.5, timber);
    for (const [x, z] of square(1.25)) k.block(x, z, .24, .24, f + 11.5, f + 13.7, timber);
    k.walls(square(1.37), f + 11.5, f + 12.1, timber);
    // The lamps inside the belfry: what reads of the tower after dark.
    k.block(cx, cz, 1.6, 1.6, f + 12.1, f + 13.4, lamp, k.wash);
    k.walls(square(1.82), f + 13.45, f + 13.65, lamp, k.wash);
    k.roof(square(1.8), f + 13.6, f + 15.9, 1.8, 1.8, metal);
    k.block(cx, cz, .16, .16, f + 15.7, f + 16.5, iron);
  },
  hall(k) {
    const f = driveFloor(k), ring = parkTavernPlan.hall, [a, b, c, d] = ring;
    k.walls(ring, k.low(ring), f + 5.2, cream);
    // b→c is the north-east side, d→a the south-west. Hip at the north-west end, gable at the south-east.
    k.roof([b, c, d, a], f + 5.2, f + 8.4, 4, 0, metal);
    // The clerestory band under the eaves, lit warm at night.
    for (const [from, to] of [[b, c], [d, a]]) for (let i = 0; i < 9; i++) {
      k.panel(from, to, (i + .1) / 9, (i + .9) / 9, f + 3.7, f + 4.9, .07, glass, k.lamps);
    }
    k.panel(c, d, .2, .8, f + 3.4, f + 4.8, .07, glass, k.lamps);
    // Lit rooms behind both gable walls after dark. Wall colour, so the day model does not change.
    for (const [from, to] of [[c, d], [a, b]]) for (const t of [.14, .42, .7]) k.panel(from, to, t, t + .16, f + 1, f + 2.6, .07, cream, k.lamps);
    k.panel(a, b, .2, .8, f + 3.4, f + 4.8, .07, cream, k.lamps);
  },
  wing(k, high) {
    const f = driveFloor(k), ring = parkTavernPlan.wing, [a, b, c, d] = ring;
    k.walls(ring, k.low(ring), f + 3.4, white);
    k.flat(ring, f + 3.4, white);
    for (let i = 0; i < 5; i++) k.panel(b, c, (i + .2) / 5, (i + .8) / 5, f + 1.1, f + 2.4, .06, glass, k.lamps);
    // Rooftop units.
    const along = (t: number): P2 => [(a[0] + b[0]) / 2 + ((c[0] + d[0]) / 2 - (a[0] + b[0]) / 2) * t, (a[1] + b[1]) / 2 + ((c[1] + d[1]) / 2 - (a[1] + b[1]) / 2) * t];
    for (const t of high ? [.15, .3, .5, .68, .84] : [.3, .68]) k.block(...along(t), 1.5, 1.5, f + 3.4, f + 4.3, '#a7aba9');
  },
  tent(k, high) {
    // A level patio just under the drive: the ground rises 0.8 m inside its rail on the uphill side
    // and falls 1.6 m below it on the lawn side.
    const f = driveFloor(k) - .3, ring = parkTavernPlan.tent;
    // A peaked white membrane: every eave corner rises to one of two ridge points.
    const ridge: [P2, P2] = [[2046, -3154], [2061, -3136.5]];
    const to: (0 | 1)[] = [0, 0, 0, 1, 1, 1, 0];
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length, b = ring[j];
      k.body.tri(k.p(a, f + 3), k.p(b, f + 3), k.p(ridge[to[i]], f + 5), membrane);
      if (to[i] !== to[j]) k.body.tri(k.p(ridge[to[i]], f + 5), k.p(b, f + 3), k.p(ridge[to[j]], f + 5), membrane);
      k.face(a, b, f + 2.6, f + 3, membrane);
      // Open sides: a low board rail, and posts.
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), posts = Math.max(1, Math.round(len / 3.5));
      // In short lengths, each following the ground: the patio falls 2 m along the longest side.
      for (let n = 0, lengths = Math.ceil(len / 2); n < lengths; n++) {
        const at = (t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const u = at(n / lengths), v = at((n + 1) / lengths);
        k.body.quad(k.p(u, k.ground(...u) - .4), k.p(v, k.ground(...v) - .4), k.p(v, f + .9), k.p(u, f + .9), timber);
      }
      for (let n = 0; n < (high ? posts : 1); n++) {
        const t = n / posts;
        k.block(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, .18, .18, f, f + 3, white);
      }
    });
  },
  pavilion(k) {
    const ring = parkTavernPlan.pavilion, f = k.ground(2035, -3152);
    k.walls(ring, k.low(ring), f + .2, stoneDark);
    k.flat(ring, f + .2, timber);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), bays = Math.round(len / 3.2);
      k.panel(a, b, 0, 1, f + .2, f + 1.1, 0, timber);
      k.panel(a, b, 0, 1, f + 1.1, f + 2.7, -.15, '#4d4a41', k.lamps);
      k.panel(a, b, 0, 1, f + 2.7, f + 3.05, 0, timber);
      for (let n = 0; n <= bays; n++) k.panel(a, b, n / bays - .12 / len, n / bays + .12 / len, f + .2, f + 3, .06, timber);
    });
    const eaves = rect(2025.4, -3166.6, 2042.6, -3144.9);
    const [a, b, c, d] = eaves;
    // Ridge north to south.
    k.roof([b, c, d, a], f + 3, f + 5.8, 6, 6, metal);
    // The light strings along the eaves: a flush band, because a thin free string inks black.
    k.walls(eaves, f + 2.72, f + 3, eaveLight, k.wash);
  },
  covers(k) {
    // Two flat white covers between the cottage and 10th Street, and the painted board fence.
    for (const [x0, x1] of [[2055.5, 2062], [2063, 2069.5]]) {
      const ring = rect(x0, -3119.5, x1, -3114), f = k.ground((x0 + x1) / 2, -3114);
      k.flat(ring, f + 3, white);
      k.walls(ring, f + 2.75, f + 3, white);
      k.walls(rect(x0 + .5, -3119, x1 - .5, -3115), k.low(ring), f + 2.75, iron);
    }
    const paint = ['#3f6f78', '#a8894f', '#8d4f45', '#56704d'];
    for (let i = 0; i < 8; i++) {
      const a: P2 = [2050 + i * 1.6, -3110.2], b: P2 = [2051.6 + i * 1.6, -3110.2];
      const y = Math.min(k.ground(...a), k.ground(...b));
      k.face(a, b, y - .2, y + 2.1, iron);
      // Abstract colour only: the real murals carry other people's marks.
      if (i % 2) k.face([a[0] + .35, -3110.14], [b[0] - .35, -3110.14], y + .45, y + 1.65, paint[(i >> 1) % 4]);
    }
  },
};

/** The stone sign frame at the 10th and Monroe corner. No lettering: none reads at City's orbit. */
function stoneSign(k: Kit) {
  const y = k.ground(2091, -3111);
  for (const x of [2088.9, 2093.1]) k.block(x, -3111, .6, .7, y - .3, y + 1.9, stone);
  k.block(2091, -3111, 3.6, .35, y - .3, y + .6, stone);
  k.block(2091, -3111, 3.6, .2, y + .6, y + 1.6, '#d8d0bc');
  k.block(2091, -3111, 4.8, .5, y + 1.9, y + 2.15, timber);
}

/** High only: the sign, the park fence, lawn tables and the coffee trailer on the drive island. */
function grounds(k: Kit) {
  stoneSign(k);
  parkTavernFence.slice(1).forEach((b, i) => {
    const a = parkTavernFence[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(len / 3);
    for (let s = 0; s < n; s++) {
      const at = (t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const u = at(s / n), v = at((s + 1) / n), yu = k.ground(...u), yv = k.ground(...v);
      for (const lift of [.6, 1.05]) k.body.quad([u[0], yu + lift, u[1]], [v[0], yv + lift, v[1]], [v[0], yv + lift + .1, v[1]], [u[0], yu + lift + .1, u[1]], iron);
      k.block(u[0], u[1], .12, .12, yu - .2, yu + 1.2, iron);
    }
  });
  for (const [x, z] of [[2039, -3134], [2039, -3128.5], [2044.5, -3132], [2044.5, -3125]] as P2[]) {
    const y = k.ground(x, z);
    k.block(x, z, 1, 2.2, y + .65, y + .78, timber);
    k.block(x, z, .15, 1.6, y - .1, y + .65, iron);
    for (const dx of [-.85, .85]) {
      k.block(x + dx, z, .3, 2.2, y + .35, y + .45, timber);
      for (const dz of [-.8, .8]) k.block(x + dx, z + dz, .15, .15, k.ground(x + dx, z + dz) - .1, y + .35, iron);
    }
  }
  // Stroll Coffee's silver trailer (OSM node 14130225821, moved 6 m clear of a canopy tree), no lettering.
  const y = k.ground(2092.8, -3121.8), silver = '#c4c9ca';
  k.block(2092.8, -3121.8, 5.4, 2.2, y + .5, y + 2.3, silver);
  k.roof(rect(2090.1, -3122.9, 2095.5, -3120.7), y + 2.3, y + 2.75, .7, .7, silver);
  k.panel([2090.1, -3122.9], [2095.5, -3122.9], .25, .75, y + 1.35, y + 2, .04, glass);
  for (const x of [2092, 2093.6]) k.block(x, -3121.8, .7, 2.35, y - .1, y + .55, iron);
}

/** Ground paint: the artificial lawn and the stone patio under the tent. Both tiers. */
export function paintParkTavern(ctx: CanvasRenderingContext2D, { bounds }: { bounds: { minX: number; minZ: number } }) {
  if (bounds.minX !== 1800 || bounds.minZ !== -3300) return;
  ctx.save();
  for (const [ring, colour] of [[parkTavernPlan.tent, '#b6ab98'], [parkTavernLawn, '#7fa055']] as const) {
    ctx.beginPath();
    ctx.moveTo(...ring[0]);
    for (const point of ring.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  }
  ctx.restore();
}
