import type { Builder, P2 } from '../../vignette/geom';
import type { Ground } from './mall-kit';

/**
 * City's street level for Phipps Plaza: entrances, shopfronts and the Life Time roof. Entrance
 * positions are OpenStreetMap `entrance=main` nodes; see docs/handoffs/phipps-city.md for the
 * photo behind each front. Everything here is solid massing, so it reads the same on Low and High.
 */
export interface Front {
  name: string;
  /** Door centre on the wall, in the model's frame, and the outward direction. */
  u: number; v: number; out: P2;
}

export const ENTRANCES = {
  south: { name: 'south atrium (cinema)', u: -6, v: 69, out: [0, 1] },
  east: { name: 'Peachtree Road', u: 132, v: -10, out: [1, 0] },
  saks: { name: 'Saks east portico', u: 115, v: 98, out: [1, 0] },
  saksSouth: { name: 'Saks south', u: 89, v: 123, out: [0, 1] },
  saksWest: { name: 'Saks west', u: 43, v: 99, out: [-1, 0] },
  nordstrom: { name: 'Nordstrom north', u: 72, v: -124, out: [0, -1] },
  north: { name: 'north atrium', u: -4, v: -16, out: [0, -1] },
  office: { name: 'office tower', u: -102, v: -40, out: [-.5, .866] },
  club: { name: 'fitness club', u: -146, v: -10, out: [-.88, -.47] },
  hotel: { name: 'hotel', u: -164, v: -42, out: [.87, .49] },
} satisfies Record<string, { name: string; u: number; v: number; out: P2 }>;

const charcoal = '#47484c', black = '#2c2d30', paleStone = '#d9d3c5', white = '#e8e6e0', brick = '#8f4a36';
const metal = '#5b5e63', glass = '#6f8d9c', darkGlass = '#43586a';

/** Drawing in a wall's own terms: `s` along it, rightward seen from outside, `o` metres proud. */
function wall(body: Builder, lights: Builder, ground: Ground, front: { u: number; v: number; out: P2 }) {
  const [nu, nv] = front.out, l = Math.hypot(nu, nv);
  const n = [nu / l, nv / l], t = [-n[1], n[0]];
  const at = (s: number, o: number, y: number) => [front.u + t[0] * s + n[0] * o, y, front.v + t[1] * s + n[1] * o];
  const foot = (s: number, o = 0) => { const p = at(s, o, 0); return ground(p[0], p[2]); };
  const face = (batch: Builder, s0: number, s1: number, lo: number, hi: number, o: number, colour: string) =>
    batch.quad(at(s0, o, lo), at(s0, o, hi), at(s1, o, hi), at(s1, o, lo), colour);
  /** A solid block standing `o0`..`o1` proud of the wall. */
  const slab = (s0: number, s1: number, o0: number, o1: number, lo: number, hi: number, colour: string, under = false) => {
    face(body, s0, s1, lo, hi, o1, colour);
    body.quad(at(s0, o0, lo), at(s0, o0, hi), at(s0, o1, hi), at(s0, o1, lo), colour);
    body.quad(at(s1, o1, lo), at(s1, o1, hi), at(s1, o0, hi), at(s1, o0, lo), colour);
    body.quad(at(s0, o1, hi), at(s0, o0, hi), at(s1, o0, hi), at(s1, o1, hi), colour);
    if (under) body.quad(at(s0, o0, lo), at(s0, o1, lo), at(s1, o1, lo), at(s1, o0, lo), colour);
  };
  /** Glass that lights after dark. */
  const pane = (s0: number, s1: number, lo: number, hi: number, o: number, colour = glass) => face(lights, s0, s1, lo, hi, o, colour);
  /** Doors under a canopy, their sill on the ground at the door. */
  const doors = (s: number, width: number, o: number, canopy: string, reach = 3.2) => {
    const sill = foot(s, o) + .15;
    pane(s - width / 2, s + width / 2, sill, sill + 3.6, o + .08);
    slab(s - width / 2 - 1, s + width / 2 + 1, o, o + reach, sill + 3.9, sill + 4.7, canopy, true);
    return sill;
  };
  return { at, foot, face, slab, pane, doors };
}

