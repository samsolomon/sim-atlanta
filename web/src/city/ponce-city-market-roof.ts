// Ponce City Market, step 2: the rooftop sign, Skyline Park, the parapets and the courtyard. Plan
// numbers are metres in the model's frame (u along the Ponce facade, v toward North Avenue). Roof
// positions come from aerial imagery corrected for its lean (0.25 m east and 0.14 m north a metre of
// height); heights are estimates. Sources are in docs/landmarks/ponce-city-market.md.
import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { landmarkShell } from './landmark-shell';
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
  write(sign, 'PONCE CITY MARKET', u0, width, foot, height, () => v, colour);
  write(body, 'PONCE CITY MARKET', u0, width, foot, height, () => v - .3, '#37302d');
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

/** Skyline Park and the roof's tents and terraces, as plain massing; string lights go into `lights`. */
export function pcmRooftop(shell: Shell, roof: number) {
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
  prism(box(18, 44.4, 22, 32.2), roof, roof + 3.6, '#e4e1d9', white);
  // Plant by the sign's west end and on the wings.
  for (const [u, v] of [[-90, 39], [-82, 39], [40, 100], [20, 140]] as const) body.box(4, 1.6, 3, u, roof + .8, v, '#a3a29d');
  // String lights: warm points over the golf lawn's edges and along the walk.
  const bulb = (u: number, v: number) => lights.box(.45, .45, .45, u, roof + 3.2, v, '#d9c9a0');
  for (let u = -57; u <= -11; u += 3.8) { bulb(u, 11); bulb(u, 29.5); }
  for (let u = -94; u <= -78; u += 3.2) bulb(u, 33);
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

/** The courtyard: the old shipping room under its lawn, its painted front, and the pergola terrace. */
export function pcmCourtyard(shell: Shell, ring: P2[], ground: number, brick: string) {
  const { body, prism } = shell;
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
  const a = west[0] + 1, b = east[0] - 1, face = (u: number) => wall(u) + .08;
  body.quad([a, top - 4.3, face(a)], [a, top - 1.1, face(a)], [b, top - 1.1, face(b)], [b, top - 4.3, face(b)], '#96503f');
  write(body, 'PONCE CITY MARKET', a + 2, b - a - 4, top - 3.9, 2.4, u => wall(u) + .13, '#efeade');
  // Lit shopfronts under the band.
  litFacade(shell, 1926, 300, east, west, ground + .5, top - 5, 1, 4, .8, .9, ['#3a4248', '#444d53'], .8);
  // The terrace north of it: a deck one floor up, with its pergola.
  prism(box(u0, u1, 46, v0), ground - 1, ground + 4.6, '#a9a299', '#b9b1a4');
  for (let u = u0 + 1; u <= u1 - 1; u += 5.5) {
    for (const v of [63, 69]) body.box(.3, 3, .3, u, ground + 6.1, v, deck);
    body.box(.25, .25, 7, u, ground + 7.7, 66, deck);
  }
  for (const v of [63, 66, 69]) body.box(u1 - u0 - 2, .2, .25, (u0 + u1) / 2, ground + 7.9, v, deck);
}
