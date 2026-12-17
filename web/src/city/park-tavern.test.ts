import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { roadWidth } from '../terrain/transport-data';
import { Builder, type P2 } from '../vignette/geom';
import { World } from '../vignette/world';
import { parkTavernBuildings, parkTavernFinish, parkTavernId, parkTavernPlan, parkTavernPools } from './park-tavern';

const pack = new URL('../../../pipeline/prototypes/square-board/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, pack));
const context = JSON.parse(read('east-s5/context.json').toString());
const manifest = JSON.parse(read('east-s5/ground.json').toString());
const grid = new GroundGrid(manifest, Uint8Array.from(read('east-s5/ground.i16')).buffer);
const ground = (x: number, z: number) => {
  const h = grid.sample(x, z);
  return h === null ? null : h - manifest.vertical.sceneZeroNavd88M;
};
const tavern = parkTavernBuildings(context.buildings).find(b => b.id === parkTavernId)!;

function build(high: boolean) {
  const body = new Builder(), lamps = new Builder(), wash = new Builder();
  const finish = parkTavernFinish(high, ground);
  for (const part of tavern.parts!) finish.drawRing!(body, part.rings[0], false, 0, 0, lamps, wash);
  return { body, lamps, wash, triangles: (body.pos.length + lamps.pos.length + wash.pos.length) / 9 };
}

it('keeps the mapped footprint and id, and gives each mass its own outline', () => {
  const mapped = context.buildings.find((b: { id: string }) => b.id === parkTavernId);
  expect(tavern.rings).toEqual(mapped.rings);
  expect(tavern.name).toBe('Park Tavern');
  expect(tavern.parts!.map(p => p.id)).toEqual(Object.keys(parkTavernPlan).map(k => `park-tavern/${k}`));
});

it('draws every mass on both tiers, with detail only High pays for', () => {
  const low = build(false), high = build(true);
  for (const tier of [low, high]) {
    expect(tier.body.pos.every(Number.isFinite)).toBe(true);
    expect(tier.lamps.pos.length).toBeGreaterThan(0);
  }
  expect(low.triangles).toBeGreaterThan(500);
  expect(high.triangles).toBeGreaterThan(low.triangles);
  expect(low.triangles).toBeLessThan(1500);
  expect(high.triangles).toBeLessThan(3500);
});

it('stands the bell tower well above the hall and the drive', () => {
  const { body } = build(true);
  const drive = ground(2073, -3128)!;
  const [a, , c] = parkTavernPlan.tower;
  let tower = -Infinity, elsewhere = -Infinity;
  for (let i = 0; i < body.pos.length; i += 3) {
    const [x, y, z] = body.pos.slice(i, i + 3);
    if (x > a[0] - 1 && x < c[0] + 1 && z > a[1] - 1 && z < c[1] + 1) tower = Math.max(tower, y - drive);
    else elsewhere = Math.max(elsewhere, y - drive);
  }
  expect(tower).toBeGreaterThan(15);
  expect(elsewhere).toBeLessThan(11);
});

type Element = { type: string; id: number; lat: number; lon: number; nodes: number[] };
const { elements } = JSON.parse(gunzipSync(read('source-east/east-s5.json.gz')).toString()) as { elements: Element[] };
const scale = Math.PI / 180 * 6371008.8, eastScale = Math.cos(33.7539 * Math.PI / 180) * scale;
const nodes = new Map(elements.filter(e => e.type === 'node').map(e => [e.id, e]));
const way = (wayId: number): P2[] => elements.find(e => e.type === 'way' && e.id === wayId)!.nodes
  .map(id => [(nodes.get(id)!.lon + 84.3916) * eastScale, (33.7539 - nodes.get(id)!.lat) * scale]);

/** The closest any drawn vertex comes to a mapped way's centreline, in plan. */
function nearest(line: P2[]) {
  const { body, lamps, wash } = build(true);
  let best = Infinity;
  for (const pos of [body.pos, lamps.pos, wash.pos]) for (let i = 0; i < pos.length; i += 3) {
    for (let s = 1; s < line.length; s++) {
      const [ax, az] = line[s - 1], dx = line[s][0] - ax, dz = line[s][1] - az;
      const t = Math.max(0, Math.min(1, ((pos[i] - ax) * dx + (pos[i + 2] - az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(pos[i] - ax - t * dx, pos[i + 2] - az - t * dz));
    }
  }
  return best;
}

it('leaves the rail strip 4.5–14.5 m west of the Eastside Trail clear', () => {
  expect(nearest(way(182302109))).toBeGreaterThan(14.5);
});

it.each([
  // The drives at the Monroe and 10th entrance, then the park footways and the 10th Street sidewalk.
  [1355126855, 'service'], [182395367, 'service'], [182395377, 'service'],
  [146304982, 'footway'], [146304991, 'footway'], [61490789, 'footway'], [182395378, 'footway'], [741964052, 'footway'],
])('keeps everything it draws off mapped way %i', (id, cls) => {
  expect(nearest(way(id as number))).toBeGreaterThan(roadWidth({ cls: cls as string }) / 2);
});

it('carries the tent skirt down to the ground along its whole edge', () => {
  const { body } = build(false);
  const [a, b] = [parkTavernPlan.tent[4], parkTavernPlan.tent[3]];
  for (const t of [.1, .5, .9]) {
    const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    let lowest = Infinity;
    for (let i = 0; i < body.pos.length; i += 3) {
      if (Math.hypot(body.pos[i] - x, body.pos[i + 2] - z) < 2) lowest = Math.min(lowest, body.pos[i + 1]);
    }
    expect(lowest).toBeLessThan(ground(x, z)!);
  }
});

afterEach(() => { vi.unstubAllGlobals(); });

it('puts its ground spill on open ground', () => {
  const inside = ([x, z]: P2, ring: P2[]) => ring.reduce((odd, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return (a[1] > z) !== (b[1] > z) && x < a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) ? !odd : odd;
  }, false);
  for (const { at } of parkTavernPools) {
    expect(Object.values(parkTavernPlan).some(ring => inside(at, ring))).toBe(false);
  }
});

it('lights the board alone with a small map, and no lamps or street surfaces', () => {
  const painted: number[][] = [];
  const gradient = { addColorStop() {} };
  const ctx = { fillRect: (...r: number[]) => painted.push(r), createRadialGradient: () => gradient, set fillStyle(_v: unknown) {}, set globalCompositeOperation(_v: unknown) {} };
  const canvas = { getContext: () => ctx, width: 0, height: 0 };
  vi.stubGlobal('document', { createElement: () => canvas });
  const bounds = { minX: 1800, maxX: 3500, minZ: -3300, maxZ: -2500 };
  const world = new World({ bounds, buildings: [], roads: [], rail: [] }, null, { terrain: 'flat', clumps: 3, lightMapMax: 2048 });
  const surface = () => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial());
  const board = surface(), street = surface();
  street.userData.lit = true;
  world.group.add(street);
  const before = world.group.children.length, streetKey = street.material.customProgramCacheKey();
  const steps = world.spillSteps(parkTavernPools, board);
  while (!steps.next().done);
  expect(board.material.customProgramCacheKey()).toMatch(/:lightmapped$/);
  expect(street.material.customProgramCacheKey()).toBe(streetKey);
  expect(world.group.children.length).toBe(before);
  // One black ground and one pool each, every pool clear of the map's edge.
  expect(painted.length).toBe(parkTavernPools.length + 1);
  for (const [x, y, w, h] of painted.slice(1)) {
    expect(Math.min(x, y)).toBeGreaterThanOrEqual(1);
    expect(x + w).toBeLessThanOrEqual(canvas.width - 1);
    expect(y + h).toBeLessThanOrEqual(canvas.height - 1);
  }
  expect([canvas.width, canvas.height]).toEqual([55, 36]);
  const shader = { uniforms: {} as Record<string, { value: THREE.Texture }>, vertexShader: '', fragmentShader: '' };
  board.material.onBeforeCompile(shader as never, null as never);
  expect(shader.uniforms.uLightMap.value.generateMipmaps).toBe(false);
});