/** A block shopfront: a solid frame with one big window, as on the Peachtree Road front. */
function boutique(w: ReturnType<typeof wall>, s: number, width: number, top: number, colour: string) {
  const sill = w.foot(s, 1) + .15;
  w.slab(s - width / 2, s + width / 2, 0, 1, sill - 1.5, top, colour);
  w.pane(s - width / 2 + 1, s + width / 2 - 1, sill, sill + 4.2, 1.08);
}

export function phippsStreet(body: Builder, lights: Builder, ground: Ground) {
  const on = (front: { u: number; v: number; out: P2 }) => wall(body, lights, ground, front);

  // South atrium: the charcoal gabled pavilion over the doors, a black canopy and the cafe terrace.
  {
    const w = on(ENTRANCES.south), sill = w.foot(0, 1.6) + .15;
    w.slab(-8, 8, 0, 1.6, sill - 2, 27.1, charcoal);
    body.tri(w.at(-8, 1.6, 27.1), w.at(0, 1.6, 33), w.at(8, 1.6, 27.1), charcoal);
    lights.tri(w.at(-4.6, 1.7, 27.6), w.at(0, 1.7, 31), w.at(4.6, 1.7, 27.6), glass);
    w.pane(-4.6, 4.6, 20.5, 26.4, 1.7);
    w.pane(-6, 6, sill + 7, sill + 10.5, 1.7, darkGlass);
    w.doors(0, 9, 1.6, black, 4);
    for (const side of [-1, 1]) {
      w.slab(side * 8, side * 13, 0, .8, sill - 2, 24, charcoal);
      w.pane(side > 0 ? 15 : -30, side > 0 ? 30 : -15, sill + 7, sill + 10.5, .2, darkGlass);
    }
    w.slab(-28, -10, 0, 6, sill + 3.6, sill + 4.3, black, true); // terrace roof
    w.pane(-27, -11, sill, sill + 3.2, .2);
    w.slab(10, 17, 0, 2, sill + 3.4, sill + 4, black, true);
    w.pane(10, 17, sill, sill + 3, .2);
  }
  // Peachtree Road: the tall pale entrance slab between the boutique fronts and the loggia.
  {
    const w = on(ENTRANCES.east), sill = w.foot(0, 2) + .15;
    w.slab(-6, 6, 0, 2, sill - 2, 25, paleStone);
    w.pane(-4, 4, sill + 5.5, sill + 13, 2.08, darkGlass);
    w.doors(0, 7, 2, metal, 4.5);
    // Seen from outside, south is to the left.
    boutique(w, -15, 11, 17, black);
    boutique(w, -31, 16, 15.5, metal);
    for (let i = 0; i < 4; i++) w.slab(9 + i * 4.2, 10.2 + i * 4.2, 1.6, 2.6, w.foot(9 + i * 4.2, 2) - .5, sill + 9, paleStone);
    w.slab(8, 23, 0, 2.8, sill + 9, sill + 11, paleStone, true);
    w.pane(9, 22, sill, sill + 8, .2, darkGlass);
    boutique(w, 30, 11, 18, white);
    boutique(w, 43, 12, 17, black);
  }
  // Saks: a white portico of four columns under a shallow pediment.
  {
    const w = on(ENTRANCES.saks), sill = w.doors(0, 7, .1, white, 2);
    for (const s of [-7.5, -3, 1.8, 6.3]) w.slab(s, s + 1.2, 3, 4.2, w.foot(s, 3.6) - .5, sill + 11, white);
    w.slab(-9, 9, 0, 4.6, sill + 11, sill + 13, white, true);
    body.tri(w.at(-9, 4.6, sill + 13), w.at(0, 4.6, sill + 16), w.at(9, 4.6, sill + 13), white);
  }
  for (const front of [ENTRANCES.saksSouth, ENTRANCES.saksWest]) {
    const w = on(front), sill = w.doors(0, 6, .1, white, 2.5);
    w.slab(-5, 5, 0, .5, sill + 4.7, sill + 8, paleStone);
  }
  { // Nordstrom: no photo of this door was found, so it is a plain canopy and glass.
    const w = on(ENTRANCES.nordstrom), sill = w.doors(0, 8, .1, metal, 3);
    w.pane(-4, 4, sill + 5.2, sill + 9, .2, darkGlass);
  }
  { // North atrium: red brick around the doors, under a small gable.
    const w = on(ENTRANCES.north), sill = w.foot(0, 1) + .15;
    w.slab(-9, 9, 0, .7, sill - 2, sill + 7, brick);
    for (const s of [-5.4, -1.6, 2.2]) w.pane(s, s + 3.2, sill, sill + 4.4, .78, darkGlass);
    body.tri(w.at(-5, .7, sill + 7), w.at(0, .7, sill + 10.5), w.at(5, .7, sill + 7), paleStone);
  }
  on(ENTRANCES.office).doors(0, 8, .15, metal, 4);
  { // Fitness club: doors at the west corner, and glass under a canopy along the pier front.
    on(ENTRANCES.club).doors(0, 5, .2, black, 2.5);
    const a: P2 = [-134, 13], b: P2 = [-92, 37], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const w = on({ u: (a[0] + b[0]) / 2, v: (a[1] + b[1]) / 2, out: [-(b[1] - a[1]) / length, (b[0] - a[0]) / length] });
    for (let s = -length / 2 + 1; s < length / 2 - 6; s += 9.5) {
      const sill = w.foot(s + 4, 1) + .15;
      w.pane(s, s + 8, sill, sill + 3.8, .6);
    }
    w.slab(-12, 4, 0, 3, w.foot(-4, 1) + 4.2, w.foot(-4, 1) + 4.9, black, true);
  }
  { // Hotel: a deep porte-cochere on two piers.
    const w = on(ENTRANCES.hotel), sill = w.foot(0, 3) + .15;
    w.pane(-4, 4, sill, sill + 3.6, 1); // the wall bends here: clear of it and its windows
    w.slab(-6, 6, 0, 7, sill + 4.4, sill + 5.6, black, true);
    for (const s of [-5.6, 4.8]) w.slab(s, s + .8, 6, 6.8, w.foot(s, 6.4) - .3, sill + 4.4, black);
  }
}

