import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { GroundGrid } from '../../terrain/grid';
import { GroundSurface } from '../../terrain/surface';
import { norcrossNorthRails } from '../norcross-north-study';
import { datum } from './station-kit';
import { Builder } from '../../vignette/geom';
import { drawBuckheadNsFar, drawBuckheadNsLine, nsFarSections, nsRoute } from './buckhead-ns-line';

it('carries the two mapped mains from R16 to the east plane at a steady grade', () => {
  expect(nsRoute.map(route => route.points[0].slice(0, 2))).toEqual([[1395.94, -6500], [1391.18, -6500]]);
  for (const { points } of nsRoute) {
    expect(points.at(-1)![0]).toBe(3500);
    for (let i = 1; i < points.length; i++) {
      const [x,z,y] = points[i - 1], [u,v,h] = points[i];
      expect(v).toBeLessThan(z);
      expect(Math.abs(h-y)/Math.hypot(u-x,v-z)).toBeLessThan(.0241);
    }
  }
});

it('meets both archived High R16 railheads within 5 mm at the south cut', () => {
  const dir = resolve(__dirname, '../../../../pipeline/prototypes/square-board/r16');
  const grid = new GroundGrid(JSON.parse(readFileSync(resolve(dir, 'ground.json'), 'utf8')),
    Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
  const surface = new GroundSurface(grid, 'high');
  const r16 = norcrossNorthRails((x, z) => surface.sampleScene(x, z), datum);
  try {
    // The R16 profiles clamp to their last ring. The rails sit 20 cm above ballast.
    for (const [side, profile] of [r16.passengerRailhead, r16.freightRailhead].entries()) {
      const bed = nsRoute[side].points[0][2];
      expect(Math.abs(bed + .20 - datum - profile(Infinity))).toBeLessThanOrEqual(.005);
    }
  } finally {
    r16.mesh.geometry.dispose();
    r16.mesh.material.dispose();
  }
});

it('fits the approved Low corridor charge and leaves both board seams open', () => {
  const body = new Builder();
  drawBuckheadNsFar(body);
  expect(body.pos.length / 9).toBe(290);
  expect(body.pos.filter((_, i) => i % 3 === 0)).toContain(3500);
  expect(nsFarSections().at(-1)![1]).toBeCloseTo(-10396.814, 4);
});

it('submits the High route inside the geometry allowance', () => {
  const body = new Builder();
  drawBuckheadNsLine(body, () => null, () => false);
  expect(body.pos.length / 9).toBeLessThanOrEqual(9000);
  expect(body.pos.every(Number.isFinite)).toBe(true);
  expect(body.pos.filter((_, i) => i % 3 === 0)).toContain(3500);
});

it('keeps the Low GA 400 deck in ballast colour above the unpainted road', () => {
  const body = new Builder(), atlas = new Builder();
  const decks: string[] = [];
  body.quad = (a, b, c, d, colour) => {
    if ([a, b, c, d].every(p => p[2] < -9800 && p[2] > -9860)) decks.push(String(colour));
  };
  drawBuckheadNsFar(body, atlas);
  expect(decks).toContain('#807a70');
  expect(atlas.pos.length).toBeGreaterThan(0);
  expect(atlas.pos.some((z, i) => i % 3 === 2 && z < -9800 && z > -9860)).toBe(false);
});
