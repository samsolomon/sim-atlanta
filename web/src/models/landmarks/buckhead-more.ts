import { surfaces } from '../../materials';
import type { P2 } from '../../vignette/geom';
import { balconies, bands, edges, faceAt, farTower, finishTower, lit, patch, rectangle, span, strips, taper, towerShell, turned, type Tower } from './tower-kit';

/**
 * Eight Buckhead towers: Phipps Tower, The Pinnacle, The Oaks, The Concorde, Gallery, The Huntley, The Grandview
 * and One Alliance Center. Metres east and south of
 * each tower's centre. Sources, published heights and what is estimated: docs/handoffs/lab-towers-more.md.
 */
export const PHIPPS_TOWER_HEIGHT = 96;
export const PINNACLE_HEIGHT = 115;
export const OAKS_HEIGHT = 104;
export const CONCORDE_HEIGHT = 93.5;

/** Curtain wall: the library's mullions at High, a plain tone and floor lines at Low, and lit panes. */
function glassTower(t: Tower, low: boolean, plan: P2[], lo: number, hi: number, colour: string, floor: number,
  line: string, occupancy: number) {
  const roof = '#9ca0a2';
  if (low) t.prism(plan, lo, hi, colour, roof);
  else t.prism(plan, lo, hi, colour, roof, { wall: surfaces.curtainGlass({ mullion: 1.6, floor }) });
  const rows = Math.floor((hi - lo) / floor);
  for (const face of edges(plan)) {
    const cols = Math.max(1, Math.round(span(face) / (low ? 8 : 3.4)));
    lit(t, face, lo, lo + rows * floor, cols, low ? Math.ceil(rows / 3) : rows, .8, colour, low ? .14 : occupancy);
  }
  bands(t, plan, lo, hi, floor * (low ? 3 : 1), floor * .12, line, .12);
}

export function createPhippsTower(low: boolean) {
  const at = (x0: number, z0: number, x1: number, z1: number) => turned(rectangle(x0, z0, x1, z1), -30);
  const main = at(-12, -13, 22, 13), wing = at(-27, -10, -12, 12), bay = at(-4, 13, 14, 15.5);
  const t = towerShell('lab:phipps-tower', 'Phipps Tower', main, 3438);
  const glass = '#3f5566', dark = '#31434f', line = '#8da0ab';
  // The stone-framed base and its colonnade.
  t.prism(at(-28, -14, 23, 16), -.5, 9, '#b9b6ae', '#8f8d88');
  for (const face of edges(at(-28, -14, 23, 16))) strips(t, face, .5, 7.8, Math.max(2, Math.round(span(face) / (low ? 9 : 4.5))), .65, dark);
  glassTower(t, low, main, 9, 86, glass, 4, line, .2);
  glassTower(t, low, wing, 9, 80, '#475d6d', 4, line, .2);
  glassTower(t, low, bay, 9, 86, dark, 4, line, .2);
  // The folded glass crown: two raised points on the front and back, dipping between.
  for (const [s0, z, out] of [[1, 15.5, 1], [-1, -13, -1]] as const) {
    const [x0, x1] = s0 > 0 ? [-4, 14] : [-12, 22];
    const mid = (x0 + x1) / 2;
    const p = (x: number, y: number) => { const [q] = turned([[x, z]], -30); return [q[0], y, q[1]]; };
    for (const [a, b, c] of [[p(x0, 86), p(x0, PHIPPS_TOWER_HEIGHT), p(mid, 90)], [p(x0, 86), p(mid, 90), p(x1, 86)], [p(x1, 86), p(mid, 90), p(x1, PHIPPS_TOWER_HEIGHT - 1.5)]]) {
      if (out > 0) t.body.tri(a, c, b, glass); else t.body.tri(a, b, c, glass);
    }
  }
  for (const x of [-12, 22]) {
    const [a, b] = turned([[x, -13], [x, 13]], -30);
    const top = x < 0 ? 93 : 92;
    // A raking fin seen from both sides.
    t.body.tri([a[0], 86, a[1]], [a[0], top, a[1]], [b[0], 86, b[1]], glass);
    t.body.tri([b[0], 86, b[1]], [a[0], top, a[1]], [a[0], 86, a[1]], glass);
  }
  t.prism(at(-6, -7, 14, 5), 86, 90, '#8c9498', '#777d80');
  return finishTower(t, '#e9e2c8', .7);
}

