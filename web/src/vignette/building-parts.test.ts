import { Color, Mesh, Raycaster, Vector3, type BufferGeometry, type Material } from 'three';
import { expect, it } from 'vitest';
import { genericV2 } from './generic-v2';
import { World, type BuildingFinish, type VBuilding } from './world';

// A 40 x 40 m parent reported at 200 m whose mapped parts are a 150 m tower,
// a 12 m podium and a canopy bridging 4-5 m between them.
const parent: VBuilding = {
  id: 'osm:way:1', cls: 'apartments', floors: 50, h: 200,
  rings: [[[0, 0], [40, 0], [40, 40], [0, 40]]],
  parts: [
    { id: 'osm:way:2', rings: [[[0, 0], [20, 0], [20, 40], [0, 40]]], h: 150, tier: 'inferred' },
    { id: 'podium', rings: [[[20, 0], [40, 0], [40, 30], [20, 30]]], h: 12, tier: 'reported' },
    { id: 'osm:way:3', rings: [[[20, 30], [40, 30], [40, 40], [20, 40]]], h: 5, minH: 4, tier: 'inferred' },
  ],
};

function shell(buildings: VBuilding[], quality: 'low' | 'high' = 'high', cityFacades = false, finish?: BuildingFinish) {
  const bounds = { minX: -20, maxX: 60, minZ: -20, maxZ: 60 };
  const w = new World({ bounds, buildings, roads: [], rail: [] }, null, { cityFacades, terrain: 'flat', clumps: 1, lightMapMax: 256 });
  w.buildBuildings(() => 0, 8, () => finish, quality);
  return w.group.children[0] as Mesh<BufferGeometry>;
}
const hit = (mesh: Mesh, x: number, z: number, from = 500, dir = -1) =>
  new Raycaster(new Vector3(x, from, z), new Vector3(0, dir, 0)).intersectObject(mesh)[0]?.point.y;

it('draws mapped building parts in place of the parent box', () => {
  const mesh = shell([parent]);
  expect(hit(mesh, 10, 20)).toBeCloseTo(150);
  expect(hit(mesh, 30, 15)).toBeCloseTo(12);
  // No 200 m parent roof anywhere over the plan.
  expect(hit(mesh, 30, 35)).toBeCloseTo(5);
  // The canopy has an underside: from below it starts at 4 m, open beneath.
  expect(hit(mesh, 30, 35, -50, 1)).toBeCloseTo(4);
});

it('keeps a building without parts as one box at its own height', () => {
  const { parts: _, ...plain } = parent;
  expect(hit(shell([plain]), 30, 35)).toBeCloseTo(200);
});

it('simplifies a low-tier v2 tower while preserving its facade style and storey origins', () => {
  const high = shell([parent], 'high', true).geometry;
  const low = shell([parent], 'low', true).geometry;
  expect(low.attributes.position.count).toBeLessThan(high.attributes.position.count);
  for (const { attributes } of [low, high]) {
    expect(attributes.aBase.count).toBe(attributes.position.count);
    expect(attributes.aStyle.count).toBe(attributes.position.count);
  }
  const shaftStyles = (geometry: BufferGeometry) =>
    new Set(Array.from(geometry.attributes.aStyle.array).filter(style => style >= 20 && style < 52));
  expect(shaftStyles(high).size).toBe(1);
  expect(shaftStyles(low)).toEqual(shaftStyles(high));
});

// Low drops the cap band over the parapet, so the window-styled wall reaches 1.1 m above the roof
// and its inner face showed lit cells as dashes along the roof edge (2026-12-10).
it('puts out lit windows on the inner side of Low\'s walls, which face out', () => {
  const { parts: _, ...plain } = parent;
  // Wound as mapped footprints are (city/scene.contract.test.ts).
  const block = { ...plain, h: 20, rings: [[[0, 0], [0, 40], [40, 40], [40, 0]] as [number, number][]] };
  const darkBacks = (mesh: Mesh) => {
    const sh = { vertexShader: '', fragmentShader: '', uniforms: {} as Record<string, { value: number }> };
    (mesh.material as Material).onBeforeCompile(sh as never, null as never);
    return sh.uniforms.uDarkBacks.value;
  };
  const low = shell([block], 'low', true);
  expect(darkBacks(low)).toBe(1);
  expect(darkBacks(shell([block], 'high', true))).toBe(0);
  // From outside, the west wall is a front face; from the roof side of its parapet, a back face.
  const cast = (x: number, dir: number) => new Raycaster(new Vector3(x, 20.5, 20), new Vector3(dir, 0, 0)).intersectObject(low)[0]?.face!.normal.x;
  expect(cast(-5, 1)).toBeCloseTo(-1);
  expect(cast(5, -1)).toBeCloseTo(-1);
});

it('uses v2 by default in City and honours the explicit legacy rollback', () => {
  expect(genericV2(true, null)).toBe(true);
  expect(genericV2(true, 'legacy')).toBe(false);
  expect(genericV2(false, null)).toBe(false);
  expect(genericV2(false, 'v2')).toBe(true);
});

it('picks the same industrial roof on both tiers and gives mapped planting and authored roofs precedence', () => {
  const warehouse = { ...parent, cls: 'warehouse', h: 8, parts: undefined };
  const roof = (mesh: Mesh<BufferGeometry>) => {
    const { position, color } = mesh.geometry.attributes;
    const i = Array.from({ length: position.count }, (_, i) => i).find(i => position.getY(i) === 8)!;
    return new Color(color.getX(i), color.getY(i), color.getZ(i));
  };
  const high = roof(shell([warehouse], 'high', true));
  const matches = (color: Color, hex: string) => {
    const expected = new Color(hex);
    return Math.max(Math.abs(color.r - expected.r), Math.abs(color.g - expected.g), Math.abs(color.b - expected.b)) <= 1 / 255;
  };
  expect(['#b1b5b5', '#a4a8a9', '#bcc0be', '#999d9e'].some(hex => matches(high, hex))).toBe(true);
  expect(roof(shell([warehouse], 'low', true))).toEqual(high);
  expect(roof(shell([warehouse], 'low', false))).toEqual(high);
  const planted = { ...warehouse, plantedRoof: true };
  expect(matches(roof(shell([planted], 'high', true)), '#8fa66b')).toBe(true);
  expect(matches(roof(shell([planted], 'high', true, { wall: '#aaaaaa', roof: '#629055' })), '#629055')).toBe(true);
});
