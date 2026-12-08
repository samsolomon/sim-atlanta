// Ponce City Market, step 2: the rooftop sign, Skyline Park, the parapets and the courtyard. Plan
// numbers are metres in the model's frame (u along the Ponce facade, v toward North Avenue). Roof
// positions come from aerial imagery corrected for its lean (0.25 m east and 0.14 m north a metre of
// height); heights are estimates. Sources are in docs/landmarks/ponce-city-market.md.
import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { landmarkShell } from './landmark-shell';
import { pcmRelief } from './ponce-city-market-facade';
import { strand } from './ponce-city-market-tower';
import { litFacade, wound } from './skin-kit';

type Shell = NonNullable<ReturnType<typeof landmarkShell>>;

/** The sign's letters: published 123 ft wide; the 4.7 m height is a photo estimate. */
export const PCM_SIGN = { u0: -52.9, width: 37.5, v: 41, height: 4.7, aboveRoof: 4.3, colour: '#cf5a2c' };

const W = .46, T = .13, B = .17;
/** One quad of a letter: four corners in letter units (x right, y up, cap height 1). */
type Quad = [P2, P2, P2, P2];
const bar = (x0: number, x1: number, y0: number, y1: number): Quad => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];
/** A slanted stroke from (x0, y0) to (x1, y1), `T` wide, given by its left edge. */
const slant = (x0: number, y0: number, x1: number, y1: number): Quad => [[x0, y0], [x1, y1], [x1 + T, y1], [x0 + T, y0]];
const stem = bar(0, T, 0, 1);
const bowl = (w: number): Quad[] => [bar(T, w, 1 - B, 1), bar(T, w, .43, .43 + B), bar(w - T, w, .43 + B, 1 - B)];
const GLYPHS: Record<string, { w: number; quads: Quad[] }> = {
  A: { w: .5, quads: [slant(0, 0, .185, 1), slant(.37, 0, .185, 1), bar(.1, .4, .22, .22 + B)] },
  C: { w: W, quads: [stem, bar(T, W, 1 - B, 1), bar(T, W, 0, B), bar(W - T, W, .7, 1 - B), bar(W - T, W, B, .3)] },
  E: { w: .4, quads: [stem, bar(T, .4, 1 - B, 1), bar(T, .36, .43, .43 + B), bar(T, .4, 0, B)] },
  I: { w: T, quads: [stem] },
  K: { w: .48, quads: [stem, slant(T - .03, .42, .35, 1), slant(.35, 0, T - .01, .55)] },
  M: { w: .62, quads: [stem, bar(.62 - T, .62, 0, 1), slant(.245, .3, 0, 1), slant(.245, .3, .49, 1)] },
  N: { w: W, quads: [stem, bar(W - T, W, 0, 1), slant(W - T, 0, 0, 1)] },
  O: { w: W, quads: [stem, bar(W - T, W, 0, 1), bar(T, W - T, 1 - B, 1), bar(T, W - T, 0, B)] },
  P: { w: .44, quads: [stem, ...bowl(.44)] },
  R: { w: W, quads: [stem, ...bowl(W), slant(W - T, 0, .17, .43)] },
  T: { w: .42, quads: [bar(0, .42, 1 - B, 1), bar(.145, .145 + T, 0, 1 - B)] },
  Y: { w: .5, quads: [slant(.185, .45, 0, 1), slant(.185, .45, .37, 1), bar(.185, .185 + T, 0, .45)] },
};
const GAP = .11, SPACE = .3;

/** Every quad of `text` fitted to `width` metres, as [along, up] pairs in metres. */
export function letterQuads(text: string, width: number, height: number): Quad[] {
  const out: Quad[] = [];
  let x = 0;
  for (const [i, ch] of [...text].entries()) {
    if (ch === ' ') { x += SPACE; continue; }
    const glyph = GLYPHS[ch];
    for (const quad of glyph.quads) out.push(quad.map(([px, py]) => [x + px, py]) as Quad);
    x += glyph.w + (i < text.length - 1 ? GAP : 0);
  }
  return out.map(quad => quad.map(([px, py]) => [px / x * width, py * height]) as Quad);
}