export function createPinnacle(low: boolean) {
  const at = (x0: number, z0: number, x1: number, z1: number) => turned(rectangle(x0, z0, x1, z1), -29);
  const shaft = at(-15, -22, 15, 22), upper = at(-13, -22, 11, 8);
  const t = towerShell('lab:pinnacle', 'The Pinnacle', shaft, 3455);
  const glass = '#7b9c97', white = '#e8ece8', canopy = '#eef7f5';
  const podium = at(-17, -33, 17, 33);
  t.prism(podium, -.5, 11, '#aeb6b4', '#83888a');
  for (const face of edges(podium)) strips(t, face, 1, 9.5, Math.max(2, Math.round(span(face) / (low ? 8 : 3.6))), .7, '#4f6a6c');
  bands(t, podium, 5, 11, 3, .6, white);
  // The tall lobby is bright after dark.
  for (const face of edges(shaft)) lit(t, face, 0, 22, Math.max(1, Math.round(span(face) / (low ? 12 : 6))), 1, .8, '#6f8c8a', .5);
  glassTower(t, low, shaft, 11, 84, glass, 4, white, .34);
  // The roof terrace rail, then the set-back upper floors.
  bands(t, shaft, 85, 86.2, 2, .35, white);
  glassTower(t, low, upper, 84, 104, '#87a7a3', 4, white, .25);
  // The glazed sail: low at one end, it curves up over the upper floors and cantilevers past the other.
  const profile = [[-23, 99], [-21, 104], [-17, 108.5], [-10, 112.8], [-1, PINNACLE_HEIGHT - .4], [10, 114], [22, 112.6]];
  const p = (z: number, x: number, y: number) => { const [q] = turned([[x, z]], -29); return [q[0], y, q[1]]; };
  const [left, right] = [-13.5, 11.5];
  for (let i = 0; i + 1 < profile.length; i++) {
    const [[za, ya], [zb, yb]] = [profile[i], profile[i + 1]];
    // Glass panels, seen from above and below, floodlit at night.
    t.lights.quad(p(za, left, ya), p(zb, left, yb), p(zb, right, yb), p(za, right, ya), canopy);
    t.lights.quad(p(za, right, ya - .15), p(zb, right, yb - .15), p(zb, left, yb - .15), p(za, left, ya - .15), canopy);
    // Steel ribs over the panels.
    for (const x of low ? [left, right] : [left, -7.25, -1, 5.25, right]) {
      t.body.quad(p(za, x - .25, ya + .12), p(zb, x - .25, yb + .12), p(zb, x + .25, yb + .12), p(za, x + .25, ya + .12), white);
    }
    // The end of the upper floors follows the curve on the low side.
    if (zb <= -10) for (const x of [-13.05, 11.05]) {
      const inner = x < 0 ? 1 : -1;
      t.body.tri(p(za, x, ya - .3), p(zb, x, yb - .3), p(zb, x, 99), glass);
      t.body.tri(p(zb, x, 99), p(zb, x, yb - .3), p(za, x, ya - .3), glass);
      t.body.tri(p(za, x + inner * .01, ya - .3), p(zb, x, 99), p(za, x, 99), glass);
      t.body.tri(p(za, x, 99), p(zb, x, 99), p(za, x + inner * .01, ya - .3), glass);
    }
  }
  for (const x of [-12.5, 10.5]) {
    // White columns in front of the upper floors, and raking struts under the overhang.
    for (const [z, y] of [[-10, 112.6], [-1, 114.4], [9, 113.9]]) t.body.box(.55, y - 85, .55, p(z, x, 0)[0], (y + 85) / 2, p(z, x, 0)[2], white);
    for (const z of low ? [9] : [-1, 9]) {
      for (const side of [-.35, .35]) {
        t.body.quad(p(z, x + side, 100), p(z + 8, x + side, 113), p(z + 9, x + side, 113), p(z + 1, x + side, 100), white);
        t.body.quad(p(z + 1, x + side, 100), p(z + 9, x + side, 113), p(z + 8, x + side, 113), p(z, x + side, 100), white);
      }
    }
  }
  return finishTower(t, '#e4f2ff', .75);
}

