import { readFileSync } from 'node:fs';
import { Mesh } from 'three';
import { expect, it } from 'vitest';
import { cityRoadHeight } from '../city/road-height';
import { auburnTransport } from '../city/sweet-auburn-transport';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import { createSurfaceTransport } from '../terrain/transport';
import type { TerrainCity } from '../terrain/transport-data';
import type { P2 } from '../vignette/geom';
import { southConnectorTransport } from './south-connector-decks';

const dir = new URL('../../../pipeline/prototypes/square-board/south-band/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, dir));
const manifest = JSON.parse(read('ground.json').toString());
const grid = new GroundGrid(manifest, Uint8Array.from(read('ground.i16')).buffer);
const context: TerrainCity = JSON.parse(read('context.json').toString());

it.each(['high', 'low'] as const)('carries both I-20 decks across source joins and keeps the lower flyover on its own tread on %s', quality => {
  const city = southConnectorTransport(context);
  const surface = new GroundSurface(grid, quality);
  const groundAt = (x: number, z: number) => surface.sampleScene(x, z);
  const deck = createSurfaceTransport(city, grid, groundAt);
  const height = cityRoadHeight(city, groundAt, deck.deckAt);
  const zero = manifest.vertical.sceneZeroNavd88M;
  function check(start: P2, x: number, z: number, expected: number) {
    const source = city.roads.find(r => r.pts[0].toString() === start.toString())!;
    const road = city.terrainTransport!.roads.find(r => r.kind === 'bridge' && r.pts[0].toString() === start.toString())!;
    const y = deck.deckAt(x, z, road);
    expect(y, `deck from ${start} at ${x},${z}`).not.toBeNull();
    expect(y! + zero).toBeCloseTo(expected, 0);
    expect(height(x, z, source)).toBeCloseTo(y!, 3);
  }
  try {
    check([26.65,968.92], 189.12,1018.02, 311.2);
    check([190.06,1018.38], 191.0,1018.82, 311.2);
    check([260.46,1022.97], 205.32,994.76, 310.1);
    check([204.4,994.33], 203.47,993.95, 310.1);
    // Both treads share this x/z. The curved ramp passes below eastbound I-20.
    check([26.65,968.92], 141.19,999.73, 312.4);
    check([140.29,915.18], 141.19,999.73, 303.1);
    expect(groundAt(141.19,999.73)! + zero).toBeLessThan(296);
    // Its mapped way changes 2.5 m before the board edge, still in mid-air.
    check([190.74,1098.6], 191.8,1099.35, 304.8);
  } finally {
    deck.dispose();
    surface.geometry.dispose();
  }
});

it('joins the five downtown freight treads at the south seam and follows each mapped way to the west edge', () => {
  const rail = southConnectorTransport(context).terrainTransport!.rail;
  const crossings = rail.map(run => {
    const [first, last] = [run.pts[0], run.pts.at(-1)!];
    const [north, west] = first[1] === 700 ? [first, last] : [last, first];
    expect(north[1]).toBe(700);
    expect(west[0]).toBe(-1000);
    expect(run.kind).toBe('ground');
    expect(run.freightS).toBeUndefined();
    return [north[0], west[1]];
  }).sort(([a], [b]) => a - b);
  // North coordinates are the independently baked downtown terrainTransport endpoints.
  expect(crossings).toEqual([
    [-773.15, 953.85], [-767.22, 959.02], [-751.86, 967.13], [-747.94, 972.08], [-742.82, 976.99],
  ]);
});

it('draws each surveyed way once where row 1 spans (ramp-decks.json) also reach the band', () => {
  // Row 1 B registered nine ways that cross z 1100; auburnTransport sliced their band halves into
  // deck pieces beside this survey's own runs, two decks on one way (stacked-road lint, 2026-11-30).
  const runs = southConnectorTransport(context).terrainTransport!.roads.filter(r => r.cls === 'motorway' && r.kind === 'bridge');
  for (const [x, z] of [[-117.9, 1055.8], [128.8, 1031.5], [-73.2, 1066.1], [114.5, 950.6], [-200.7, 1016.5]]) {
    const on = runs.filter(r => r.pts.some((b, i) => {
      if (!i) return false;
      const a = r.pts[i - 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < 3;
    }));
    expect(on.length, `runs within 3 m of ${x},${z}`).toBe(1);
  }
});

it('meets row 1 along the whole seam where 38964506 crosses z 1100 at 26 degrees', () => {
  const build = (name: string) => {
    const root = new URL(`../../../pipeline/prototypes/square-board/${name}/`, import.meta.url);
    const json = (f: string) => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
    const city = name === 'south-band' ? southConnectorTransport(json('context.json')) : auburnTransport(json('context.json'));
    const grid = new GroundGrid(json('ground.json'), Uint8Array.from(readFileSync(new URL('ground.i16', root))).buffer);
    const floor = new GroundSurface(grid, 'high');
    const built = createSurfaceTransport(city, grid, floor.sampleScene.bind(floor));
    const decks = city.terrainTransport!.roads.filter(r => r.kind === 'bridge' && r.cls === 'motorway');
    return { built, roads: decks, covered: (z: number) => Array.from({ length: 140 }, (_, i) => 20 + i / 2)
      .filter(x => decks.some(r => built.deckAt(x, z, r) !== null)) };
  };
  const band = build('south-band'), row = build('summerhill-north');
  try {
    const north = new Set(band.covered(1099.9)), south = row.covered(1100.1);
    // About 19 m of seam: each half ended square before, sharing none of it.
    expect(south.filter(x => north.has(x)).length * .5).toBeGreaterThan(17);
    // The two treads meet at one height along it (the seam falls with the ramp, about 1 m).
    const tread = (half: typeof band, x: number, z: number) => Math.max(...half.roads.map(r => half.built.deckAt(x, z, r) ?? -Infinity));
    for (let x = 33; x <= 50.5; x += .5) expect(Math.abs(tread(band, x, 1099.97) - tread(row, x, 1100.03)), `x ${x}`).toBeLessThan(.03);
    // Nor short of it: 20 cm apart on either half, the tread never steps (it did by 0.4 m where
    // only the corners past the seam moved).
    for (const [half, from, to] of [[band, 1092, 1099.7], [row, 1100.1, 1107.8]] as const)
      for (let x = 25; x <= 60; x += .5) for (let z = from; z + .2 <= to + 1e-6; z += .2) {
        const a = tread(half, x, z), b = tread(half, x, z + .2);
        if (Number.isFinite(a) && Number.isFinite(b)) expect(Math.abs(a - b), `${x},${z.toFixed(1)}`).toBeLessThan(.1);
      }
    // And no lip on the seam itself: across the deck between its walls, what stands at one point
    // of z 1100 stands at one height (corners slid there at their own station's height stood up
    // to 0.5 m off their neighbours).
    for (const { built: half } of [band, row]) {
      const at = new Map<number, number[]>();
      half.group.traverse(o => {
        if (!(o instanceof Mesh)) return;
        const p = o.geometry.getAttribute('position');
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i);
          if (Math.abs(p.getZ(i) - 1100) < .01 && x > 33 && x < 50.5) at.set(Math.round(x * 10), [...at.get(Math.round(x * 10)) ?? [], p.getY(i)]);
        }
      });
      expect(at.size).toBeGreaterThan(0);
      for (const [x, ys] of at) expect(Math.max(...ys) - Math.min(...ys), `x ${x / 10}`).toBeLessThan(.06);
    }
  } finally {
    band.built.dispose();
    row.built.dispose();
  }
});