/** A south-facing run of letters on a wall whose depth at `u` is `v(u)`. */
function write(into: Builder, text: string, u0: number, width: number, y: number, height: number, v: (u: number) => number, colour: string) {
  for (const quad of letterQuads(text, width, height)) {
    const [a, b, c, d] = quad.map(([along, up]) => [u0 + along, y + up, v(u0 + along)]);
    into.quad(a, b, c, d, colour);
  }
}

const steel = '#4a4642', deck = '#9a7b5c', white = '#e9e6df', lawn = '#7c8766', path = '#cdbf9c';
const box = (u0: number, u1: number, v0: number, v1: number): P2[] => wound([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 1);

/** The sign: letters into `sign` (its own night colour), their dark backs and the lattice into the body. */
export function pcmSign(shell: Shell, roof: number, sign: Builder) {
  const { body } = shell;
  const { u0, width, v, height, aboveRoof, colour } = PCM_SIGN;
  const foot = roof + aboveRoof;
  // Struck three times a hand apart: bolder strokes than the glyphs', so they survive the ink pass.
  for (const shift of [0, .2, .4]) {
    write(sign, 'PONCE CITY MARKET', u0 + shift, width - .4, foot, height, () => v, colour);
    write(body, 'PONCE CITY MARKET', u0 + shift, width - .4, foot, height, () => v - .3, '#37302d');
  }
  const bays = 10, step = width / bays;
  for (let i = 0; i <= bays; i++) for (const back of [.55, 3]) body.box(.22, aboveRoof, .22, u0 + i * step, roof + aboveRoof / 2, v - back, steel);
  for (const y of [roof + aboveRoof / 2, foot - .15]) for (const back of [.55, 3]) body.box(width, .2, .18, u0 + width / 2, y, v - back, steel);
  for (let i = 0; i < bays; i++) {
    const a = u0 + i * step, b = a + step;
    for (const [from, to] of [[a, b], [b, a]]) body.quad([from, roof, v - .5], [from, roof + .22, v - .5], [to, foot, v - .5], [to, foot - .22, v - .5], steel);
  }
}

/** The drop tower: a white eight-sided column, striped at the foot, under a red and white cap. The south
 *  photographs show nothing above the sign's lettering, so it is kept under that. */
function pcmDropTower({ body, prism }: Shell, roof: number) {
  const du = -35.8, dv = 21.1;
  const ring = (r: number): P2[] => Array.from({ length: 8 }, (_, i) =>
    [du + r * Math.cos(i * Math.PI / 4), dv + r * Math.sin(i * Math.PI / 4)]);
  const foot = ring(.85);
  for (let i = 0; i < 4; i++) prism(wound(foot, 1), roof + i * .5, roof + (i + 1) * .5, i % 2 ? '#e8b53a' : '#d8643a', white);
  prism(wound(foot, 1), roof + 2, roof + 6.2, white, white);
  const cap = ring(1.8);
  cap.forEach((a, i) => {
    const b = cap[(i + 1) % 8], colour = i % 2 ? white : '#c0432f';
    body.quad([a[0], roof + 6.2, a[1]], [a[0], roof + 7.2, a[1]], [b[0], roof + 7.2, b[1]], [b[0], roof + 6.2, b[1]], colour);
    body.tri([a[0], roof + 7.2, a[1]], [du, roof + 7.6, dv], [b[0], roof + 7.2, b[1]], colour);
    body.tri([a[0], roof + 6.2, a[1]], [b[0], roof + 6.2, b[1]], [du, roof + 6.2, dv], '#e8b53a');
  });
}

/** The three-storey steel slide behind the sign, with its stair. It is straight, in three lanes; its
 *  place along the sign is read from the aerial and its height is an estimate. */
export const PCM_SLIDE = { top: -39, foot: -53, v: 35.5, width: 3.4, height: 7 };
function pcmSlide({ body }: Shell, roof: number) {
  const { top, foot, v, width, height } = PCM_SLIDE;
  const near = v + width / 2, far = v - width / 2, hi = roof + height, lo = roof + .5;
  // A sloped strip between two points along u, level across v.
  const strip = (u0: number, y0: number, u1: number, y1: number, v0: number, v1: number, colour: string) =>
    body.quad([u0, y0, v0], [u0, y0, v1], [u1, y1, v1], [u1, y1, v0], colour);
  strip(foot, lo, top, hi, far, near, '#b8bdc0');
  strip(foot - 2, lo, foot, lo, far, near, '#b8bdc0');
  // Its sides and the two lane dividers.
  for (const [at, colour] of [[far, steel], [v - width / 6, '#868c90'], [v + width / 6, '#868c90'], [near, steel]] as const)
    body.quad([foot, lo, at], [foot, lo + .45, at], [top, hi + .45, at], [top, hi, at], colour);
  // The platform at the head, on posts, and the stair up to it from the east.
  strip(top, hi, top + 3, hi, far, near, deck);
  for (const u of [top, top + 3]) for (const at of [far, near]) body.box(.2, height, .2, u, roof + height / 2, at, steel);
  const mid = (lo + hi) / 2 - roof;
  body.box(.2, mid, .2, (foot + top) / 2, roof + mid / 2, v, steel);
  const rise = height / 10;
  for (let i = 0; i < 10; i++) body.box(.8, rise + .1, 1.6, top + 3.4 + i * .8, hi - (i + .5) * rise - .05, far + .8, '#8d9296');
}

/** Skyline Park and the roof's tents, domes and terraces; its strings and the blue deck edges light at night. */
export function pcmRooftop(shell: Shell, roof: number, { bulbs, blue }: { bulbs: Builder; blue: Builder }) {
  const { body, lights, prism } = shell;
  const flat = (u0: number, u1: number, v0: number, v1: number, y: number, colour: string) =>
    body.quad([u0, y, v0], [u0, y, v1], [u1, y, v1], [u1, y, v0], colour);
  // Mini golf lawn with its winding path, and the timber walk south of it.
  flat(-57.6, -10.9, 10.8, 25, roof + .12, lawn);
  const bends: P2[] = [[-57, 17], [-49, 14], [-42, 19], [-33, 21], [-25, 15], [-18, 19], [-11, 16]];
  for (let i = 1; i < bends.length; i++) {
    const [a, b] = [bends[i - 1], bends[i]];
    body.quad([a[0], roof + .16, a[1]], [a[0], roof + .16, a[1] + 1.3], [b[0], roof + .16, b[1] + 1.3], [b[0], roof + .16, b[1]], path);
  }
  flat(-62.6, -7.4, 26.5, 33, roof + .14, deck);
  pcmDropTower(shell, roof);
  pcmSlide(shell, roof);
  // The beer garden's tents and sheds at the west end, the pavilion, the penthouse and the east tent.
  prism(box(-95.9, -76.9, 20.2, 32), roof, roof + 3.6, '#d8d4cb', white);
  for (let u = -95.2; u < -79; u += 3.5) prism(box(u, u + 3, 13, 18.7), roof, roof + 2.6, '#d8d4cb', white);
  prism(box(-102.2, -96.3, 20.4, 32.7), roof, roof + 3, '#b9b6ae', '#d5d2ca');
  prism(box(-71.8, -59.2, 19.5, 25.7), roof, roof + 3.6, '#a8a49b', '#c3c0b8');
  prism(box(-4.3, 13.5, 17, 37.6), roof, roof + 4.5, '#bcb8ae', '#d5d2ca');
  prism(box(18, 44.4, 13.4, 22), roof, roof + 4.4, '#dedad2', white);
  prism(box(18, 44.4, 22, 32.2), roof, roof + 4.4, '#e4e1d9', white);
  // Plant by the sign's west end.
  for (const [u, v] of [[-90, 39], [-82, 39]] as const) body.box(4, 1.6, 3, u, roof + .8, v, '#a3a29d');
  // The big tent's pitched canvas.
  for (const [from, to] of [[13.4, 22.8], [32.2, 22.8]] as const)
    body.quad([18, roof + 4.4, from], [18, roof + 6.6, to], [44.4, roof + 6.6, to], [44.4, roof + 4.4, from], '#b7a78f');
  // The domes beside it, lit from inside.
  for (const [u, v] of [[22, 37], [28, 37.6], [34, 37], [40, 37.6], [50, 30]] as const) dome(lights, u, roof, v, 2);
  // Strings zigzagging over the golf lawn and the walk. They lie just clear of the deck: held up in
  // the air, the City's ink pass would blacken lines this thin.
  const up: P3 = [0, 1, 0], low = roof + .38;
  for (let u = -57; u < -12; u += 7.6) {
    strand(bulbs, [u, low, 11], [u + 7.6, low, 31], up, .4, '#a39a72');
    strand(bulbs, [u, low, 31], [u + 7.6, low, 11], up, .4, '#a39a72');
  }
  for (const v of [11, 31]) strand(bulbs, [-57, low, v], [-11.4, low, v], up, .4, '#a39a72');
  for (let u = -96; u < -78; u += 4.5) strand(bulbs, [u, low, 12], [u + 4.5, low, 33], up, .4, '#a8a498');
  // Blue light strips on the roof deck's edges, just proud of the parapets.
  const edge = (u0: number, u1: number, v: number, y: number) =>
    blue.quad([u0, y, v], [u0, y + .3, v], [u1, y + .3, v], [u1, y, v], '#6f8fb8');
  edge(-65, -14, 45.65, roof + 1.2);
  edge(-107, -62, 2.3, roof + 1.3);
  edge(10, 62, 2.3, roof + 1.3);
  edge(14, 62, 40.5, roof + 1);
  edge(-108, -73, 99.65, roof + 1.2);
}

type P3 = [number, number, number];
/** An eight-sided dome of two tiers. */
function dome(into: Builder, u: number, y: number, v: number, r: number) {
  const ring = (k: number, h: number): P3[] => Array.from({ length: 8 }, (_, i) =>
    [u + k * r * Math.cos(i * Math.PI / 4), y + h * r, v + k * r * Math.sin(i * Math.PI / 4)]);
  const foot = ring(1, 0), waist = ring(.75, .66);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    into.quad(foot[i], waist[i], waist[j], foot[j], '#c9d6da');
    into.tri(waist[i], [u, y + r, v], waist[j], '#d6e0e2');
  }
}