/** A rectangle with a bowed north end, clockwise like `rectangle`. */
function bowed(w: number, d: number, bow: number, sides: number): P2[] {
  const x = w / 2, z = d / 2;
  const arc: P2[] = Array.from({ length: sides + 1 }, (_, i) => {
    const a = Math.PI * (1 - i / sides);
    return [x * Math.cos(a), -z + bow - bow * Math.sin(a)];
  });
  return [...arc, [x, z - 3], [x - 4, z], [-x + 4, z], [-x, z - 3]];
}

export function createOaks(low: boolean) {
  const sides = low ? 5 : 10;
  const shaft = bowed(30, 34, 10, sides), top = bowed(27, 30, 9, sides);
  const t = towerShell('lab:oaks', 'The Oaks at Buckhead', shaft, 3475);
  const stone = '#cbbda2', trim = '#e2d8c3', glass = '#55636b', roof = '#76766f';
  const tier = (plan: P2[], lo: number, hi: number, floor: number) => {
    if (low) t.prism(plan, lo, hi, stone, roof);
    else t.prism(plan, lo, hi, stone, roof, { wall: surfaces.precast({ colour: 'warm' }) });
    const rows = Math.floor((hi - lo) / floor);
    for (const face of edges(plan)) {
      const cols = Math.max(1, Math.round(span(face) / (low ? 6 : 2.9)));
      strips(t, face, lo + .8, lo + rows * floor - .3, cols, .55, glass);
      lit(t, face, lo, lo + rows * floor, cols, low ? Math.ceil(rows / 3) : rows, .53, glass, low ? .12 : .22);
    }
    // Floor slabs cut the strips into windows.
    bands(t, plan, lo, lo + rows * floor, floor * (low ? 3 : 1), floor * .26, stone, .1);
  };
  t.prism(bowed(34, 38, 11, sides), -.5, 7, trim, roof);
  for (const face of edges(bowed(34, 38, 11, sides))) strips(t, face, .8, 5.6, Math.max(1, Math.round(span(face) / 4)), .6, glass);
  tier(shaft, 7, 84, 3.2);
  bands(t, shaft, 83, 84.6, 3, 1.4, trim, .5);
  tier(top, 84, 93.6, 3.2);
  bands(t, top, 92.8, 94, 3, 1.1, trim, .6);
  // The grey hipped cap with its little pediments.
  taper(t, bowed(24, 27, 8, sides), bowed(10, 11, 3, sides), 94, OAKS_HEIGHT, roof, '#8a8a83');
  for (const face of edges(top)) {
    if (span(face) < 8) continue;
    const at = (s: number, y: number) => {
      const [[ax, az], [bx, bz]] = face;
      return [ax + (bx - ax) * s, y, az + (bz - az) * s];
    };
    t.body.tri(at(.25, 94), at(.5, 98), at(.75, 94), trim);
  }
  return finishTower(t, '#f6d9a6', .7);
}

/** OSM way 536721622: a square turned on the site with saw-toothed bays. */
const CONCORDE: P2[] = [[17.7, 11.7], [16, 6.4], [18.9, 5.4], [17.1, .4], [18, -1.4], [16.2, -2.3], [15.7, -3.1], [16.7, -5.5], [14.6, -6.3],
  [14.3, -7.4], [15.1, -9.4], [13.6, -10.1], [12, -15.1], [9.3, -14.3], [7.6, -19.8], [2.3, -18.2], [.4, -19.4], [-.2, -17.3], [-9.9, -14.5],
  [-11.4, -15.5], [-12.2, -13.7], [-17.1, -12.1], [-15.3, -6.4], [-18.7, -5.3], [-17, -.3], [-18, 1.7], [-16.2, 2.1], [-15.5, 3.8], [-16.6, 5.4],
  [-14.9, 6.6], [-14.5, 7.6], [-15.6, 9.6], [-13.7, 10.7], [-12.3, 15.2], [-8.9, 14.2], [-7.4, 19.3], [-2.7, 17.9], [-.5, 19], [.4, 17.1],
  [9.6, 14.3], [11.2, 15.6], [12, 13.5]];