it("closes 38964506's cut end and runs its parapet to the slid corner at z 1100", () => {
  const root = new URL('../../../pipeline/prototypes/square-board/south-band/', import.meta.url);
  const json = (f: string) => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
  const city = southConnectorTransport(json('context.json'));
  const grid = new GroundGrid(json('ground.json'), Uint8Array.from(readFileSync(new URL('ground.i16', root))).buffer);
  const floor = new GroundSurface(grid, 'high');
  const built = createSurfaceTransport(city, grid, floor.sampleScene.bind(floor));
  try {
    let capArea = 0, parapetTipTop = -Infinity, parapetTipBase = Infinity;
    built.group.traverse(o => {
      if (!(o instanceof Mesh)) return;
      const p = o.geometry.getAttribute('position');
      const at = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)];
      for (let i = 0; i + 2 < p.count; i += 3) {
        const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
        // A vertical face on the seam, between the ramp's corners: the end cap (area by x extent x height).
        if ([a, b, c].every(v => Math.abs(v[2] - 1100) < .01 && v[0] > 32 && v[0] < 52)) {
          capArea += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
        }
      }
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = at(i);
        // The left corner (32.23, 1100): a parapet vertex 0.2-0.4 m in from it, above the deck.
        if (Math.abs(x - 32.5) < .4 && Math.abs(z - 1100) < .02) { parapetTipTop = Math.max(parapetTipTop, y); parapetTipBase = Math.min(parapetTipBase, y); }
      }
    });
    expect(capArea).toBeGreaterThan(10);
    // The parapet stands there: a vertex 0.85 m over the tread, above the 0.95 m of deck beneath it.
    expect(parapetTipTop - parapetTipBase).toBeGreaterThan(1.5);
  } finally {
    built.dispose();
  }
});