/** The south front over the courtyard: the two raised brick bays, the fire escape and the painted panels. */
export function pcmSouthFront(shell: Shell, seed: number, ground: number, roof: number, brick: string, trim: string, panes: readonly string[], terrace: number) {
  const { body, prism } = shell;
  const wall = surfaces.brick({ colour: 'deepRed' }), stone = surfaces.limestone({ colour: 'warm', course: .8 });
  for (const [u0, u1, top, bays] of [[-14, 1.8, 5, 3], [-72.6, -65, 3.5, 1]] as const) {
    prism(box(u0, u1, 40, 45.95), ground - 1, roof + top, brick, brick, { wall });
    prism(box(u0, u1, 40, 45.95), roof + top, roof + top + .4, trim, trim, { wall: stone });
    const grid = { lo: ground + 9.6, hi: roof + top - .8, rows: 8, bay: (u1 - u0) / bays, fill: .5, verticalFill: .6 };
    litFacade(shell, seed, 320 + bays, [u1, 45.95], [u0, 45.95], grid.lo, grid.hi, grid.rows, grid.bay, grid.fill, grid.verticalFill, panes, .6);
    pcmRelief(shell, [u1, 45.95], [u0, 45.95], grid, { brick, trim });
  }
  // The fire escape: a landing at each floor and a flight between, zigzag.
  for (let i = 0; i < 8; i++) {
    const y = ground + 9.4 + i * 4.5;
    body.box(6.4, .18, 1.2, -68.8, y, 46.5, steel);
    body.box(6.4, .12, .1, -68.8, y + 1.1, 47.05, steel);
    for (const u of [-71.9, -65.7]) body.box(.1, 1.1, .1, u, y + .55, 47.05, steel);
    if (i === 7) continue;
    const [a, b] = i % 2 ? [-66.4, -71.2] : [-71.2, -66.4];
    body.quad([a, y, 46.95], [a, y + .5, 46.95], [b, y + 5, 46.95], [b, y + 4.5, 46.95], steel);
  }
  // Painted panels in the bays over the terrace: teal, orange and cream blocks.
  const paints = ['#3f9aa2', '#c8693a', '#e3ddcc', '#2f5f6b'];
  for (let bay = 0; bay < 7; bay++) {
    const u = -63.4 + bay * 6.9;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x = u + i * 1.6, y = terrace + .1 + j * 2;
      body.quad([x, y, 45.62], [x, y + 2, 45.62], [x + 1.6, y + 2, 45.62], [x + 1.6, y, 45.62], paints[(bay + i * 3 + j * 2) % 4]);
    }
  }
}

