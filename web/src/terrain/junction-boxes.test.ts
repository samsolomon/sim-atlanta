import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { JUNCTIONS, junctionBox, paintJunctionBoxes } from './junction-boxes';
import type { TerrainCity } from './transport-data';

it('makes a junction box the overlap of two crossing carriageways', () => {
  // A 10 m street crossing an 8 m ramp square on: the box is about 8 m by 10 m, plus 0.5 m each way.
  const box = junctionBox([0, 0], { dir: [1, 0], half: 5 }, { dir: [0, 1], half: 4 })!;
  const xs = box.map(p => p[0]), zs = box.map(p => p[1]);
  expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(9, 5);
  expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(11, 5);
  // At a skew the box stretches along each road by 1/sin of the angle.
  const skew = junctionBox([0, 0], { dir: [1, 0], half: 5 }, { dir: [Math.SQRT1_2, Math.SQRT1_2], half: 4 })!;
  expect(Math.hypot(skew[0][0] - skew[3][0], skew[0][1] - skew[3][1])).toBeCloseTo(2 * (4 / Math.SQRT1_2 + 0.5), 5);
  // Near-parallel ways are not a junction.
  expect(junctionBox([0, 0], { dir: [1, 0], half: 5 }, { dir: [1, 0.1], half: 4 })).toBeNull();
});

// The fourth row 1 ramp end, on Shirley Clarke Franklin Boulevard (-169.8,1485.8), joins along the
// street rather than across it, so it has no box.
it('boxes the row 1 ramps that end across a street', () => {
  const city: TerrainCity = JSON.parse(readFileSync(new URL('../../../pipeline/prototypes/square-board/summerhill-north/context.json', import.meta.url), 'utf8'));
  const row = JUNCTIONS.filter(([, z]) => z > 1100);
  expect(row).toHaveLength(3);
  for (const at of row) {
    let fills = 0;
    const ctx = { beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() { fills++; }, fillStyle: '' };
    paintJunctionBoxes(ctx as unknown as CanvasRenderingContext2D, city, [at]);
    expect(fills, at.join()).toBeGreaterThan(0);
  }
});

it("paints Hill Street's junction with the south band's ramp, north of the seam", async () => {
  const { JUNCTIONS } = await import('./junction-boxes');
  expect(JUNCTIONS.some(([x, z]) => Math.hypot(x - 1134.98, z - 1088.49) < .5)).toBe(true);
});