const CONCORDE_LOW: P2[] = [[17.7, 11.7], [18, -1.4], [12, -15.1], [7.6, -19.8], [-.2, -17.3], [-17.1, -12.1], [-18.7, -5.3], [-15.6, 9.6], [-7.4, 19.3], [12, 13.5]];

export function createConcorde(low: boolean) {
  const plan = [...(low ? CONCORDE_LOW : CONCORDE)];
  // Both lists run clockwise seen from above, as `edges` expects.
  if (plan.reduce((sum, [x, z], i) => sum + x * plan[(i + 1) % plan.length][1] - plan[(i + 1) % plan.length][0] * z, 0) < 0) plan.reverse();
  const t = towerShell('lab:concorde', 'The Concorde', plan, 2870);
  const concrete = '#b9bcb8', glass = '#5d7f86', copper = '#8fa5a3';
  if (low) t.prism(plan, -.5, 82, concrete, copper);
  else t.prism(plan, -.5, 82, concrete, copper, { wall: surfaces.precast({ colour: 'light' }) });
  const floor = 2.7;
  for (const face of edges(plan)) {
    if (span(face) < (low ? 6 : 3)) continue;
    const cols = Math.max(1, Math.round(span(face) / (low ? 7 : 2.8)));
    strips(t, face, 4, 82 - floor * .1, cols, .62, glass);
    lit(t, face, 4, 4 + 28 * floor, cols, low ? 10 : 14, .6, glass, low ? .14 : .2);
  }
  bands(t, plan, 4, 79.6, floor * (low ? 4 : 2), floor * .16, concrete, .1);
  bands(t, plan, 81, 82, 2, 1, '#d3d5d0', .35);
  // The steep standing-seam roof: two cross gables over a hipped skirt.
  const square = (half: number) => turned(rectangle(-half, -half, half, half), -17);
  taper(t, square(13.5), square(9), 82, 87, copper, copper);
  for (const turn of [-17, 73]) {
    const q = (x: number, y: number, z: number) => { const [p] = turned([[x, z]], turn); return [p[0], y, p[1]]; };
    const ridge = CONCORDE_HEIGHT;
    t.body.quad(q(-9, 85, 7), q(9, 85, 7), q(9, ridge, 0), q(-9, ridge, 0), copper);
    t.body.quad(q(9, 85, -7), q(-9, 85, -7), q(-9, ridge, 0), q(9, ridge, 0), copper);
    t.body.tri(q(9, 85, 7), q(9, 85, -7), q(9, ridge, 0), concrete);
    t.body.tri(q(-9, 85, -7), q(-9, 85, 7), q(-9, ridge, 0), concrete);
    if (!low) for (let x = -7.5; x <= 7.5; x += 2.5) {
      t.body.quad(q(x, 85.05, 7.05), q(x + .2, 85.05, 7.05), q(x + .2, ridge + .02, .05), q(x, ridge + .02, .05), '#6f8786');
      t.body.quad(q(x + .2, 85.05, -7.05), q(x, 85.05, -7.05), q(x, ridge + .02, -.05), q(x + .2, ridge + .02, -.05), '#6f8786');
    }
  }
  return finishTower(t, '#f4dcae', .7);
}

export const phippsTowerFar = () => farTower('Phipps Tower', '#46596a', 46, 28, 90);
export const pinnacleFar = () => farTower('The Pinnacle', '#7f9d99', 34, 44, 99);
export const oaksFar = () => farTower('The Oaks at Buckhead', '#cbbda2', 29, 32, 96);
export const concordeFar = () => farTower('The Concorde', '#aab2b0', 31, 31, 88);

export const GALLERY_HEIGHT = 101.9;
export const HUNTLEY_HEIGHT = 92;
export const GRANDVIEW_HEIGHT = 102;

/** Makes a plan run clockwise seen from above, as `edges` expects. */
function clockwise(plan: P2[]): P2[] {
  const area = plan.reduce((sum, [x, z], i) => sum + x * plan[(i + 1) % plan.length][1] - plan[(i + 1) % plan.length][0] * z, 0);
  return area < 0 ? [...plan].reverse() : plan;
}