/** Rooftop plant on the wings and the main block's ends: the brick stair heads, the two tall dark
 *  screens, rows of air units with their fans, ducts, and cafe umbrellas by the tents. */
export function pcmPlant({ body, prism }: Shell, roof: number, brick: string, trim: string) {
  const wall = surfaces.brick({ colour: 'deepRed' });
  for (const [u0, u1, v0, v1, h] of [[-107, -99, 46, 56, 5.5], [-84, -76, 88, 98, 4.5], [50, 61, 66, 76, 5.5], [4, 13, 156, 166, 4.5], [-99, -92, 4, 11, 4]] as const) {
    prism(box(u0, u1, v0, v1), roof, roof + h, brick, '#8f8d88', { wall });
    prism(box(u0 - .25, u1 + .25, v0 - .25, v1 + .25), roof + h, roof + h + .35, trim, trim);
  }
  for (const [u, v, w, d] of [[-93, 52, 7, 5], [16, 50, 8, 6]] as const) body.box(w, 6.5, d, u, roof + 3.25, v, '#2f3032');
  const unit = (u: number, v: number) => {
    body.box(3.4, 1.5, 2.4, u, roof + .75, v, '#b9bab5');
    for (const du of [-.85, .85]) body.box(1.1, .25, 1.1, u + du, roof + 1.62, v, '#55585a');
  };
  for (let v = 60; v <= 84; v += 6) for (const u of [-101, -94, -87]) unit(u, v);
  for (let v = 84; v <= 150; v += 7.5) for (const u of [14, 22]) unit(u, v);
  for (let v = 90; v <= 144; v += 18) for (const u of [38, 48]) unit(u, v);
  for (const [u, v0, v1] of [[-83, 56, 84], [30, 56, 152], [56, 84, 150]] as const) body.box(1.2, .8, v1 - v0, u, roof + .5, (v0 + v1) / 2, '#a7a9a5');
  const shades = ['#c85a3c', '#e8e2d2', '#3f8f96', '#e0b23c'];
  [[-72, 30], [-68, 33], [-64, 29], [48, 12], [53, 16], [48, 21], [-70, 12], [-65, 15]].forEach(([u, v], i) => {
    body.box(.14, 2.3, .14, u, roof + 1.15, v, steel);
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3, b = (k + 1) * Math.PI / 3;
      body.tri([u + 1.7 * Math.cos(a), roof + 2.2, v + 1.7 * Math.sin(a)], [u, roof + 3, v], [u + 1.7 * Math.cos(b), roof + 2.2, v + 1.7 * Math.sin(b)], shades[i % 4]);
    }
  });
}

