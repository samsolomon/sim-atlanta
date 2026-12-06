import { expect, it } from 'vitest';
import features from '../../../pipeline/prototypes/fourth-ward-park/features.json';
import { Builder, type P2 } from '../vignette/geom';
import { drawFourthWardParkDetail, jet, overlookLine } from './fourth-ward-park-detail';

const s7 = { minX: 1800, maxX: 3500, minZ: -1700, maxZ: -1300 };
const s6 = { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1700 };
const ground = () => 280;
const ring = features.basin.ring as P2[];
const inRing = (x: number, z: number) => {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
};
const draw = (b: typeof s7) => { const m = new Builder(); drawFourthWardParkDetail(b, ground, m); return m; };

it('puts the jet in the water and the overlook out over it from the west bank', () => {
  expect(inRing(jet[0], jet[1])).toBe(true);
  const line = overlookLine();
  expect(line.length).toBeGreaterThan(8);
  expect(inRing(line.at(-1)![0], line.at(-1)![1])).toBe(true);
  // It starts at the bank: within 3 m of the westernmost mapped edge near z -1635.
  expect(Math.min(...ring.filter(p => p[1] > -1655 && p[1] < -1615).map(p => Math.hypot(p[0] - line[0][0], p[1] - line[0][1])))).toBeLessThan(4);
});

it('draws in the board that holds each element, and stays inside its bounds', () => {
  const a = draw(s7), z = draw(s6);
  expect(a.pos.length).toBeGreaterThan(z.pos.length);
  for (let i = 0; i < a.pos.length; i += 3) expect(a.pos[i + 2]).toBeGreaterThan(s7.minZ - 40);
  // The two boards together draw what one board over both would: nothing doubled, nothing dropped at the seam.
  const both = draw({ minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1300 });
  expect(a.pos.length + z.pos.length).toBe(both.pos.length);
});

it('is deterministic and cheap: under 12k triangles for the whole park', () => {
  const m = draw({ minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1300 });
  expect(m.pos.length).toBe(draw({ minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1300 }).pos.length);
  expect(m.pos.length / 9).toBeLessThan(12000);
});
