import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { cityRoadHeight } from '../city/road-height';
import { Line } from '../vignette/geom';
import { mix, ribbons, stripePoint } from '../terrain/connector-corridor';
import { GroundGrid, type GroundManifest } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import { createSurfaceTransport } from '../terrain/transport';
import type { TerrainCity } from '../terrain/transport-data';
import type { P2 } from '../vignette/geom';
import { northConnectorGround, northConnectorTransport } from './connector-ground';
import floorsFile from '../../../pipeline/prototypes/connector-footprint/north-band-floors.json';

const dir = new URL('../../../pipeline/prototypes/square-board/north-band/', import.meta.url);
const json = (name: string) => JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
const m: GroundManifest = json('ground.json');
const bytes = Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer;
const source = new GroundGrid(m, bytes);
const grid = northConnectorGround(m, bytes);
const context: TerrainCity = json('context.json');

it('lowers the Civic Center roof between exposed approaches and preserves every perimeter node', () => {
  let changed = 0;
  for (let row = 0; row < m.rows; row++) for (let col = 0; col < m.cols; col++) {
    if (source.node(row,col) === grid.node(row,col)) continue;
    expect(row).toBeGreaterThan(0); expect(row).toBeLessThan(m.rows-1);
    expect(col).toBeGreaterThan(0); expect(col).toBeLessThan(m.cols-1);
    expect(grid.node(row,col)!).toBeLessThan(source.node(row,col)!);
    changed++;
  }
  expect(changed).toBe(224);
  for (const p of [[385.59,-1382.04],[380,-1423]] as P2[]) {
    expect(source.sample(...p)!).toBeGreaterThan(307);
    expect(grid.sample(...p)!).toBeGreaterThan(293);
    expect(grid.sample(...p)!).toBeLessThan(296);
  }
  for (const id of [1467383128,525603074,492215616]) {
    const main = ribbons.find(road => road.id === id)!;
    for (const row of main.rows) for (let lane = 0; lane < main.lanes; lane++) {
      const y = grid.sample(...stripePoint(row,(lane+.5)/main.lanes))!;
      expect(y).toBeGreaterThan(292);
      expect(y).toBeLessThan(297);
    }
  }
  for (const p of [[379.2,-1333.16],[380.95,-1464.42],[157,-1560]] as P2[])
    expect(grid.sample(...p)).toEqual(source.sample(...p));
});

// The drawn ground, not only the grid: nodeHeights later applies the covered-pavement
// patch (underpass-floors.json). Baked over the raw DEM it restored the Civic Center
// roof returns these floors remove, drawing node (375, -1425) 12.4 m above the lanes.
it.each(['low','high'] as const)('draws the Civic Center lanes on their floors, not the roof returns, on %s', quality => {
  const ground = new GroundSurface(grid, quality), zero = m.vertical.sceneZeroNavd88M;
  const inFloor = ([x, z]: P2) => floorsFile.floors.some(({ start: [x0, z0], end: [x1, z1], halfWidthM }) => {
    const dx = x1-x0, dz = z1-z0, length = Math.hypot(dx, dz);
    const t = ((x-x0)*dx + (z-z0)*dz) / (length*length), side = ((z-z0)*dx - (x-x0)*dz) / length;
    return t >= 0 && t <= 1 && Math.abs(side) < halfWidthM;
  });
  let checked = 0;
  try {
    for (const road of ribbons) {
      if (road.kind !== 'ground') continue;
      for (let i = 0; i < road.rows.length; i++) for (const half of i < road.rows.length-1 ? [0, .5] : [0]) {
        const row = half ? { s: 0, inner: mix(road.rows[i].inner, road.rows[i+1].inner, .5), outer: mix(road.rows[i].outer, road.rows[i+1].outer, .5) } : road.rows[i];
        for (let lane = 0; lane < road.lanes; lane++) {
          const p = stripePoint(row, (lane+.5)/road.lanes);
          if (!inFloor(p)) continue;
          const drawn = ground.sampleScene(...p)! + zero;
          // Two surveys meet here: the floor and the covered-pavement plane. They
          // differ by up to 0.51 m; a restored roof return is 10.75 m.
          expect(drawn - grid.sample(...p)!).toBeLessThan(.75);
          if ([1467383128,525603074,492215616].includes(road.id)) {
            expect(drawn).toBeGreaterThan(292);
            expect(drawn).toBeLessThan(297);
          }
          checked++;
        }
      }
    }
    expect(ground.sampleScene(375, -1425)! + zero).toBeLessThan(296);
    // The outside of the bend at the shared feeder-floor joint below Spring/Techwood.
    expect(ground.sampleScene(245, -1455)! + zero).toBeLessThan(290.3);
    expect(checked).toBeGreaterThan(400);
  } finally { ground.geometry.dispose(); }
});