/** The roof's brick parapet and pale coping, with the raised ends on the Ponce front. */
export function pcmParapet(shell: Shell, plan: P2[], roof: number, brick: string, trim: string) {
  const { body, paint } = shell;
  const wall = surfaces.brick({ colour: 'deepRed' }), stone = surfaces.limestone({ colour: 'warm', course: .8 });
  const run = (a: P2, b: P2, lo: number, hi: number, colour: string) =>
    body.quad([a[0], lo, a[1]], [a[0], hi, a[1]], [b[0], hi, b[1]], [b[0], lo, b[1]], colour);
  plan.forEach((a, i) => {
    const b = plan[(i + 1) % plan.length];
    paint(wall, () => run(a, b, roof, roof + 1, brick));
    paint(stone, () => run(a, b, roof + 1, roof + 1.25, trim));
  });
  for (const [u0, u1] of [[-108, -90], [44, 62]] as const) {
    const at = (u: number): P2 => [u, 2.45];
    paint(wall, () => run(at(u0 + 2), at(u1 - 2), roof + 1, roof + 2.2, brick));
    paint(wall, () => run(at(u0 + 6), at(u1 - 6), roof + 2.2, roof + 3.1, brick));
    paint(stone, () => run(at(u0 + 6), at(u1 - 6), roof + 3.1, roof + 3.4, trim));
  }
}

