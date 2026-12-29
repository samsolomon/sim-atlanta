import type { P2, Builder } from '../../vignette/geom';
import { rect, type Ground, lowestGround } from '../../models/landmarks/mall-kit';

/*
 * The restaurant block west of Lenox Square's north entrance, in the mall's frame. The plan is its
 * OSM footprint; the patio is from the aerial. Every height here is estimated from Street View
 * (Sep 2024, Feb 2021, Oct 2018; links in docs/handoffs/lenox-square-city.md). No tenant sign.
 */

/** Floor, metres above the mall datum: 3DEP ground here is 295.1 to 295.7 m NAVD88. */
export const WEST_FLOOR = 6;
const [W, E, N, MID, S] = [-42, -25.6, -196.8, -183, -160.7];
export const WEST_BLOCKS: { plan: P2[]; top: number }[] = [
  { plan: rect(W, N, E, MID), top: WEST_FLOOR + 8.8 },
  { plan: rect(W, MID, E, S), top: WEST_FLOOR + 7 },
];
const PATIO_N = N - 10;
const timber = '#7a6a58', timberDark = '#6a5c4e', roof = '#c9c5b8', steel = '#34373a';
const ochre = '#c29a3c', planter = '#a9a7a0', pot = '#dcdbd4', glass = '#3f5864', room = '#8a7a62', lamp = '#d9d2bd';

export function westBlock(body: Builder, lights: Builder, footing: Ground, low: boolean) {
  const f = WEST_FLOOR;
  /** A wall-facing quad from a to b (seen from outside, b to the right of a). */
  const face = (to: Builder, a: P2, b: P2, y0: number, y1: number, colour: string) =>
    to.quad([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], colour);

  WEST_BLOCKS.forEach(({ plan, top }, k) => {
    const base = lowestGround(footing, plan);
    for (let i = 0; i < plan.length; i++) face(body, plan[i], plan[(i + 1) % plan.length], base, top, k ? timberDark : timber);
    const [a, b, c, d] = plan;
    body.quad([a[0], top, a[1]], [d[0], top, d[1]], [c[0], top, c[1]], [b[0], top, b[1]], roof);
  });

  // Peachtree side (west): the tall glazed front under a flat canopy, then two window bands.
  const west = (v0: number, v1: number, y0: number, y1: number, to: Builder, colour: string, out = .08) =>
    face(to, [W - out, v1], [W - out, v0], y0, y1, colour);
  const bay = (v0: number, v1: number, y0: number, y1: number, step: number) => {
    west(v0, v1, y0, y1, lights, glass);
    for (let v = v0 + step; v < v1 - .5; v += step) west(v - .07, v + .07, y0, y1, body, steel, .12);
  };
  bay(N + .8, MID - .8, f + .15, f + 4.4, low ? 3.1 : 1.5);
  west(N + .8, MID - .8, f + 2.25, f + 2.38, body, steel, .13);
  body.box(1.6, .28, MID - N - .6, W - .75, f + 4.65, (N + MID) / 2, steel);
  bay(MID + 1, S - 7, f + .5, f + 2.9, low ? 4.6 : 2.3);
  bay(MID + 1, S - 7, f + 3.5, f + 5.4, low ? 4.6 : 2.3);

  // The patio beyond the north end: an open roof on steel posts, ochre at its edge, and the
  // lit room behind it.
  face(lights, [W + 1, N - .08], [E - 1, N - .08], f + .15, f + 3.4, room);
  body.box(E - W + 1, .7, N - PATIO_N + .3, (W + E) / 2, f + 3.95, (N + PATIO_N) / 2 - .15, ochre);
  body.box(E - W, .08, N - PATIO_N - .7, (W + E) / 2, f + 4.33, (N + PATIO_N) / 2 + .2, roof);
  const post = (u: number, v: number) => {
    const y = footing(u, v);
    body.box(.22, f + 3.6 - y, .22, u, (f + 3.6 + y) / 2, v, steel);
  };
  for (const u of low ? [W, (W + E) / 2, E] : [W, W + 4.1, (W + E) / 2, E - 4.1, E]) post(u, PATIO_N);
  post(W, (N + PATIO_N) / 2);
  post(E, (N + PATIO_N) / 2);
  const wall = (width: number, depth: number, u: number, v: number) => {
    const y = footing(u, v);
    body.box(width, f + 1.05 - y, depth, u, (f + 1.05 + y) / 2, v, planter);
  };
  wall(E - W, .35, (W + E) / 2, PATIO_N);
  wall(.35, N - PATIO_N, W, (N + PATIO_N) / 2);
  if (!low) for (let u = W + 2; u < E - 1; u += 4.1) body.box(.7, 1.4, .7, u, f + .7, PATIO_N - .7, pot);
  // Lamps that light after dark, placed to show under the roof from City's cameras, which look
  // down: pendants at its front edge and table lamps behind. No night photo: illustrative.
  for (const u of low ? [W + 2, (W + E) / 2, E - 2] : [W + 1.5, W + 4.9, (W + E) / 2, E - 4.9, E - 1.5])
    lights.box(.6, .4, .6, u, f + 3.4, PATIO_N + .2, lamp);
  for (const u of low ? [W + 4.1, E - 4.1] : [W + 2.5, W + 6, E - 6, E - 2.5]) {
    const y = footing(u, PATIO_N + 3);
    body.box(.1, f + 1.05 - y, .1, u, (f + 1.05 + y) / 2, PATIO_N + 3, steel);
    lights.box(.6, .3, .6, u, f + 1.2, PATIO_N + 3, lamp);
  }
}