/** A masonry frame with windows: piers in the wall colour, glass strips, floor slabs and lit panes. */
function framed(t: Tower, low: boolean, plan: P2[], lo: number, hi: number, o: { wall: string; glass: string; floor: number; bay: number; fill: number; occupancy: number; slab?: string; stucco?: boolean }) {
  const roof = '#8d8b85';
  if (low || !o.stucco) t.prism(plan, lo, hi, o.wall, roof);
  else t.prism(plan, lo, hi, o.wall, roof, { wall: surfaces.precast({ colour: 'warm' }) });
  const rows = Math.floor((hi - lo) / o.floor);
  for (const face of edges(plan)) {
    if (span(face) < 2.5) continue;
    const cols = Math.max(1, Math.round(span(face) / (low ? o.bay * 2 : o.bay)));
    strips(t, face, lo + .3, lo + rows * o.floor - .2, cols, o.fill, o.glass);
    lit(t, face, lo, lo + rows * o.floor, cols, low ? Math.ceil(rows / 3) : rows, o.fill - .02, o.glass, low ? .1 : o.occupancy);
  }
  bands(t, plan, lo, lo + rows * o.floor, o.floor * (low ? 3 : 1), o.floor * .24, o.slab ?? o.wall, .1);
}

export function createGallery(low: boolean) {
  const at = (x0: number, z0: number, x1: number, z1: number) => turned(rectangle(x0, z0, x1, z1), 8);
  const octagon = (cx: number, w: number, d: number, c: number): P2[] => turned([
    [cx - w / 2 + c, -d / 2], [cx + w / 2 - c, -d / 2], [cx + w / 2, -d / 2 + c], [cx + w / 2, d / 2 - c],
    [cx + w / 2 - c, d / 2], [cx - w / 2 + c, d / 2], [cx - w / 2, d / 2 - c], [cx - w / 2, -d / 2 + c],
  ], 8);
  const main = octagon(-8, 28, 27, 6), wing = at(6, -11, 26, 11);
  const t = towerShell('lab:gallery', 'Gallery', main, 2795);
  const stone = '#d8d0c0', glass = '#4f7596', trim = '#ece6d9';
  const base = at(-28, -15, 28, 15);
  t.prism(base, -.5, 10, stone, '#8d8b85');
  for (const face of edges(base)) strips(t, face, .8, 8.4, Math.max(2, Math.round(span(face) / (low ? 8 : 4))), .55, glass);
  bands(t, base, 8.8, 10, 2, 1.1, trim, .35);
  const opts = { wall: stone, glass, floor: 3.2, bay: 3.4, fill: .74, occupancy: .2, slab: trim };
  framed(t, low, main, 10, 87, opts);
  framed(t, low, wing, 10, 82, opts);
  bands(t, wing, 82, 83.2, 2, 1.1, trim, .4);
  // The stone crown steps in twice and carries slim finials.
  bands(t, main, 86, 87.4, 2, 1.3, trim, .6);
  framed(t, low, octagon(-8, 22, 21, 5), 87, 94, { ...opts, fill: .5 });
  const cap = octagon(-8, 16, 15, 4);
  t.prism(cap, 94, 97.5, stone, '#8d8b85');
  bands(t, cap, 96.8, 97.8, 2, .9, trim, .4);
  for (const [i, [x, z]] of cap.entries()) {
    if (low && i % 2) continue;
    t.body.box(.9, GALLERY_HEIGHT - 97.5, .9, x, (GALLERY_HEIGHT + 97.5) / 2, z, trim);
  }
  // A stack of balconies up the front.
  balconies(t, edges(main)[4], .2, .8, 13, 84, low ? 9.6 : 3.2, 1.1, trim);
  return finishTower(t, '#f8dca8', .7);
}

/** OSM way 887985369: the bent plan. */
const HUNTLEY: P2[] = [[-26.5, 23.3], [-7.1, 28.4], [-3.1, 26.2], [.7, 11.6], [9.1, -1.3], [25.1, -8.7], [27.1, -12.3], [18.5, -29.5],
  [15.1, -31.1], [-9.3, -20.2], [-21.7, -5.7], [-28, 19.5]];