/** The lawn in front of the entrance, between the mapped footways. */
export const PCM_LAWN = { u0: -46, u1: -28, v0: 124, v1: 168 };

/** The courtyard: the old shipping room under its lawn, its red banner, the two market entrances, the
 *  pergola terrace and the lawn with its strings. `at` samples the ground in this frame. */
export function pcmCourtyard(shell: Shell, ring: P2[], ground: number, brick: string,
  { bulbs, red }: { bulbs: Builder; red: Builder }, at: (u: number, v: number) => number) {
  const { body, lights, prism } = shell;
  const top = ground + 10;
  prism(wound(ring, 1), shell.base - 1.2, top, brick, lawn, { wall: surfaces.brick({ colour: 'deepRed' }) });
  const us = ring.map(p => p[0]), vs = ring.map(p => p[1]);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const mid = (v0 + v1) / 2, y = top + .1;
  const bends: P2[] = [[u0, mid + 3], [u0 + 12, mid - 1], [u0 + 25, mid + 2], [u0 + 38, mid - 3], [u1, mid]];
  for (let i = 1; i < bends.length; i++) {
    const [a, b] = [bends[i - 1], bends[i]];
    body.quad([a[0], y, a[1]], [a[0], y, a[1] + 1.4], [b[0], y, b[1] + 1.4], [b[0], y, b[1]], path);
  }
  // The painted band and the name on it, on the south front: the mapped edge, which is a little
  // skewed in this frame.
  const [west, east] = ring.map((a, i): [P2, P2] => [a, ring[(i + 1) % ring.length]])
    .reduce((best, edge) => edge[0][1] + edge[1][1] > best[0][1] + best[1][1] ? edge : best)
    .sort((a, b) => a[0] - b[0]);
  const wall = (u: number) => west[1] + (east[1] - west[1]) * (u - west[0]) / (east[0] - west[0]);
  const a = west[0] + 3, b = east[0] - 3, face = (u: number) => wall(u) + .14;
  const lo = top - 4.4, mid2 = top - 2.7, hi = top - 1, banner = '#b8272d';
  red.quad([a, lo, face(a)], [a, hi, face(a)], [b, hi, face(b)], [b, lo, face(b)], banner);
  // Its notched ends.
  for (const [end, out] of [[a, -2.2], [b, 2.2]] as const) for (const [y0, y1] of [[lo, mid2], [hi, mid2]])
    red.tri([end, y0, face(end)], [end, y1, face(end)], [end + out, y0, face(end + out)], banner);
  write(lights, 'PONCE CITY MARKET', a + 1.5, b - a - 3, top - 3.9, 2.4, u => wall(u) + .2, '#f6f1e4');
  // MARKET ENTRANCE either side: a dark fascia across each gap to the wings.
  for (const [g0, g1] of [[-72.5, west[0]], [east[0], 1.7]] as const) {
    if (g1 - g0 < 6) continue;
    const v = west[1] - 1, y = ground + 4.2;
    body.box(g1 - g0, 1.5, .5, (g0 + g1) / 2, y + .75, v, '#2b2a29');
    for (const u of [g0 + .3, g1 - .3]) body.box(.35, y - ground + 1, .35, u, (y + ground - 1) / 2, v, steel);
    write(bulbs, 'MARKET ENTRANCE', g0 + .7, g1 - g0 - 1.4, y + .3, .95, () => v + .3, '#d9ad52');
  }
  // Lit shopfronts under the band.
  litFacade(shell, 1926, 300, east, west, ground + .5, top - 5, 1, 4, .8, .9, ['#3a4248', '#444d53'], .8);
  // The terrace north of it: a deck one floor up, with its pergola.
  prism(box(u0, u1, 46, v0), ground - 1, ground + 4.6, '#a9a299', '#b9b1a4');
  for (let u = u0 + 1; u <= u1 - 1; u += 5.5) {
    for (const v of [63, 69]) body.box(.3, 3, .3, u, ground + 6.1, v, deck);
    body.box(.25, .25, 7, u, ground + 7.7, 66, deck);
  }
  for (const v of [63, 66, 69]) body.box(u1 - u0 - 2, .2, .25, (u0 + u1) / 2, ground + 7.9, v, deck);
  pcmLawn(shell, bulbs, at);
}