/** The fitness club's two wide roof pools, pale deck, shade roof and brick pavilion, from the 2022
 * aerial. `at(s, t, y)` is the block's own turned axis. */
export function phippsRoofPools(body: Builder, roof: number) {
  const at = (s: number, t: number, y: number) => [-134 + s * .866 - t * .5, y, -8 + s * .5 + t * .866];
  const flat = (s0: number, s1: number, t0: number, t1: number, y: number, colour: string) =>
    body.quad(at(s0, t0, y), at(s0, t1, y), at(s1, t1, y), at(s1, t0, y), colour);
  const block = (s0: number, s1: number, t0: number, t1: number, lo: number, hi: number, colour: string) => {
    const ring: P2[] = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
    ring.forEach(([a, b], i) => {
      const [c, d] = ring[(i + 1) % 4];
      body.quad(at(a, b, lo), at(a, b, hi), at(c, d, hi), at(c, d, lo), colour);
    });
    flat(s0, s1, t0, t1, hi, colour);
  };
  flat(1, 37, -11, 16.5, roof + .14, '#d8d5cc');
  flat(5, 33, -8.5, .5, roof + .24, '#3f9fbd');
  flat(5, 33, 6, 14, roof + .24, '#4cb0c4');
  block(9, 29, 1.6, 4.8, roof + 2.6, roof + 3.2, '#4a4540'); // the shade roof between them
  for (const s of [9.3, 28.1]) for (const t of [1.9, 3.9]) { // on four posts
    const ring: P2[] = [[s, t], [s + .6, t], [s + .6, t + .6], [s, t + .6]];
    ring.forEach(([a, b], i) => {
      const [c, d] = ring[(i + 1) % 4];
      body.quad(at(a, b, roof), at(a, b, roof + 2.6), at(c, d, roof + 2.6), at(c, d, roof), '#4a4540');
    });
  }
  block(40, 54, -7, 11, roof, roof + 4.5, '#9a6a52');
}
