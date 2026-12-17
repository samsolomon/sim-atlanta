import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { slab } from './slab';
import { GroundGrid } from './grid';
import { createSurfaceTransport, LEVEL_ARM, LEVEL_NODES, PINNED_JOINTS, VIADUCT_DECKS } from './transport';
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

it('ends the arm along the deck it joins: no two treads in one place, and none missing', () => {
  const node = LEVEL_NODES[0];
  const roads = [
    [[-571.53, 42.57], [-571.52, 42.58], [-494.76, 91.75], node],
    [node, [-390.16, 159.07]],
    [[-447.29, 3.97], [-468.45, 52.36], LEVEL_ARM.from, node],
  ].map((pts): TransportRun => ({ cls: 'secondary', kind: 'bridge', pts: pts as [number, number][] }));
  const t = build(roads), [west, east, arm] = roads;
  const through = (x: number, z: number) => t.deckAt(x, z, west) ?? t.deckAt(x, z, east);
  let doubled = 0;
  for (let z = 85; z <= 100; z += .5) for (let x = -492; x <= -474; x += .5)
    if (through(x, z) !== null && t.deckAt(x, z, arm) !== null) doubled++;
  expect(doubled).toBe(0);
  // A car on the arm's last metres rides whichever deck is there.
  const [fx, fz] = LEVEL_ARM.from, length = Math.hypot(node[0] - fx, node[1] - fz);
  for (let back = .25; back < length; back += .25) {
    const x = node[0] + (fx - node[0]) * back / length, z = node[1] + (fz - node[1]) * back / length;
    expect(t.deckAt(x, z, arm) ?? through(x, z), `${back} m back`).not.toBeNull();
  }
  t.dispose();
});

it('passes a pinned joint at the height of the sidewalk that joins there', () => {
  const [x, z] = PINNED_JOINTS[0];
  // A crest over a track on each side of the joint: an unpinned profile runs straight between them.
  const deck: TransportRun = { cls: 'footway', kind: 'bridge', pts: [[-420, z], [x, z], [x, 120]] };
  const stub: TransportRun = { cls: 'footway', kind: 'bridge', pts: [[x, z], [-296.9, 26.14], [-294.74, 24.65]] };
  const rail: TransportRun[] = [
    { cls: 'standard_gauge', kind: 'ground', pts: [[-380, -30], [-380, 70]] },
    { cls: 'standard_gauge', kind: 'ground', pts: [[-340, 105], [-291, 105]] },
  ];
  const t = build([deck, stub], rail);
  const px = x + (-296.9 - x) * .03, pz = z + (26.14 - z) * .03;
  expect(Math.abs(t.deckAt(px, pz, deck)! - t.deckAt(px, pz, stub)!)).toBeLessThan(.2);
  t.dispose();
});

it('smooths the five Gulch decks only with the fitted ramps', () => {
  expect(VIADUCT_DECKS.map(([x, z]) => [x, z])).toEqual([
    [-658.01, 447.3], [-669.65, 433.67], [-566.06, 178.27], [-573.62, -1143.88], [-648.14, -1106],
    [-571.53, -1132.22], [-524.12, 374.16], [12.39, -148.79], [21.42, -135.8], [15.98, -141.71],
    [-293.38, 39.77], [-191.31, -433.3], [-194.57, -132.27], [-209.62, -137.07], [-352.86, -296.99],
  ]);
  const shipped = slab.on;
  try {
    for (const on of [false, true]) {
      slab.on = on;
      for (const [x, z, far] of VIADUCT_DECKS) {
        // Run two tracks across the deck, with a low point between them.
        const [ex, ez] = far?.end ?? [x + 120, z];
        const length = Math.hypot(ex - x, ez - z);
        const dx = (ex - x) / length, dz = (ez - z) / length;
        const point = (d: number, offset = 0): [number, number] => [x + d * dx - offset * dz, z + d * dz + offset * dx];
        const road: TransportRun = { cls: 'secondary', kind: 'bridge', pts: [[x, z], point(60), [ex, ez]] };
        const rail = [30, 80].map((d): TransportRun => ({ cls: 'standard_gauge', kind: 'ground', pts: [point(d, -60), point(d, 60)] }));
        const t = build([road], rail);
        const at = (d: number) => t.deckAt(...point(d), road)!;
        const dip = Math.min(at(30), at(80)) - at(55);
        t.dispose();
        if (far && !on) expect(dip, `off at ${x},${z}`).toBeGreaterThan(.5);
        else expect(dip, `smoothed at ${x},${z}`).toBeLessThan(.05);
      }
    }
  } finally { slab.on = shipped; }
});
