import { surfaces } from '../../materials/library';
import type { P2 } from '../../vignette/geom';
import { block, farBlock, placed, windows } from './glass-kit';
import { edges, faceAt, finishTower, patch, rectangle, span, towerShell, turned, type Tower } from './tower-kit';

// InterContinental Buckhead, 3315 Peachtree Road (2004). The guest tower runs north-north-east beside
// Peachtree with the low ballroom wings south and east of it. Metres east and south of the tower's
// centre; 81.5 m is the Overture height (84fbc1e8). Plan sizes are read from Esri aerial imagery.
export const INTERCONTINENTAL_HEIGHT = 81.5;
const TURN = 17, BASE = 12, ENDS = 77;
const stone = '#d9ccb4', trim = '#e9e0cc', glass = '#4a5d6c', roof = '#8f9092', drum = '#cbbfa8', awning = '#a8433a', glow = '#ffe3b0';
const wall = () => surfaces.precast({ width: 3, height: 3.3 });

/** A punched-window wall of the tower; `lines` adds the lit ledges the end bays show at night. */
function front(t: Tower, face: [P2, P2], lo: number, hi: number, cols: number, low: boolean, wide: number) {
  windows(t, face, lo, hi, cols, low ? 9 : 19, wide, low ? .5 : .68, glass, .16);
}

export function createInterContinental(low: boolean) {
  const centre = block(TURN, -9, -19, 9, 19), north = block(TURN, -10.5, -33, 10.5, -19), south = block(TURN, -10.5, 19, 10.5, 33);
  const t = towerShell('lab:intercontinental', 'InterContinental Buckhead', block(TURN, -11, -33, 11, 33), 3315);
  const prism = (plan: P2[], lo: number, hi: number, colour = stone, top = roof) =>
    t.prism(plan, lo, hi, colour, top, { wall: wall() });
  // Three-storey base, then two projecting end bays either side of a slightly lower-set middle.
  prism(block(TURN, -13, -34, 11, 34), -.5, BASE, trim);
  prism(north, BASE, ENDS);
  prism(south, BASE, ENDS);
  prism(centre, BASE, INTERCONTINENTAL_HEIGHT - 1);
  for (const [plan, top] of [[north, ENDS], [south, ENDS], [centre, INTERCONTINENTAL_HEIGHT - 1]] as [P2[], number][]) {
    const faces = edges(plan);
    for (const face of faces) {
      const middle = plan === centre;
      if (middle && span(face) < 25) continue; // the middle's ends are hidden inside the end bays
      front(t, face, BASE + 1, top - 2.5, middle ? (low ? 6 : 12) : span(face) > 17 ? (low ? 2 : 4) : (low ? 2 : 3), low, middle ? .62 : .48);
      // The crown's lit cornice.
      patch(t, face, 0, 1, top - .2, top + .8, .35, trim, true);
    }
  }
  prism(block(TURN, -7, -16, 7, 16), INTERCONTINENTAL_HEIGHT - 1, INTERCONTINENTAL_HEIGHT);
  // Upright lamps on the middle crown, and short lit ledges up the end bays' outer corners.
  const crown = edges(centre)[3], crownBack = edges(centre)[1];
  for (const face of [crown, crownBack]) {
    const count = low ? 6 : 11;
    for (let i = 0; i < count; i++) {
      const s = (i + .5) / count;
      patch(t, face, s - .007, s + .007, ENDS - 8, INTERCONTINENTAL_HEIGHT - 2, .2, glow, true);
    }
  }
  for (const plan of [north, south]) {
    for (const face of [edges(plan)[3], edges(plan)[1]]) {
      for (let y = BASE + 5; y < ENDS - 2; y += low ? 10 : 3.4) patch(t, face, .02, .16, y, y + .35, .3, glow, true);
    }
  }
  // Street front: tall lit shop windows and, at High, the red awnings on Peachtree.
  const street = turned(rectangle(-13, -34, 11, 34), TURN);
  const west = edges(street)[3];
  windows(t, west, .4, 5.2, low ? 8 : 18, 1, .66, .9, glass, .8, .12);
  if (!low) for (let i = 1; i < 17; i += 2) {
    t.body.quad(faceAt(west, i / 18, 4.2, 1.6), faceAt(west, i / 18, 5.6, .1), faceAt(west, (i + 1) / 18, 5.6, .1), faceAt(west, (i + 1) / 18, 4.2, 1.6), awning);
  }
  // South: the curved arrival wing, its porte-cochère and the small ballroom beyond.
  const arc = (r0: number, r1: number, a0: number, a1: number, steps: number): P2[][] => Array.from({ length: steps }, (_, i) => {
    const p = (r: number, k: number): P2 => {
      const a = (a0 + (a1 - a0) * k / steps) * Math.PI / 180;
      return [-27 + r * Math.cos(a), 54 + r * Math.sin(a)];
    };
    return [p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1)];
  });
  for (const piece of arc(19, 28, -55, 55, low ? 3 : 8)) {
    prism(piece, -.5, 11, drum);
    windows(t, [piece[3], piece[0]], .6, 8, low ? 1 : 2, 1, .8, .85, glass, .85, .1);
  }
  for (const piece of arc(5, 19, -50, 50, low ? 2 : 4)) t.prism(piece, 6.4, 7.2, '#3d3a37', '#57534d');
  prism(placed(5, 75, 32, 22, 30), -.5, 13, drum, '#d6d0c4');
  // East: the large ballroom block and the pool deck between it and the tower.
  prism(placed(63, 8, 34, 50, -28), -.5, 14, drum, '#d6d0c4');
  prism([[17, -26], [35, -21], [27, 6], [12, 4]], -.5, 6, drum, '#c9a98a');
  prism([[34, -22], [50, -18], [46, 14], [27, 6]], -.5, 5, drum);
  t.body.quad([24, 6.4, -21], [19, 6.4, -1], [24, 6.4, 0], [29, 6.4, -20], '#55b7c4');
  return finishTower(t, '#ffd28c', .85);
}

export const intercontinentalFar = () => farBlock('InterContinental Buckhead', stone, 22, 66, INTERCONTINENTAL_HEIGHT - 3, TURN);
