import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GroundGrid } from './grid';
import { createSurfaceTransport, LEVEL_NODES } from './transport';
import type { TerrainCity, TransportRun } from './transport-data';

const folder = new URL('../../../pipeline/prototypes/downtown-ground/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('ground.json', folder), 'utf8'));
const grid = new GroundGrid(manifest, new Uint8Array(readFileSync(new URL('ground.i16', folder))).buffer);
const zero = grid.manifest.vertical.sceneZeroNavd88M;
const groundAt = (x: number, z: number) => {
  const value = grid.sample(x, z);
  return value === null ? null : value - zero;
};
const build = (roads: TransportRun[], rail: TransportRun[] = []) => createSurfaceTransport(
  { bounds: manifest.bounds, roads: [], rail: [], buildings: [], terrainTransport: { version: 1, roads, rail } } as TerrainCity,
  grid, groundAt);

it('carries a deck over the railway without a dip between the tracks', () => {
  // MLK Jr Drive's span over the cut at State Farm Drive, with two tracks under it.
  const road: TransportRun = { cls: 'secondary', kind: 'bridge', pts: [[-647, -71], [-536, -71], [-490, -67], [-420, -41]] };
  const rail = [-600, -520].map((x): TransportRun => ({ cls: 'standard_gauge', kind: 'ground', pts: [[x, -130], [x, 0]] }));
  const t = build([road], rail);
  const at = (x: number) => t.deckAt(x, -71, road)!;
  const west = at(-600), east = at(-536), between = at(-560);
  expect(between).toBeGreaterThanOrEqual(west + (east - west) * 40 / 64 - .05);
  t.dispose();
});

it('brings the decks meeting at a level node to one height', () => {
  const node = LEVEL_NODES[0];
  const roads = [
    [[-571.5, 42.6], node], [node, [-390.2, 159.1]], [[-419.6, -40.9], node],
  ].map((pts): TransportRun => ({ cls: 'secondary', kind: 'bridge', pts: pts as [number, number][] }));
  const t = build(roads);
  const heights = roads.map(run => {
    const [p, q] = run.pts[0] === node ? [node, run.pts[1]] : [node, run.pts[0]];
    const f = .05 / Math.hypot(q[0] - p[0], q[1] - p[1]);
    return t.deckAt(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, run)!;
  });
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(.1);
  t.dispose();
});
