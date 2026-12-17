import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding } from '../vignette/world';

import { breweryOutdoors } from './new-realm-terrace';

export const breweryId = 'osm:way:961282227';
export const breweryPorch = {
  // Four corners of the 2.25 m entrance recess. Cut only earth above the slab.
  ring: [[2725.23, -1679.23], [2734.7, -1667.7], [2736.44, -1669.13], [2726.97, -1680.66]] as P2[],
  floor: () => -32.63,
};
export const warehouseId = 'osm:way:211747264';

// The venue crosses this one warehouse edge. Keep the original footprint for
// footing, tree clearance and building classification. Only the drawn mass changes.
export function breweryBuildings(buildings: VBuilding[]): VBuilding[] {
  const brewery = buildings.find(b => b.id === breweryId);
  const warehouse = buildings.find(b => b.id === warehouseId);
  if (!brewery || !warehouse?.h) return buildings;
  const outer = warehouse.rings[0];
  const edge = outer.findIndex(([x, z], i) => x === 2714.95 && z === -1693.15 && outer[(i + 1) % outer.length][0] === 2738.08);
  if (edge < 0) return buildings;
  // Exact intersections of that edge with the two long sides of the named bay.
  const notch: P2[] = [[2726.22447428, -1680.04762781], [2746.88, -1697.03], [2756.36, -1685.51], [2735.95882618, -1668.73507360]];
  const ring = [...outer.slice(0, edge + 1), ...notch, ...outer.slice(edge + 1)];
  return buildings.map(b => b === warehouse
    ? { ...b, parts: [{ id: 'podium', rings: [ring], h: warehouse.h!, tier: 'inferred' }] }
    : b === brewery ? { ...b, h: 8, floorY: warehouse.floorY } : b);
}

const cream = surfaces.brick({ colour: 'painted' }).colour;
const slab = surfaces.precast().colour;
const timber = surfaces.shingle({ colour: 'cedar' }).colour;
const iron = '#454342';
const glass = surfaces.curtainGlass({ tint: 'bronze' }).colour;
const glyphs: Record<string, string[]> = {
  N: ['1001', '1101', '1011', '1001', '1001'], E: ['111', '100', '110', '100', '111'],
  W: ['10001', '10001', '10101', '10101', '01010'], R: ['1110', '1001', '1110', '1010', '1001'],
  A: ['0110', '1001', '1111', '1001', '1001'], L: ['100', '100', '100', '100', '111'],
  M: ['10001', '11011', '10101', '10001', '10001'],
};

// u runs across the trail frontage, v back into Common Ground. Wall and
// luminous faces both append to the row's existing building shader.
export const breweryFinish: BuildingFinish = {
  wall: cream, roof: slab, parapet: 0,
  snowFrom: roof => roof, // Include the projecting timber canopy drawn with the walls.
  dressRoof() { }, // the pavilion below supplies its own metal roof
  drawRing(body, ring, _hole, base, roof, lamps, wash = body) {
    const front = ring.reduce((a, b) => a[0] < b[0] ? a : b);
    const axis = [9.47, 11.53], len = Math.hypot(...axis);
    const p = (u: number, y: number, v: number) => [
      front[0] + (axis[0] * u + axis[1] * v) / len, y, front[1] + (axis[1] * u - axis[0] * v) / len,
    ];
    function box(u: number, v: number, w: number, d: number, lo: number, hi: number, color: string, batch: Builder = body) {
      const a = p(u, lo, v), b = p(u + w, lo, v), c = p(u + w, lo, v + d), e = p(u, lo, v + d);
      const A = p(u, hi, v), B = p(u + w, hi, v), C = p(u + w, hi, v + d), E = p(u, hi, v + d);
      batch.quad(a, b, B, A, color); batch.quad(b, c, C, B, color); batch.quad(c, e, E, C, color);
      batch.quad(e, a, A, E, color); batch.quad(A, B, C, E, color);
    }
    // The inset glazed doors sit behind three square portals. Clerestory
    // windows span their lintels below the timber-clad projecting sign.
    // On the S7 grid the trail threshold is 1.45 m above the shared foundation.
    const threshold = roof - 6.55;
    box(0, 2.2, len, 25.8, base - .7, roof - .12, cream);
    box(0, 0, len, 2.25, base - .6, threshold, slab);
    for (const u of [.2, 5, 9.8, 14.35]) box(u, 0, .4, 2.25, threshold, roof - .1, cream);
    for (const u of [.65, 5.45, 10.25]) {
      box(u, 2.09, 3.95, .12, threshold + .01, roof - 1.65, iron);
      for (const x of [u + .12, u + 2.04]) box(x, 2.04, 1.78, .06, threshold + .13, roof - 2, glass, lamps);
      box(u + 1.77, 1.98, .10, .08, threshold + .9, threshold + 1.42, slab);
      box(u + 2.09, 1.98, .10, .08, threshold + .9, threshold + 1.42, slab);
      // Tall upper sash faces the trail close to the leading edge of the porch.
      box(u, -.2, 3.95, .18, roof - 2.75, roof - 1.02, iron);
      for (let col = 0; col < 4; col++) for (let row = 0; row < 2; row++) {
        const x = u + .11 + col * .95, y = roof - 2.63 + row * .77;
        box(x, -.23, .83, .04, y, y + .64, '#e6ba84', wash);
      }
    }
    const nose = -2.9;
    box(-.12, nose, len + .24, 5.28, roof - 1.04, roof + .21, timber);
    wash.quad(p(-.12, roof - 1.04, nose), p(-.12, roof - 1.04, 2.38),
      p(len + .12, roof - 1.04, 2.38), p(len + .12, roof - 1.04, nose), '#ab8258');
    const boards = ['#98704c', '#a57a52', '#ad8059', '#936846'];
    for (let i = 0; i < 42; i++) {
      const u = -.1 + i * .36;
      box(u, nose - .035, .345, .055, roof - 1.02, roof + .19, boards[i % boards.length], wash);
    }
    for (let i = 0; i < 6; i++) {
      const u = i * 2.51;
      box(u, nose, 2.39, .83, roof + .21, roof + 1.39, '#4e514c');
      box(u + .08, nose + .11, 2.22, .61, roof + 1.38, roof + 1.62, '#697458');
    }
    for (const u of [.22, 5.02, 9.82, 14.37]) {
      lamps.quad(p(u + .1, threshold + 1.18, -.015), p(u + .28, threshold + 1.18, -.015),
        p(u + .37, roof - 2.83, -.015), p(u + .02, roof - 2.83, -.015), '#bf8f55');
    }
    let x = 1.1;
    for (const ch of 'NEW REALM') {
      if (ch === ' ') { x += .58; continue; }
      const rows = glyphs[ch];
      rows.forEach((row, j) => [...row].forEach((pixel, i) => {
        if (pixel === '1') {
          const u = x + i * .29, y = roof - .91 + (4 - j) * .16;
          wash.quad(p(u, y, nose - .047), p(u + .295, y, nose - .047), p(u + .295, y + .165, nose - .047), p(u, y + .165, nose - .047), '#fff7df');
        }
      }));
      x += (rows[0].length + 1) * .29;
    }
    breweryOutdoors(body, lamps, p, box, roof, timber, wash);
  },
};
