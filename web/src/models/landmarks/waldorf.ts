import type { P2 } from '../../vignette/geom';
import { PALETTE, surfaces } from '../../materials';
import {
  balconies, bands, chamfered, edges, faceAt, farTower, finishTower, lit, patch, span, strips, taper, towerShell, type Tower,
} from './tower-kit';

// Waldorf Astoria Atlanta Buckhead, 3376 Peachtree (2008, Robert A.M. Stern). Metres east and
// south of the tower centre. 176.8 m is CTBUH's published height for 42 floors. Tier heights and
// widths are scaled by eye from the photographs in docs/handoffs/sonnet-towers.md.
export const WALDORF_HEIGHT = 176.8;
const stone = PALETTE.limestone.warm;
const trim = '#e9e3d5';
const glass = '#647888';
const gold = '#c5a555';

const PODIUM = 13;
const LOBBY = 21;
/** [base, top, width east–west, depth north–south, corner cut]. */
const TIERS = [
  [LOBBY, 58, 34, 32, 8],
  [58, 124, 31, 29, 7.5],
  [124, 152, 27.5, 26, 7],
  [152, 170, 24, 22.5, 6],
] as const;

// Hotel wings round the tower, simplified from the OpenStreetMap outline (way 268014809).
export const WALDORF_WINGS: P2[] = [[-21, -30], [8, -30], [30, 12], [8, 35], [-8, 35], [-27, 3]];

function tier(t: Tower, low: boolean, lo: number, hi: number, w: number, d: number, c: number) {
  const plan = chamfered(w, d, c);
  t.prism(plan, lo, hi, stone, '#9d978a', low ? {} : { wall: surfaces.limestone({ colour: 'warm', course: 1.4 }) });
  const floor = 4.05, rows = Math.max(1, Math.round((hi - lo) / floor));
  for (const face of edges(plan)) {
    const cols = Math.max(2, Math.round(span(face) / (low ? 4.4 : 2.7)));
    strips(t, face, lo + .9, hi - .9, cols, .48, glass);
    lit(t, face, lo, hi, cols, low ? Math.ceil(rows / 2) : rows, .46, glass, low ? .13 : .24);
  }
  // Floor lines in the wall stone cut the strips into punched windows.
  bands(t, plan, lo + floor, hi - 1.5, (hi - lo) / rows * (low ? 2 : 1), low ? 1.5 : 1.25, stone);
  // A pale cornice finishes each setback.
  bands(t, plan, hi - 1.1, hi, 2, 1.1, trim, .28);
}

export function createWaldorf(low: boolean) {
  const t = towerShell('lab:waldorf', 'Waldorf Astoria Atlanta Buckhead', WALDORF_WINGS, 3376);
  const { prism } = t;
  prism(WALDORF_WINGS, -.5, PODIUM, stone, '#8e8a80', low ? {} : { wall: surfaces.limestone({ colour: 'warm' }) });
  for (const face of edges(WALDORF_WINGS)) {
    const cols = Math.max(2, Math.round(span(face) / (low ? 10 : 4)));
    strips(t, face, 1.2, PODIUM - 1.8, cols, .46, glass);
    lit(t, face, .5, PODIUM - 1.6, cols, low ? 1 : 3, .46, glass, .45);
  }
  bands(t, WALDORF_WINGS, 5, PODIUM - 2, low ? 8 : 3.8, 1, stone);
  bands(t, WALDORF_WINGS, PODIUM - 1, PODIUM, 2, 1, trim, .3);

  // The taller central house under the shaft, above the lower wings.
  const house = chamfered(40, 38, 10);
  prism(house, PODIUM, LOBBY, stone, '#6f7072');
  for (const face of edges(house)) strips(t, face, PODIUM + .8, LOBBY - .9, Math.max(2, Math.round(span(face) / 5)), .5, glass);
  bands(t, house, LOBBY - .9, LOBBY, 2, .9, trim, .3);

  for (const [lo, hi, w, d, c] of TIERS) tier(t, low, lo, hi, w, d, c);
  // Stacked glass bays on the west front, where the photographs show dark projecting windows.
  const front = (w: number, d: number, c: number) => edges(chamfered(w, d, c))[6];
  for (const [lo, hi, w, d, c] of [[96, 118, 31, 29, 7.5], [146, 164, 24, 22.5, 6]] as const) {
    const face = front(w, d, c);
    for (const s of [.42, .58]) patch(t, face, s - .08, s + .08, lo, hi, .9, '#3f505d');
    patch(t, face, .34, .66, hi, hi + .7, 1, trim);
    balconies(t, face, .34, .66, lo, hi, low ? 8.1 : 4.05, 1, trim);
  }
  // Recessed balcony stacks on the south-west chamfer.
  balconies(t, edges(chamfered(27.5, 26, 7))[5], .12, .88, 126, 150, low ? 8 : 4, .85, trim);
  balconies(t, edges(chamfered(31, 29, 7.5))[5], .12, .88, 62, 92, low ? 10 : 4, .85, trim);

  // The gold crown: a shallow sloped cap stepped back from the top floor.
  const crown = chamfered(21, 19.5, 5.5);
  taper(t, crown, chamfered(19.5, 18, 5.1), 170, 175.4, gold);
  taper(t, chamfered(19.5, 18, 5.1), chamfered(17, 15.6, 4.4), 175.4, WALDORF_HEIGHT, '#d6bc74', '#8d8772');
  for (const face of edges(crown)) {
    // Lit slots: the crown glows softly after dark, as the dusk photograph shows.
    const slots = low ? 1 : 3;
    for (let i = 0; i < slots; i++) patch(t, face, (i + .35) / slots, (i + .65) / slots, 171, 174.6, .12, '#9a8140', true);
  }

  // The porte-cochère's fan canopy springs from the west wall, over the entrance doors.
  const door = edges(WALDORF_WINGS)[5];
  const hub = faceAt(door, .5, 6.2), ahead = faceAt(door, .5, 6.2, 1);
  const outward = Math.atan2(ahead[2] - hub[2], ahead[0] - hub[0]);
  const ribs = low ? 5 : 9;
  for (let i = 0; i < ribs; i++) {
    const a = outward + Math.PI * (-.38 + .76 * i / ribs), b = outward + Math.PI * (-.38 + .76 * (i + .8) / ribs);
    const tip = (angle: number) => [hub[0] + Math.cos(angle) * 9, 7.4, hub[2] + Math.sin(angle) * 9];
    t.body.tri(hub, tip(b), tip(a), '#b8bec0');
  }
  t.lights.quad(faceAt(door, .42, .2, .12), faceAt(door, .42, 4.8, .12), faceAt(door, .58, 4.8, .12), faceAt(door, .58, .2, .12), '#6d5b45');
  return finishTower(t, '#f7d7a2', .7);
}

export const waldorfFar = () => farTower('Waldorf Astoria Atlanta Buckhead', PALETTE.limestone.warm, 29, 27, WALDORF_HEIGHT);