it.each(['low','high'] as const)('carries both Spring/Techwood decks above the SB feeder on %s', quality => {
  const city = northConnectorTransport(context), ground = new GroundSurface(grid,quality);
  const height = (x: number,z: number) => ground.sampleScene(x,z);
  const decks = createSurfaceTransport(city,grid,height), roadHeight = cityRoadHeight(city,height,decks.deckAt);
  try {
    const zero = m.vertical.sceneZeroNavd88M;
    for (const [name,x,z,target] of [['Spring Techwood Connector',236.0,-1451,299.45],[null,251.3,-1449.3,300.53]] as const) {
      const part = city.terrainTransport!.roads.find(r => r.name === name && r.pts[0][0] === 246.03)!;
      const roadway = city.roads.find(r => r.pts === part.pts)!;
      expect(height(x,z)!+zero).toBeCloseTo(289.7,0);
      const y = decks.deckAt(x,z,part)!;
      expect(y+zero).toBeCloseTo(target,0);
      expect(y-height(x,z)!).toBeGreaterThan(9);
      expect(roadHeight(x,z,roadway)).toBeCloseTo(y,4);
    }
  } finally { decks.dispose(); ground.geometry.dispose(); }
});

// The link's deck stops at the Spring Techwood Connector's edge up to their split (TransportRun
// .coveredBeyond): a car on that stretch rides the Connector's deck, or City skips it (Codex).
it.each(['low','high'] as const)('keeps a height for every car position along the Spring Techwood link on %s', quality => {
  const city = northConnectorTransport(context), ground = new GroundSurface(grid,quality);
  const height = (x: number,z: number) => ground.sampleScene(x,z);
  const decks = createSurfaceTransport(city,grid,height), roadHeight = cityRoadHeight(city,height,decks.deckAt);
  try {
    const part = city.terrainTransport!.roads.find(r => r.cls === 'motorway' && r.pts[0][0] === 246.03 && r.coveredBeyond)!;
    const roadway = city.roads.find(r => r.pts === part.pts)!;
    const missing: string[] = [], steps: number[] = [];
    let last: number | null = null;
    const line = new Line(part.pts);
    // Axle samples every half metre along the lane, from the node to well past the split.
    for (let s = .5; s < 90; s += .5) {
      const p = line.at(s);
      const y = roadHeight(p.x, p.z, roadway);
      if (y === null) { missing.push(`${p.x.toFixed(1)},${p.z.toFixed(1)}`); continue; }
      expect(y - height(p.x, p.z)!, `on a deck at ${p.z.toFixed(1)}`).toBeGreaterThan(5);
      if (last !== null) steps.push(Math.abs(y - last));
      last = y;
    }
    expect(missing).toEqual([]);
    expect(Math.max(...steps), 'no step where the car changes deck').toBeLessThan(.08);
  } finally { decks.dispose(); ground.geometry.dispose(); }
});

it.each(['low', 'high'] as const)('keeps the Spring branch and Civic Center toe below the bank on %s', quality => {
  const ground = new GroundSurface(grid, quality);
  const navd = (x: number, z: number) => ground.sampleScene(x, z)! + m.vertical.sceneZeroNavd88M;
  try {
    // Sample the actual outside stripe and the 0.8 m link shoulder between grid nodes.
    const branch = ribbons.find(r => r.id === 9235901)!;
    let checked = 0;
    for (const row of branch.rows) {
      const [x, z] = row.outer;
      if (z < -1575 || z > -1505) continue;
      const width = Math.hypot(x - row.inner[0], z - row.inner[1]);
      const lane = navd(...stripePoint(row, 1 - 1.75 / width));
      for (const offset of [0, .8]) {
        const edge = navd(...stripePoint(row, 1 + offset / width));
        expect(Math.abs(edge - lane)).toBeLessThan(.35);
      }
      checked++;
    }
    expect(checked).toBeGreaterThan(5);
    // Keep the upper sidewalk on the measured bank. A wider correction
    // for the freeway dragged these nodes down with the stripe.
    for (const [x, z] of [[260, -1565], [270, -1550], [280, -1540]]) {
      expect(navd(x, z)).toBeCloseTo(grid.sample(x, z)!, 3);
    }
    // This ridge used to crest at 301.3 m, then drop 2.7 m in a single cell.
    for (const x of [365, 370, 375]) {
      const toe = navd(x, -1365);
      expect(toe).toBeGreaterThanOrEqual(navd(x, -1370) - .2);
      expect(toe).toBeLessThan(navd(x, -1360) + .4);
    }
  } finally { ground.geometry.dispose(); }
});

it.each(['low', 'high'] as const)('grades the middle of the Spring bank continuously on %s', quality => {
  const ground = new GroundSurface(grid, quality);
  try {
    // Walk the face about halfway up the bank, parallel to the outside stripe.
    // The old vertical step folded by up to 5.3 m between adjacent grid cells.
    const heights: number[] = [];
    for (let z = -1550; z < -1510; z++) {
      const x = 270 + (z + 1535) * (z < -1535 ? 23 / 30 : 20 / 30);
      const y = ground.sampleScene(x + 8, z)!;
      const rise = y - ground.sampleScene(x, z)!;
      expect(rise).toBeGreaterThan(4);
      expect(rise).toBeLessThan(6.5);
      heights.push(y);
    }
    for (let i = 3; i < heights.length - 3; i++) {
      const chord = (heights[i - 3] + heights[i + 3]) / 2;
      expect(Math.abs(heights[i] - chord)).toBeLessThan(.6);
    }
  } finally { ground.geometry.dispose(); }
});