/** The lawn follows the ground in 2 m cells. Its strings cross it just clear of the grass and in the
 *  grass's own colour: by day they hardly show, at night they glow. Held at head height, the City's
 *  ink pass drew them as a black cage. */
function pcmLawn({ body }: Shell, bulbs: Builder, at: (u: number, v: number) => number) {
  const { u0, u1, v0, v1 } = PCM_LAWN, nu = Math.round((u1 - u0) / 2), nv = Math.round((v1 - v0) / 2);
  const du = (u1 - u0) / nu, dv = (v1 - v0) / nv;
  const p = (u: number, v: number) => [u, at(u, v) + .15, v];
  const middle = (u0 + u1) / 2;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const u = u0 + i * du, v = v0 + j * dv;
    body.quad(p(u, v), p(u, v + dv), p(u + du, v + dv), p(u + du, v), Math.abs(u + du / 2 - middle) < 1 ? '#8a8378' : '#6f7d4c');
  }
  const rows = 7, step = (v1 - v0 - 2) / (rows - 1);
  // In short pieces, so a string follows the ground the lawn follows.
  const run = (from: P2, to: P2) => {
    const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 2);
    for (let k = 0; k < n; k++) {
      const [a, b] = [k / n, (k + 1) / n].map((t): P3 => {
        const u = from[0] + (to[0] - from[0]) * t, v = from[1] + (to[1] - from[1]) * t;
        return [u, at(u, v) + .4, v];
      });
      strand(bulbs, a, b, [0, 1, 0], .42, '#78824f');
    }
  };
  for (let i = 0; i < rows - 1; i++) {
    const near = v0 + 1 + i * step, far = near + step;
    run([u0 + .5, near], [u1 - .5, far]);
    run([u1 - .5, near], [u0 + .5, far]);
  }
  for (let i = 0; i < rows; i++) run([u0 + .5, v0 + 1 + i * step], [u1 - .5, v0 + 1 + i * step]);
}