export function createHuntley(low: boolean) {
  const plan = clockwise(HUNTLEY);
  const inner = plan.map(([x, z]): P2 => [x * .86, z * .86]);
  const t = towerShell('lab:huntley', 'The Huntley Buckhead', plan, 1000);
  const stone = '#d5cdbb', glass = '#557b8c', trim = '#e9e4d8';
  t.prism(plan, -.5, 9, '#c3b9a4', '#8d8b85');
  for (const face of edges(plan)) if (span(face) > 3) strips(t, face, .6, 7.4, Math.max(1, Math.round(span(face) / (low ? 9 : 4))), .7, glass);
  bands(t, plan, 8, 9.2, 2, 1.1, trim, .5);
  framed(t, low, plan, 9, 82, { wall: stone, glass, floor: 3.1, bay: 3.6, fill: .72, occupancy: .2, slab: trim, stucco: true });
  bands(t, plan, 81.4, 82.6, 2, 1, trim, .5);
  // Balcony stacks on the long faces.
  for (const face of edges(plan)) if (span(face) > 18) balconies(t, face, .38, .62, 12, 80, low ? 9.3 : 3.1, 1.1, trim);
  framed(t, low, inner, 82, 88.4, { wall: stone, glass, floor: 3.1, bay: 3.6, fill: .8, occupancy: .3, slab: trim });
  bands(t, inner, 87.8, 88.8, 2, .8, trim, 1.2);
  t.prism(clockwise([[-12, -8], [8, -16], [14, -6], [-6, 6]]), 88.4, HUNTLEY_HEIGHT, stone, '#8d8b85');
  return finishTower(t, '#f6dcae', .7);
}

/** OSM way 268515257 squared off: the shallow notches are painted as bays. */
const GRANDVIEW = rectangle(-25, -9.5, 26, 10.5);

export function createGrandview(low: boolean) {
  const t = towerShell('lab:grandview', 'The Grandview', GRANDVIEW, 3481);
  const white = '#dfe0dc', charcoal = '#6d737b', glass = '#596875', roof = '#8d8b85';
  const floor = 2.8, top = 91, rows = Math.floor((top - 7) / floor);
  t.prism(rectangle(-27, -11, 28, 12), -.5, 7, charcoal, roof);
  if (low) t.prism(GRANDVIEW, 7, top, white, roof);
  else t.prism(GRANDVIEW, 7, top, white, roof, { wall: surfaces.stucco() });
  // Across a long face: white piers, balcony stacks, dark glazed strips and a recessed middle.
  const long: ['w' | 'b' | 'd' | 'm', number, number][] = [['w', 0, .09], ['b', .09, .19], ['d', .19, .25], ['w', .25, .36],
    ['m', .36, .64], ['w', .64, .75], ['d', .75, .81], ['b', .81, .91], ['w', .91, 1]];
  for (const face of edges(GRANDVIEW)) {
    const bays: typeof long = span(face) > 30 ? long : [['w', 0, .3], ['b', .3, .7], ['w', .7, 1]];
    for (const [kind, s0, s1] of bays) {
      if (kind === 'w') {
        const mid = (s0 + s1) / 2, half = .45 / span(face);
        for (let row = 0; row < rows; row += low ? 3 : 1) patch(t, face, mid - half, mid + half, 8 + row * floor, 9.3 + row * floor, .06, glass);
        continue;
      }
      patch(t, face, s0, s1, 7, kind === 'm' ? 80 : top, .05, kind === 'm' ? '#c6c8c5' : kind === 'd' ? charcoal : '#b4b8b7');
      // A column of windows down each dark strip and behind each balcony stack.
      if (kind !== 'm') for (let row = 0; row < rows; row += low ? 3 : 1) patch(t, face, s0 + (s1 - s0) * .18, s0 + (s1 - s0) * .82, 7.9 + row * floor, 9.3 + row * floor, .07, glass);
      const cols = kind === 'm' ? 3 : 1;
      for (let col = 0; col < cols; col++) {
        const c0 = s0 + (s1 - s0) * (col + .1) / cols, c1 = s0 + (s1 - s0) * (col + .9) / cols;
        for (let row = 0; row < rows - (kind === 'm' ? 4 : 0); row++) {
          if (t.random() < (low ? .08 : .24)) patch(t, face, c0, c1, 7.9 + row * floor, 9.3 + row * floor, .09, glass, true);
          // Thin dark balcony rails.
          if (!low && kind !== 'd') patch(t, face, c0, c1, 7 + row * floor, 7.55 + row * floor, kind === 'm' ? .25 : .9, charcoal);
        }
      }
      if (kind === 'm') for (const s of [s0 + (s1 - s0) / 3, s0 + (s1 - s0) * 2 / 3]) patch(t, face, s - .004, s + .004, 7, 80, .35, white);
      // The dark strips end in little points above the roof line.
      if (kind === 'd') t.body.tri(faceAt(face, s0, top, .05), faceAt(face, (s0 + s1) / 2, top + 3, .05), faceAt(face, s1, top, .05), charcoal);
    }
  }
  // The central crown: a charcoal shaft rising from the recess, with its white cap.
  t.prism(rectangle(-7, -10.2, 8, 11.2), 80, 97, charcoal, roof);
  for (const face of edges(rectangle(-7, -10.2, 8, 11.2))) {
    patch(t, face, .42, .58, 81, 95, .08, glass);
    lit(t, face, 81, 95, 1, 5, .16, glass, .3);
  }
  t.prism(rectangle(-3, -6, 4, 7), 97, GRANDVIEW_HEIGHT, white, roof);
  return finishTower(t, '#f6d7a0', .7);
}

