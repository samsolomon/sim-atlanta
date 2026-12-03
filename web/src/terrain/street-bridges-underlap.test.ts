import { describe, expect, it } from 'vitest';
import survey from '../../../pipeline/prototypes/connector-footprint/street-bridges.json';
import { paintStreetBridgeApproaches, UNDERLAP_M } from './street-bridges';
import type { TerrainCity } from './transport-data';

/** The paint calls for one deck, as filled polygons. */
function fills(name: string) {
  const deck = survey.find((d) => d.name === name)!;
  const xs = deck.rows.flatMap((r) => [r[0], r[3]]), zs = deck.rows.flatMap((r) => [r[1], r[4]]);
  const city = {
    bounds: { minX: Math.min(...xs) - 30, maxX: Math.max(...xs) + 30, minZ: Math.min(...zs) - 30, maxZ: Math.max(...zs) + 30 },
    terrainTransport: { roads: deck.roads.map((pts) => ({ kind: 'bridge', cls: 'secondary', pts })), rail: [] },
  } as unknown as TerrainCity;
  const out: number[][][] = [];
  let path: number[][] = [];
  const ctx = {
    beginPath() { path = []; }, moveTo(x: number, z: number) { path.push([x, z]); }, lineTo(x: number, z: number) { path.push([x, z]); },
    fill() { out.push(path); }, stroke() {}, setLineDash() {},
  } as unknown as CanvasRenderingContext2D;
  paintStreetBridgeApproaches(ctx, city);
  return { deck, out };
}

/** Whether (x, z) lies inside a filled polygon. */
function inside([x, z]: number[], ring: number[][]) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
  }
  return hit;
}

/** Points `m` metres past the deck row, in line with the approach: the road centre and the middle of
 * each footway. */
function past(deck: (typeof survey)[number], end: number, m: number) {
  const { centre: [near, away], walks } = deck.approaches[end];
  const len = Math.hypot(near[0] - away[0], near[1] - away[1]);
  const shift = ([x, z]: number[]) => [x + ((near[0] - away[0]) / len) * m, z + ((near[1] - away[1]) / len) * m];
  const mid = ([a, b]: number[][]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return [near, mid(walks[0]), mid(walks[1])].map(shift);
}

describe('approach paint under the deck', () => {
  for (const [name, end] of [['Hill Street Southeast', 0], ['Capitol Avenue Southeast', 1]] as const) {
    it(`${name} paints the road and both footways past its row`, () => {
      const { deck, out } = fills(name);
      for (const point of past(deck, end, UNDERLAP_M - 0.2)) expect(out.some((ring) => inside(point, ring))).toBe(true);
    });
    it(`${name} leaves its other end alone`, () => {
      const { deck, out } = fills(name);
      // Road centre only: at some other ends the first two footway pieces aren't one per side.
      const [centre] = past(deck, 1 - end, UNDERLAP_M - 0.2);
      expect(out.some((ring) => inside(centre, ring))).toBe(false);
    });
  }
});
