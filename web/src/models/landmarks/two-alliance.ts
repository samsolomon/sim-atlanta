// @lab-models
import type { P2 } from '../../vignette/geom';
import { block, farBlock, glassPrism } from './glass-kit';
import { edges, faceAt, finishTower, lit, patch, span, towerShell, type Tower } from './tower-kit';

// Two Alliance Center, 3560 Lenox Road (2009). Metres east and south of the centre of the Overture
// footprint (57fb2d5a), turned 24 degrees like its long side. Two glass slabs of different heights
// and a curved blade that rises up the north face between them. OpenStreetMap gives 117.6 m and
// 30 floors, taken as the taller roof; 125 m is taken as the blade tip. The rest is estimated.
export const TWO_ALLIANCE_HEIGHT = 125;
const TURN = -23.8, TALL = 117.6, SHORT = 107, FRONT = -18;
const SKY = '#88a9cf', roof = '#8d9599', dark = '#2c4359', blade = '#9dbbe0', rim = '#eef3f8', glow = SKY;

/** The blade's centre line: along the slabs (east positive) at height y, a parabola through three points. */
const BLADE: [number, number][] = [[0, 3], [62, -9], [TWO_ALLIANCE_HEIGHT, 9]];
function bladeAt(y: number) {
  return BLADE.reduce((sum, [yi, ui], i) =>
    sum + ui * BLADE.reduce((p, [yj], j) => (i === j ? p : p * (y - yj) / (yi - yj)), 1), 0);
}
const widthAt = (y: number) => y < 62 ? 5 + y / 62 * 2 : 7 - (y - 62) / (TWO_ALLIANCE_HEIGHT - 62) * 6.6;

function sail(t: Tower, segments: number) {
  const c = Math.cos(TURN * Math.PI / 180), s = Math.sin(TURN * Math.PI / 180);
  const at = (u: number, v: number, y: number) => [u * c - v * s, y, u * s + v * c];
  const out = FRONT - 1.6, back = FRONT - .2;
  for (let i = 0; i < segments; i++) {
    const lo = TWO_ALLIANCE_HEIGHT * i / segments, hi = TWO_ALLIANCE_HEIGHT * (i + 1) / segments;
    const a = bladeAt(lo), b = bladeAt(hi), wa = widthAt(lo) / 2, wb = widthAt(hi) / 2;
    // Front glass, back (seen above the lower roof), and the two edges: the west one is the white rim.
    t.body.quad(at(a + wa, out, lo), at(b + wb, out, hi), at(b - wb, out, hi), at(a - wa, out, lo), i % 2 ? blade : '#b4cdea');
    t.body.quad(at(a - wa, back, lo), at(b - wb, back, hi), at(b + wb, back, hi), at(a + wa, back, lo), blade);
    t.body.quad(at(a + wa, back, lo), at(b + wb, back, hi), at(b + wb, out, hi), at(a + wa, out, lo), dark);
    t.lights.quad(at(a - wa, out - .15, lo), at(b - wb, out - .15, hi), at(b - wb + .9, out - .15, hi), at(a - wa + .9, out - .15, lo), rim);
    t.body.quad(at(a - wa, out, lo), at(b - wb, out, hi), at(b - wb, back, hi), at(a - wa, back, lo), rim);
  }
}

export function createTwoAlliance(low: boolean) {
  const west = block(TURN, -32, FRONT, -1, 18), east = block(TURN, -1, FRONT, 33, 19);
  const t = towerShell('lab:two-alliance', 'Two Alliance Center', block(TURN, -32, FRONT, 33, 19), 3560);
  glassPrism(t, west, -.5, TALL, SKY, roof, 1.5, 3.9);
  glassPrism(t, east, -.5, SHORT, SKY, roof, 1.5, 3.9);
  // The roof-top plant behind the taller parapet.
  t.prism(block(TURN, -23, -4, -9, 10), TALL, TALL + 3.2, '#9fa7ab', roof);
  // Scattered lit office windows, on the same cells by day and night.
  for (const [plan, top] of [[west, TALL], [east, SHORT]] as [P2[], number][]) {
    for (const face of edges(plan)) {
      const cols = Math.round(span(face) / (low ? 6 : 3));
      lit(t, face, 8, top - 2, cols, low ? 13 : 27, low ? .5 : .7, glow, low ? .07 : .08);
    }
  }
  // A two-storey lit lobby along the front and a thin canopy over it.
  const front = edges(east)[0];
  patch(t, front, 0, 1, .2, 9, .12, '#66809c', true);
  t.prism(block(TURN, -8, FRONT - 7, 24, FRONT), 9.2, 9.8, '#c9d0d4', '#aab3b8');
  // Fine vertical fins on the front, High only: the reading that sets this tower apart close up.
  if (!low) for (const [face, top] of [[edges(west)[0], TALL], [front, SHORT]] as [[P2, P2], number][]) {
    for (let x = 3; x < span(face); x += 3) {
      const s = x / span(face);
      t.body.quad(faceAt(face, s - .12 / span(face), 10, .3), faceAt(face, s - .12 / span(face), top, .3),
        faceAt(face, s + .12 / span(face), top, .3), faceAt(face, s + .12 / span(face), 10, .3), dark);
    }
  }
  sail(t, low ? 10 : 30);
  return finishTower(t, '#f1ead9', .75);
}

export const twoAllianceFar = () => farBlock('Two Alliance Center', '#5f7f9f', 65, 37, TALL, TURN);