export const galleryFar = () => farTower('Gallery', '#b9c0c4', 46, 27, 90);
export const huntleyFar = () => farTower('The Huntley Buckhead', '#c6c3b6', 46, 40, 88);
export const grandviewFar = () => farTower('The Grandview', '#c9cbc8', 51, 20, 92);

export const ONE_ALLIANCE_HEIGHT = 94;

/** OSM way 536707789, with its curved east side. */
const ONE_ALLIANCE: P2[] = [[-29.7, 31.5], [28.9, 4.3], [35.8, 1.1], [34.6, -5.3], [31.8, -9], [28.6, -12], [25.3, -14.6], [16.7, -34.3],
  [-45.1, -6.1], [-40.7, 7.1], [-42.4, 11.5], [-37.8, 13.1]];

export function createOneAlliance(low: boolean) {
  const plan = clockwise(ONE_ALLIANCE);
  const inset = (k: number) => plan.map(([x, z]): P2 => [x * k, z * k]);
  const t = towerShell('lab:one-alliance', 'One Alliance Center', plan, 3500);
  const glass = '#44606b', line = '#b4bfc2';
  // The recessed base behind its white columns.
  const lobby = inset(.93);
  t.prism(lobby, -.5, 9, '#34454d', '#83888a');
  for (const face of edges(plan)) {
    const count = Math.max(1, Math.round(span(face) / (low ? 18 : 9)));
    for (let i = 0; i < count; i++) patch(t, face, i / count, i / count + 1 / span(face), -.5, 9, 0, '#dfe3e2');
  }
  glassTower(t, low, plan, 9, 85, glass, 3.8, line, .2);
  // The curved glass screen that stands above the roof.
  const screen = inset(.9);
  for (const face of edges(screen)) {
    patch(t, face, 0, 1, 85, ONE_ALLIANCE_HEIGHT - .6, 0, '#6b8794');
    patch(t, face, 0, 1, ONE_ALLIANCE_HEIGHT - .6, ONE_ALLIANCE_HEIGHT, .15, line);
    // Seen from above and behind too.
    patch(t, [face[1], face[0]], 0, 1, 85, ONE_ALLIANCE_HEIGHT, .1, '#5c747f');
    if (!low) for (let s = .2; s < 1; s += .2) patch(t, face, s, s + .15 / span(face), 85, ONE_ALLIANCE_HEIGHT - .6, .08, line);
  }
  return finishTower(t, '#e8e6d0', .7);
}

export const oneAllianceFar = () => farTower('One Alliance Center', '#4d6672', 66, 38, 92);
