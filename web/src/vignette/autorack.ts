import type { Builder } from './geom';

/**
 * Enclosed bi-level autorack. Envelope from Greenbrier's Multi-Max: 93 ft 10 in over couplers,
 * 89 ft 9.5 in inside, 19 ft extreme height (Plate J), 10 ft 8.4 in extreme width. Truck centres
 * (64 ft) follow Greenbrier's Auto-Max deck-conversion sheet, a different car; screen pattern,
 * roof arch and end doors are estimated from photographs. No lettering or reporting marks.
 */
export const AUTORACK_LENGTH = 28.6;
export const AUTORACK_TRUCKS = 19.51;
const IN_L = 27.36, W = 3.1, DECK = 1.54, EAVE = 5.25, TOP = 5.79;

export interface AutorackPanelTag { start: number; end: number; slot: -1 | -2; shade: 1 }

export function autorackBody(b: Builder, low: boolean) {
  const sill = '#514a43', panel = '#b1b3b2', screen = '#949695', rib = '#777976';
  const roof = '#aaaead', door = '#55504d';
  const half = IN_L / 2, x = W / 2 + 0.03;
  b.box(W, .2, IN_L, 0, DECK - .1, 0, sill);
  // Use the same closed end rings on both tiers, including the ridge.
  const ends = [-half, half].map(z => [
    [-x, DECK, z], [x, DECK, z], [x, EAVE, z], [0, TOP, z], [-x, EAVE, z],
  ]);
  const [rear, front] = ends;
  // The roof and both gables reuse the same ridge and eave coordinates.
  for (const i of [0, 2, 3]) {
    b.quad(rear[i], rear[i + 1], front[i + 1], front[i], i === 0 ? sill : roof);
  }
  for (const [index, end] of ends.entries()) {
    const z = end[0][2];
    if (index === 0) b.tri(end[4], end[3], end[2], door);
    else b.tri(end[2], end[3], end[4], door);
    // Flush bands mark the centre closure and the two folding leaves.
    // All faces end at the same plane, including the gable above the doors.
    const edges = [-x, -1.085, -1.035, -.045, .045, 1.035, 1.085, x];
    if (index === 0) edges.reverse();
    for (let i = 1; i < edges.length; i++) {
      const l = edges[i-1], r = edges[i];
      b.quad([l, DECK, z], [r, DECK, z], [r, EAVE, z], [l, EAVE, z], i % 2 ? door : '#313030');
    }
  }

  const start = b.vertices;
  b.quad(rear[1], rear[2], front[2], front[1], panel);
  b.quad(rear[4], rear[0], front[0], front[4], panel);
  // Negative slots reuse the freight material's existing per-vertex paint mask.
  const finish = (): AutorackPanelTag => ({ start, end: b.vertices, slot: low ? -1 : -2, shade: 1 });
  if (low) return finish();

  for (const side of [-1, 1]) {
    for (const [y0, y1] of [[DECK + .45, DECK + 1.55], [DECK + 2.05, EAVE - .35]]) {
      b.box(.025, y1 - y0, IN_L - .6, side * (x + .014), (y0 + y1) / 2, 0, screen);
    }
    for (let i = 0; i <= 22; i++) {
      b.box(.04, EAVE - DECK - .1, .105, side * (x + .029), (EAVE + DECK) / 2,
        -half + .2 + i * (IN_L - .4) / 22, rib);
    }
  }
  return finish();
}
