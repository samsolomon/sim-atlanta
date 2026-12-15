import type { Builder, P2 } from '../vignette/geom';

/**
 * The Highland Avenue underpass over the Eastside Trail (East S8): paint on the piers the City already
 * stands there, and the stone abutment east of the trail (docs/landmarks/old-fourth-ward.md). Sources are
 * linked there, none copied. The colours are generic bands, not copies of the murals, and the block sizes,
 * the wall's line and its heights are estimates.
 */

/** The columns terrain/piers.ts places under the road and footway decks: [x, z, foot, top, yaw]. A test
 * holds these to that placement. Foot is 0.3 m under the ground. */
export const HIGHLAND_PIERS: [number, number, number, number, number][] = [
  [2753.03, -828.85, -22.9, -18.7, 1.569],
  [2784.03, -828.81, -26.24, -19.1, 1.569],
  [2742.06, -819.67, -24.2, -20.06, 1.58],
  [2757.06, -819.81, -25.4, -21.35, 1.58],
  [2782.06, -820.04, -26.3, -23.28, 1.58],
  [2765.68, -836.91, -24.13, -18.87, 1.58],
  [2792.68, -837.16, -22.95, -19.31, 1.58],
];
/** A column's half width and half length in plan (terrain/piers.ts COLUMN_M). */
const HALF_ACROSS = .6, HALF_ALONG = .8, PROUD = .03;
const BANDS = ['#3f8f8a', '#e0a33a', '#d98ca0', '#7fb3c9', '#c9d47a', '#e6dfc8'];

/** The wall stands this far east of the trail's centreline, measured along the deck (about 14 m
 * square to the trail), under the road deck only. */
export const ABUTMENT = { east: 20, z: [-834.35, -823.35] as const };
/** The trail's centreline as it passes under Highland Avenue (OSM). */
const TRAIL: [P2, P2] = [[2817.71, -869.51], [2751.9, -806.73]];
/** The road deck's underside, from its two drawn ends. */
const underside = (x: number) => -17.45 - 1.08 * (x - 2728) / 83.5 - .97;
export const abutmentX = (z: number) => TRAIL[0][0] + (TRAIL[1][0] - TRAIL[0][0]) * (z - TRAIL[0][1]) / (TRAIL[1][1] - TRAIL[0][1]) + ABUTMENT.east;

/** Weathered tan sandstone ashlar from the daylight photos in docs/landmarks/old-fourth-ward.md, light
 * enough to read in the deck's shadow. The joints are a darker tan, not black: the ink pass inks a
 * depth step (a jump of more than about 0.15% of the distance), so the stones stand only SET_BACK
 * proud of the joint plane, which at the closest orbit is below that. Each stone's lower part is a
 * shade darker, as the faces weather in the photos. */
export const STONE = ['#e9d8b0', '#decba2', '#efe0b9', '#d5c298', '#e4d2a8', '#ebdab3'], MORTAR = '#a89470';
const SHADE = .9;
/** Courses 0.5 to 1.0 m high and blocks 1.0 to 2.8 m long, varied by a fixed hash so the wall is
 * irregular but identical on every load. */
const COURSE = .75, BLOCK = 1.9, JOINT = .03, SET_BACK = .012;
const hash = (a: number, b: number) => { const t = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return t - Math.floor(t); };
const courseHeight = (c: number) => .5 + .5 * hash(c, 3.1);
const blockLength = (c: number, n: number) => 1 + 1.8 * hash(c + 7.3, n);

export function drawHighlandUnderpass(ground: (x: number, z: number) => number | null, mesh: Builder) {
  HIGHLAND_PIERS.forEach(([x, z, foot, top, yaw], k) => {
    // Across the deck's axis and along it, as supportMatrices turns a column.
    const ax = Math.cos(yaw), az = -Math.sin(yaw), lx = Math.sin(yaw), lz = Math.cos(yaw);
    const at = (a: number, l: number): P2 => [x + ax * a + lx * l, z + az * a + lz * l];
    const w = HALF_ACROSS + PROUD, d = HALF_ALONG + PROUD;
    const ring = [at(-w, -d), at(w, -d), at(w, d), at(-w, d)];
    const low = foot + .35, rise = top - .05 - low;
    [0, .38, .46, .72, 1].slice(1).forEach((f, i) => {
      const y0 = low + rise * [0, .38, .46, .72][i], y1 = low + rise * f;
      // The second band is a thin pale stripe.
      const colour = i === 1 ? '#e6dfc8' : BANDS[(k * 2 + i) % BANDS.length];
      ring.forEach(([px, pz], j) => {
        const [qx, qz] = ring[(j + 1) % 4];
        mesh.quad([px, y0, pz], [qx, y0, qz], [qx, y1, qz], [px, y1, pz], colour);
      });
    });
  });

  const [z0, z1] = ABUTMENT.z;
  const length = Math.hypot(abutmentX(z1) - abutmentX(z0), z1 - z0);
  // Distance along the wall from its north end, and `out` metres toward the trail.
  const nx = -(z1 - z0) / length, nz = (abutmentX(z1) - abutmentX(z0)) / length;
  const at = (s: number, out = 0): P2 => {
    const z = z0 + (z1 - z0) * s / length;
    return [abutmentX(z) + nx * out, z + nz * out];
  };
  const panel = (s0: number, s1: number, y0: number, y1: number, out: number, colour: string) => {
    const a = at(s0, out), b = at(s1, out);
    const floor = (p: P2) => Math.max(y0, (ground(...p) ?? y0) - .3);
    const fa = Math.min(floor(a), y1), fb = Math.min(floor(b), y1);
    if (fa >= y1 && fb >= y1) return;
    mesh.quad([a[0], fa, a[1]], [b[0], fb, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], colour);
  };
  const top = (s: number) => underside(at(s)[0]);
  // Enough courses to pass the lowest ground under the wall; panel() lifts each to the ground.
  let drop = 0;
  for (let course = 0; drop < 16 * .6; course++) {
    const y1 = (s: number) => top(s) - drop, h = courseHeight(course);
    // Each course starts at a different place along the wall, so the joints never line up.
    let s = -hash(course, 1.7) * BLOCK;
    for (let n = 0; s < length; n++) {
      const end = s + blockLength(course, n);
      const s0 = Math.max(0, s), s1 = Math.min(length, end);
      if (s1 > s0) {
        const top1 = Math.min(y1(s0), y1(s1)), bottom = top1 - h;
        panel(s0, s1, bottom, top1, 0, MORTAR);
        // A sliver where the wall ends is left as joint, so the stone quad is never drawn reversed.
        if (s1 - s0 > JOINT + .1) {
          const colour = STONE[Math.floor(hash(course * 5 + 1, n) * STONE.length)];
          const split = bottom + h * (.35 + .25 * hash(n, course)), a0 = s0 + JOINT / 2, a1 = s1 - JOINT / 2;
          panel(a0, a1, split, top1 - JOINT / 2, SET_BACK, colour);
          panel(a0, a1, bottom + JOINT / 2, split, SET_BACK, shade(colour));
        }
      }
      s = end;
    }
    drop += h;
  }
}

const shade = (hex: string) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * SHADE).toString(16).padStart(2, '0')).join('');
