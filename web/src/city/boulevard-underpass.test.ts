import { readFileSync } from 'node:fs';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import type { RowRailRun } from '../model/types';
import { drawRowRailGround, type RowTrackIndex } from '../square-board/row-rail';
import { runSync } from '../core/slice';
import { GroundSurface } from '../terrain/surface';
import { Builder } from '../vignette/geom';
import { farGround, farMasses } from './east-far';
import type { PlaceholderAreaData } from './placeholder-data';
import { BoulevardGround, boulevardFloor, boulevardFormation, boulevardRim, boulevardRimNavd, drawBoulevard, drawBoulevardLights } from './boulevard-underpass';

function pinned(row: string, file: string) {
  return readFileSync(new URL(`../../../pipeline/prototypes/square-board/${row}/${file}`, import.meta.url));
}

function grid(row: string) {
  return new BoulevardGround(JSON.parse(pinned(row, 'ground.json').toString()),
    Uint8Array.from(pinned(row, 'ground.i16')).buffer);
}

it('matches the detailed rows and the far rim on the same pinned heights', () => {
  const north = grid('east-s9'), south = grid('east-s10');
  const { z, start, end, step } = boulevardRim;
  const zero = north.manifest.vertical.sceneZeroNavd88M;
  for (let x = start; x <= end; x += step) {
    expect(north.sample(x, z)).toBe(south.sample(x, z));
    expect(boulevardRimNavd(x)).toBeCloseTo(south.sample(x, z)!, 5);
  }
  for (const [id, minZ] of [['east-s9', 240], ['east-s10', 280]] as const) {
    const data: PlaceholderAreaData = {
      area: { id, ox: 0, oz: 0, bounds: { minX: 1800, maxX: 2000, minZ, maxZ: minZ + 40 },
        bottomY: -89.8, ground: { step: 40, cols: 6, rows: 2 }, buildings: 0, ringVerts: 0, roofTris: 0 },
      ground: new Int16Array(12).fill(-105), ringN: new Uint8Array(), y: new Int16Array(), xz: new Int16Array(), roof: new Uint8Array(),
    };
    const land = farGround(data, zero), pos = land.getAttribute('position'), index = land.index!;
    const drawnRim = new Map<number, number>();
    for (let i = 0; i < index.count; i++) {
      const vertex = index.getX(i), x = pos.getX(vertex);
      if (pos.getZ(vertex) === z && x > start && x < end) drawnRim.set(x, pos.getY(vertex));
    }
    for (let x = start + step; x < end; x += step) {
      expect(drawnRim.get(x)).toBeCloseTo(south.sample(x, z)! - zero, 5);
    }
    const masses = farMasses(data, new Uint8Array()), faces = masses.getAttribute('position');
    for (let i = 0; i < faces.count; i += 4) {
      const x = (faces.getX(i) + faces.getX(i + 1)) / 20;
      if (faces.getZ(i) === z * 10 && faces.getZ(i + 1) === z * 10) expect(x <= start || x >= end).toBe(true);
    }
    land.dispose();
    masses.dispose();
  }
});

it.each(['low', 'high'] as const)('keeps the freight deck above the open and lit roadway on %s', quality => {
  const south = grid('east-s10'), zero = south.manifest.vertical.sceneZeroNavd88M;
  const bounds = south.manifest.bounds;
  const terrain = new GroundSurface(south, quality);
  runSync(terrain.carveSteps([boulevardFloor(zero)]));
  const sample = (x: number, z: number) => terrain.sampleScene(x, z);
  const runs = (JSON.parse(pinned('east-s10', 'context.json').toString()).terrainTransport.rail as RowRailRun[])
    .filter(run => run.kind === 'ground');
  const positioned: RowTrackIndex = new Map();
  const cuts = runSync(drawRowRailGround(new Builder(), runs, sample, quality === 'high',
    positioned, bounds, undefined, (id, x, z, y) => boulevardFormation(id, x, z, y, zero)));
  runSync(terrain.carveSteps(cuts));
  for (const offset of [-5.3, 0, 5.3]) {
    const southApproach = (z: number) => sample(1901.63 + (z - 280) * .366 + offset, z)!;
    expect(Math.abs(southApproach(339.01) - southApproach(338.99))).toBeLessThan(.01);
  }
  for (const [id, x] of [['144595771', 1904], ['539939093', 1905], ['905879528', 1907], ['973262184', 1910]] as const) {
    const [track] = positioned.get(`osm:way:${id}`)!;
    for (let s = 0; s <= track.line.length; s += .5) {
      if (Math.abs(track.line.at(s).x - x) < 6) {
        expect(track.railheadAt(s)).toBeGreaterThan(313.60 - zero);
        expect(track.railheadAt(s)).toBeLessThan(313.90 - zero);
      }
    }
  }
  const builder = new Builder();
  drawBoulevard(builder, zero);
  const bridge = new Mesh(builder.geometry(), new MeshBasicMaterial({ side: DoubleSide }));
  for (let z = 287; z <= 302; z++) {
    const centre = 1901.63 + (z - 280) * .366;
    for (const offset of [-5.3, 0, 5.3]) {
      const x = centre + offset, ground = sample(x, z)!;
      expect(ground + zero).toBeCloseTo(307.69 - .005 * (z - 275), 2);
      const ray = new Raycaster(new Vector3(x, ground, z), new Vector3(0, 1, 0));
      expect(ray.intersectObject(bridge)[0]?.distance).toBeGreaterThan(4.1);
    }
  }
  bridge.geometry.dispose();
  bridge.material.dispose();
  const lights = new Builder();
  drawBoulevardLights(lights, zero, terrain);
  expect(lights.col.every(channel => channel >= 0 && channel <= 1)).toBe(true);
  const litPavement = [];
  for (let i = 0; i < lights.pos.length; i += 3) {
    const [x, y, z] = lights.pos.slice(i, i + 3);
    const ground = sample(x, z);
    if (ground !== null && Math.abs(y - ground - .012) < .001 && lights.col[i] > .03) {
      litPavement.push(z + .38 * (x - 1907));
    }
  }
  expect(litPavement.some(s => s < 281)).toBe(true);
  expect(litPavement.some(s => s > 310)).toBe(true);
  terrain.geometry.dispose();
});
