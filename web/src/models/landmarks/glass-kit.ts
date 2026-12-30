// @lab-models
import { surfaces } from '../../materials/library';
import type { P2 } from '../../vignette/geom';
import { faceAt, farTower, patch, rectangle, turned, type Tower } from './tower-kit';

/** A rectangle from (u0, v0) to (u1, v1) metres in a building's own axes, turned into east and south. */
export const block = (turn: number, u0: number, v0: number, u1: number, v1: number): P2[] => turned(rectangle(u0, v0, u1, v1), turn);

/** A `w` by `d` metre rectangle centred on (x, z) and turned `turn` degrees about its own centre. */
export const placed = (x: number, z: number, w: number, d: number, turn: number): P2[] =>
  turned(rectangle(-w / 2, -d / 2, w / 2, d / 2), turn).map(([px, pz]) => [px + x, pz + z]);

/** The shared far box, turned like its building and centred on (x, z). */
export function farBlock(name: string, color: string, w: number, d: number, h: number, turn: number, x = 0, z = 0) {
  const group = farTower(name, color, w, d, h);
  group.rotation.y = -turn * Math.PI / 180;
  group.position.set(x, 0, z);
  return group;
}

/** Curtain wall from the material library (mullions and floor bands, no texture, no triangles). */
export function glassPrism(t: Tower, plan: P2[], lo: number, hi: number, colour: string, roof: string,
  mullion: number, floor: number) {
  // The library keeps the vertex colour as the mean, so each building gives its own reflected tone.
  t.paint(surfaces.curtainGlass({ mullion, floor }), () => t.prism(plan, lo, hi, colour, colour));
  t.prism(plan, hi, hi + .35, roof, roof);
}

/** Windows of a punched-window wall: `cols` by `rows` dark panes, some of them lit. */
export function windows(t: Tower, face: [P2, P2], lo: number, hi: number, cols: number, rows: number, wide: number, tall: number,
  color: string, occupancy: number, out = .06) {
  const floor = (hi - lo) / rows;
  for (let row = 0; row < rows; row++) {
    const y = lo + floor * (row + (1 - tall) / 2);
    for (let col = 0; col < cols; col++) {
      patch(t, face, (col + (1 - wide) / 2) / cols, (col + (1 + wide) / 2) / cols, y, y + floor * tall, out, color, t.random() < occupancy);
    }
  }
}

/** A point on a face, for hand-built quads. */
export { faceAt };
