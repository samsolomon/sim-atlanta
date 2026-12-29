import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { expect, test, vi } from 'vitest';
import type { TerrainCity } from '../terrain/transport-data';
import type { P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { holiday, showHoliday } from './holiday-lights';
import { residential } from './residential';
import { FREE_AFTER_MS, FREE_AT, HouseBlock, SWITCH_M, TILE_M, compactFar, houseLod, takeHouseLodChange } from './house-lod';

const rect = (x: number, z: number, w: number, d: number): P2[] => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
// Two streets of houses 1.7 km apart, so they fall in different tiles.
function street(x0: number, n: number): VBuilding[] {
  return Array.from({ length: n }, (_, i) => ({ id: `h${x0}-${i}`, cls: 'house', h: null, floors: null, rings: [rect(x0 + i * 16, 0, 11, 9)] }));
}
const buildings = [...street(0, 40), ...street(1700, 12)];
const city = { bounds: { minX: -100, maxX: 2000, minZ: -100, maxZ: 100 }, buildings,
  roads: [{ cls: 'residential', name: 'Lab St', bridge: false, tunnel: false, pts: [[-100, 20], [2000, 20]] }], rail: [] } as unknown as TerrainCity;
const tris = (o: THREE.Object3D) => { let n = 0; o.traverse(m => { if (m instanceof THREE.Mesh) n += (m.geometry.index ?? m.geometry.getAttribute('position')).count / 3; }); return n; };

function make(force?: 'near' | 'far') {
  const homes = residential(city, undefined, () => 0, () => 0, 'low');
  return houseLod({ houses: homes.city.buildings.filter(b => homes.isHouse(b.id)), bounds: city.bounds, ground: () => 0,
    foundation: () => 0, near: homes.finishFor, far: homes.farFinishFor, roofUnits: 3, force });
}

test('a far house is a fraction of a near one', () => {
  const near = make('near'), far = make('far');
  const perNear = tris(near.group) / buildings.length, perFar = tris(far.group) / buildings.length;
  console.log(`house triangles: near ${perNear.toFixed(0)}, far ${perFar.toFixed(0)}`);
  expect(perFar).toBeLessThan(perNear / 3);
  near.dispose(); far.dispose();
});

test('far holiday points use existing triangles on opposite slopes and survive the block merge', () => {
  const homes = residential(city, undefined, () => 0, () => 0, 'low');
  const plain = make();
  const lit = houseLod({
    houses: homes.city.buildings.filter(b => homes.isHouse(b.id)), bounds: city.bounds, ground: () => 0,
    foundation: () => 0, near: homes.finishFor, roofUnits: 3,
    far: b => ({ ...homes.farFinishFor(b)!, farHolidayPoint: true }),
  });
  try {
    expect(tris(lit.group)).toBe(tris(plain.group));
    const block = lit.group.children.find((o): o is HouseBlock => o instanceof HouseBlock)!;
    const style = Array.from(block.merged.geometry.getAttribute('aStyle').array);
    const normal = block.merged.geometry.getAttribute('normal');
    const markers = style.flatMap((n, i) => n === -7 ? [i] : []);
    expect(markers).toHaveLength(2 * buildings.length);
    for (let i = 0; i < markers.length; i += 2) {
      const [a, b] = [markers[i], markers[i + 1]];
      expect(style.slice(a, a + 3)).toEqual([-7, -8, -9]);
      expect(style.slice(b, b + 3)).toEqual([-7, -8, -9]);
      expect(normal.getX(a) * normal.getX(b) + normal.getZ(a) * normal.getZ(b)).toBeLessThan(0);
    }
  } finally {
    plain.dispose();
    lit.dispose();
  }
});

test('builds only far houses until a camera comes within range of a tile, then the near version there alone', () => {
  const lod = make();
  expect(lod.tiles).toHaveLength(2);
  expect(lod.tiles.every(t => !t.nearWorld)).toBe(true);
  const camera = new THREE.PerspectiveCamera();
  // Far from both tiles: nothing near is built.
  camera.position.set(900, 3000, 0); camera.updateMatrixWorld();
  lod.group.updateMatrixWorld(true);
  takeHouseLodChange();
  for (const t of lod.tiles) t.update(camera);
  expect(lod.tiles.every(t => !t.nearWorld)).toBe(true);
  // Over the first street: only its tile builds near, and shows it.
  camera.position.set(90, 150, 0); camera.updateMatrixWorld();
  takeHouseLodChange();
  for (const t of lod.tiles) t.update(camera);
  expect(lod.tiles.map(t => !!t.nearWorld)).toEqual([true, false]);
  expect(lod.tiles[0].near.visible).toBe(true);
  expect(lod.tiles[0].farWorld.group.visible).toBe(false);
  expect(SWITCH_M).toBeGreaterThanOrEqual(TILE_M);
  lod.dispose();
});

test('measures the switch to the nearest house, builds one tile per frame, and clips new near houses like the far ones', () => {
  const lod = make();
  const camera = new THREE.PerspectiveCamera();
  const plane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  lod.tiles.forEach(t => t.farWorld.group.traverse(m => { if (m instanceof THREE.Mesh) (m.material as THREE.Material).clippingPlanes = [plane]; }));
  // 850 m from the end of the first street but about 1.17 km from its middle: near, by the nearest house.
  camera.position.set(-850, 0, 0); camera.updateMatrixWorld();
  takeHouseLodChange();
  lod.tiles[0].update(camera);
  expect(lod.tiles[0].nearWorld).not.toBeNull();
  expect(takeHouseLodChange()).toBe(true);
  lod.tiles[0].nearWorld!.group.traverse(m => { if (m instanceof THREE.Mesh) expect((m.material as THREE.Material).clippingPlanes).toEqual([plane]); });
  lod.dispose();
  // Both tiles of a fresh set in range in one frame: the second waits for the next frame.
  const fresh = make();
  camera.position.set(1200, 0, 0); camera.updateMatrixWorld();
  takeHouseLodChange();
  fresh.tiles[0].update(camera); fresh.tiles[1].update(camera);
  expect(fresh.tiles.map(t => !!t.nearWorld)).toEqual([true, false]);
  expect(fresh.tiles[1].farWorld.group.visible).toBe(true);
  takeHouseLodChange();
  fresh.tiles[1].update(camera);
  expect(fresh.tiles[1].nearWorld).not.toBeNull();
  fresh.dispose();
});

test('draws a block of far tiles as one mesh, and each tile on its own once one comes near', () => {
  const lod = make();
  const blocks = lod.group.children.filter((c): c is HouseBlock => c instanceof HouseBlock);
  expect(blocks).toHaveLength(1);
  const [b] = blocks;
  const camera = new THREE.PerspectiveCamera();
  const drawn = () => { const out: THREE.Mesh[] = []; lod.group.traverseVisible(m => { if (m instanceof THREE.Mesh) out.push(m); }); return out; };
  camera.position.set(900, 3000, 0); camera.updateMatrixWorld();
  lod.group.updateMatrixWorld(true);
  takeHouseLodChange();
  b.update(camera);
  expect(drawn()).toEqual([b.merged]);
  expect(b.merged.userData.building).toBe(true);
  // The tiles' far meshes are ranges of the block's buffer.
  const ranges = lod.tiles.map(t => (t.farWorld.group.children[0] as THREE.Mesh).geometry);
  expect(ranges.every(g => g.attributes.position === b.merged.geometry.attributes.position)).toBe(true);
  expect(ranges.reduce((n, g) => n + g.drawRange.count, 0)).toBe(b.merged.geometry.drawRange.count);
  camera.position.set(90, 150, 0); camera.updateMatrixWorld();
  takeHouseLodChange();
  b.update(camera);
  expect(b.merged.visible).toBe(false);
  expect(lod.tiles[0].near.visible).toBe(true);
  expect(lod.tiles[1].farWorld.group.visible).toBe(true);
  lod.dispose();
});

test('stores far houses as bytes, within a byte step of the floats', () => {
  const far = make('far');
  far.group.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh) return;
    expect(m.geometry.getAttribute('color').array).toBeInstanceOf(Uint8Array);
    expect(m.geometry.getAttribute('normal').array).toBeInstanceOf(Int8Array);
    expect(m.geometry.getAttribute('aStyle').array).toBeInstanceOf(Int8Array);
  });
  far.dispose();
  // compactFar on known floats: colours and normals within one byte step, style ids exact.
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute([.0031, .5, 1, .2, .7, .9, 0, .33, .66], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, .6, .8, 0, -.7071, 0, .7071], 3));
  g.setAttribute('aStyle', new THREE.Float32BufferAttribute([-2, 0, 5], 1));
  const group = new THREE.Group();
  group.add(new THREE.Mesh(g));
  const floats = { color: [...g.getAttribute('color').array], normal: [...g.getAttribute('normal').array] };
  compactFar({ group } as unknown as Parameters<typeof compactFar>[0]);
  const col = g.getAttribute('color'), nor = g.getAttribute('normal');
  floats.color.forEach((v, i) => expect(Math.abs((col.array[i] as number) / 255 - v)).toBeLessThanOrEqual(.5 / 255 + 1e-9));
  floats.normal.forEach((v, i) => expect(Math.abs((nor.array[i] as number) / 127 - v)).toBeLessThanOrEqual(.5 / 127 + 1e-9));
  expect([...g.getAttribute('aStyle').array]).toEqual([-2, 0, 5]);
});

test('stops far houses casting shadows past a long orbit, and starts again', () => {
  const lod = make('far');
  const casters = () => { let n = 0; lod.group.traverse(m => { if ((m as THREE.Mesh).isMesh && m.castShadow) n++; }); return n; };
  const all = casters();
  expect(all).toBeGreaterThan(0);
  lod.setDetail({ houseShadows: false });
  expect(casters()).toBe(0);
  lod.setDetail({ houseShadows: true });
  expect(casters()).toBe(all);
  lod.dispose();
});

test('draws every house past the very-far orbit as one outward-facing box, in one mesh', () => {
  const homes = residential(city, undefined, () => 0, () => 0, 'low');
  const houses = homes.city.buildings.filter(b => homes.isHouse(b.id));
  const lod = houseLod({ houses, bounds: city.bounds, ground: () => 0, foundation: () => 0, near: homes.finishFor, far: homes.farFinishFor,
    roofUnits: 3, box: b => homes.boxOf(b.id) });
  const farFar = lod.group.getObjectByName('houses (far-far)') as THREE.Mesh;
  expect(farFar).toBeDefined();
  expect(farFar.visible).toBe(false);
  expect(lod.boxes.every(b => b.style === 17)).toBe(true);
  expect([...farFar.geometry.getAttribute('aStyle').array.slice(0, 30)]).toEqual([...Array(24).fill(17), ...Array(6).fill(-1)]);
  // Ten triangles a house.
  expect(farFar.geometry.getAttribute('position').count / 3).toBe(houses.length * 10);
  // Every face's normal points away from its own house's centre (walls) or up (tops).
  const p = farFar.geometry.getAttribute('position'), n = farFar.geometry.getAttribute('normal');
  for (let f = 0; f < p.count / 3; f++) {
    // Normalized attribute: getX/getY/getZ already return −1…1.
    const i = f * 3, ny = n.getY(i);
    if (ny > .9) continue;
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    // The face's own house: the nearest box centre.
    const [hx, hz] = houses.map(h => homes.boxOf(h.id)!.centre).reduce((a, q) => Math.hypot(q[0] - cx, q[1] - cz) < Math.hypot(a[0] - cx, a[1] - cz) ? q : a);
    expect(n.getX(i) * (cx - hx) + n.getZ(i) * (cz - hz)).toBeGreaterThan(0);
  }
  lod.setDetail({ farHouses: true });
  expect(farFar.visible).toBe(true);
  expect(lod.group.children.filter(c => c !== farFar).every(c => !c.visible)).toBe(true);
  lod.setDetail({ farHouses: false });
  expect(farFar.visible).toBe(false);
  lod.dispose();
});

test('raises a far-far box to a hillside house fitted floor', () => {
  const homes = residential(city, undefined, () => 0, () => 0, 'low');
  const houses = homes.city.buildings.filter(b => homes.isHouse(b.id)).map((b, i) => i === 0 ? { ...b, floorY: 4 } : b);
  const lod = houseLod({ houses, bounds: city.bounds, ground: () => 0, foundation: () => 0, near: homes.finishFor, far: homes.farFinishFor,
    roofUnits: 3, box: b => homes.boxOf(b.id) });
  const g = (lod.group.getObjectByName('houses (far-far)') as THREE.Mesh).geometry.getAttribute('position');
  // The first house's ten triangles: its walls still start at the foundation (0) and its top
  // sits on the fitted floor plus the box height.
  const ys = Array.from({ length: 30 }, (_, i) => g.getY(i));
  expect(Math.min(...ys)).toBe(0);
  expect(Math.max(...ys)).toBeCloseTo(4 + homes.boxOf(houses[0].id)!.height);
  lod.dispose();
});

test('keeps a forced house version at every distance (no far-far form)', () => {
  const homes = residential(city, undefined, () => 0, () => 0, 'low');
  const lod = houseLod({ houses: homes.city.buildings.filter(b => homes.isHouse(b.id)), bounds: city.bounds, ground: () => 0, foundation: () => 0,
    near: homes.finishFor, far: homes.farFinishFor, roofUnits: 3, box: b => homes.boxOf(b.id), force: 'far' });
  expect(lod.group.getObjectByName('houses (far-far)')).toBeUndefined();
  lod.setDetail({ farHouses: true });
  expect(lod.group.children.every(c => c.visible)).toBe(true);
  lod.dispose();
});

test('exports one far box per house for the far-board mesh, matching the far-far boxes', () => {
  const homes = residential(city, undefined, () => 0, () => 0, 'low');
  const houses = homes.city.buildings.filter(b => homes.isHouse(b.id));
  const lod = houseLod({ houses, bounds: city.bounds, ground: () => 0, foundation: () => 0, near: homes.finishFor, far: homes.farFinishFor,
    roofUnits: 3, box: b => homes.boxOf(b.id) });
  expect(lod.boxes).toHaveLength(houses.length);
  const p = (lod.group.getObjectByName('houses (far-far)') as THREE.Mesh).geometry.getAttribute('position');
  lod.boxes.forEach((b, i) => {
    const src = homes.boxOf(houses.find(h => homes.boxOf(h.id)!.centre[0] === b.cx && homes.boxOf(h.id)!.centre[1] === b.cz)!.id)!;
    expect([b.hx, b.hz, b.y1 - b.y0]).toEqual([src.long, src.half, src.height]);
    expect(Math.hypot(b.ux, b.uz)).toBeCloseTo(1);
    // Every vertex of the house's ten triangles lies inside its exported box.
    for (let v = i * 30; v < i * 30 + 30; v++) {
      const dx = p.getX(v) - b.cx, dz = p.getZ(v) - b.cz;
      expect(Math.abs(dx * b.ux + dz * b.uz)).toBeLessThanOrEqual(b.hx + 1e-3);
      expect(Math.abs(-dx * b.uz + dz * b.ux)).toBeLessThanOrEqual(b.hz + 1e-3);
    }
  });
  // Colours are linear 0–1 floats, the roof apart from the walls.
  expect(lod.boxes.every(b => [b.r, b.g, b.b, b.roof.r, b.roof.g, b.roof.b].every(c => c >= 0 && c <= 1))).toBe(true);
  lod.dispose();
});

test('exports no far boxes without a box source (the high tier)', () => {
  const homes = residential(city, undefined, () => 0, () => 0, 'low');
  const lod = houseLod({ houses: homes.city.buildings.filter(b => homes.isHouse(b.id)), bounds: city.bounds, ground: () => 0, foundation: () => 0,
    near: homes.finishFor, far: homes.farFinishFor, roofUnits: 3 });
  expect(lod.boxes).toEqual([]);
  lod.dispose();
});

test('frees a near version once it has been hidden and far away a while, and builds it again on return (2c)', () => {
  let now = 0;
  const spy = vi.spyOn(performance, 'now').mockImplementation(() => now);
  try {
    const lod = make();
    const tile = lod.tiles[0];
    const camera = new THREE.PerspectiveCamera();
    const at = (x: number) => { camera.position.set(x, 150, 0); camera.updateMatrixWorld(); takeHouseLodChange(); tile.update(camera); };
    at(90);
    expect(tile.nearWorld).not.toBeNull();
    const built = tile.nearWorld!;
    // Just past the switch but inside the free band: hidden, kept however long.
    at(-SWITCH_M * 1.15);
    expect(tile.near.visible).toBe(false);
    now += FREE_AFTER_MS * 4; at(-SWITCH_M * 1.15);
    expect(tile.nearWorld).toBe(built);
    // Past the free band: kept for FREE_AFTER_MS, then freed (geometry disposed, the shadow map told).
    at(-SWITCH_M * (FREE_AT + 0.2));
    now += FREE_AFTER_MS - 1; at(-SWITCH_M * (FREE_AT + 0.2));
    expect(tile.nearWorld).toBe(built);
    let disposed = 0;
    built.group.traverse(m => { if (m instanceof THREE.Mesh) m.geometry.addEventListener('dispose', () => disposed++); });
    now += 2; takeHouseLodChange(); at(-SWITCH_M * (FREE_AT + 0.2));
    expect(tile.nearWorld).toBeNull();
    expect(disposed).toBeGreaterThan(0);
    expect(tile.near.children).toHaveLength(0);
    // Back in range: built again and shown.
    at(90);
    expect(tile.nearWorld).not.toBeNull();
    expect(tile.near.visible).toBe(true);
    lod.dispose();
  } finally { spy.mockRestore(); }
});

test('the wide view frees near houses even on a tile still showing them (a one-frame camera jump)', () => {
  const lod = make();
  const tile = lod.tiles[0];
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(90, 150, 0); camera.updateMatrixWorld(); takeHouseLodChange();
  tile.update(camera);
  expect(tile.isNear).toBe(true);
  lod.setDetail({ farHouses: true });
  expect(tile.nearWorld).toBeNull();
  expect(tile.isNear).toBe(false);
  lod.dispose();
});

/** A frame the test hands out by hand; a zero budget makes every step its own frame. */
function frames() {
  let wake: (() => void) | null = null;
  const settle = () => new Promise<void>(r => setTimeout(r, 0));
  return {
    slicing: { budgetMs: () => 0, nextFrame: () => new Promise<void>(r => { wake = r; }) },
    async run(max = Infinity) {
      let n = 0;
      await settle();
      while (wake && n < max) { const w: () => void = wake; wake = null; w(); n++; await settle(); }
      return n;
    },
  };
}
const sliced = (slicing: ReturnType<typeof frames>['slicing']) => {
  const homes = residential(city, undefined, () => 0, () => 0, 'low');
  return houseLod({ houses: homes.city.buildings.filter(b => homes.isHouse(b.id)), bounds: city.bounds, ground: () => 0,
    foundation: () => 0, near: homes.finishFor, far: homes.farFinishFor, roofUnits: 3, slicing });
};
const shape = (o: THREE.Object3D) => {
  const out: unknown[] = [];
  o.traverse(m => { if (m instanceof THREE.Mesh) out.push(Object.entries(m.geometry.attributes).map(([n, a]) => [n, Array.from((a as THREE.BufferAttribute).array)])); });
  return out;
};

test('spreads a near build over frames and keeps the far houses up until it is done', async () => {
  const f = frames(), lod = sliced(f.slicing);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(90, 150, 0); camera.updateMatrixWorld();
  const [tile] = lod.tiles;
  tile.update(camera);
  takeHouseLodChange();
  expect(tile.nearWorld).toBeNull();
  expect(tile.farWorld.group.visible).toBe(true);
  expect(await f.run(2)).toBe(2);
  tile.update(camera);
  expect(tile.nearWorld).toBeNull();
  expect(tile.farWorld.group.visible).toBe(true);
  await f.run();
  // Built, but shown only by an update, which reports the swap.
  expect(tile.nearWorld).not.toBeNull();
  takeHouseLodChange();
  tile.update(camera);
  expect(tile.isNear).toBe(true);
  expect(tile.farWorld.group.visible).toBe(false);
  expect(takeHouseLodChange()).toBe(true);
  // Same geometry as the one-task build.
  const whole = make();
  whole.tiles[0].ensureNear();
  expect(shape(tile.nearWorld!.group)).toEqual(shape(whole.tiles[0].nearWorld!.group));
  lod.dispose(); whole.dispose();
});

test('builds one tile at a time, and drops a build that is no longer wanted', async () => {
  const f = frames(), lod = sliced(f.slicing);
  const camera = new THREE.PerspectiveCamera();
  const at = (x: number, y: number) => { camera.position.set(x, y, 0); camera.updateMatrixWorld(); };
  const [a, b] = lod.tiles;
  const update = () => { takeHouseLodChange(); a.update(camera); b.update(camera); };
  // Both in range: only the first builds until it is done.
  at(1200, 0); update();
  await f.run(); update();
  expect([!!a.nearWorld, !!b.nearWorld]).toEqual([true, false]);
  await f.run(); update();
  expect([!!a.nearWorld, !!b.nearWorld]).toEqual([true, true]);
  a.freeNear(true); b.freeNear(true);
  // Cancelled by leaving, by freeing (the very wide view) and by disposal.
  for (const cancel of [() => { at(90, 3000); a.update(camera); }, () => a.freeNear(true), () => lod.dispose()]) {
    at(90, 150); takeHouseLodChange(); a.update(camera);
    await f.run(1);
    cancel();
    await f.run();
    expect(a.nearWorld).toBeNull();
    expect(a.near.children).toHaveLength(0);
  }
});

test('a season flip frees hidden near houses and rebuilds shown ones', () => {
  const lod = make();
  const camera = new THREE.PerspectiveCamera();
  const at = (x: number, y: number) => { camera.position.set(x, y, 0); camera.updateMatrixWorld(); lod.group.updateMatrixWorld(true); takeHouseLodChange(); };
  at(90, 150);
  lod.tiles[0].update(camera);
  const first = lod.tiles[0].nearWorld;
  expect(first).not.toBeNull();
  // Shown: the next update replaces it.
  showHoliday(true);
  at(90, 150);
  lod.tiles[0].update(camera);
  expect(lod.tiles[0].nearWorld).not.toBe(first);
  expect(lod.tiles[0].nearWorld).not.toBeNull();
  // Hidden but still held: the flip frees it at once, without waiting for FREE_AFTER_MS.
  at(90, SWITCH_M * 1.2);
  lod.tiles[0].update(camera);
  expect(lod.tiles[0].nearWorld).not.toBeNull();
  showHoliday(false);
  lod.dropStale();
  expect(lod.tiles[0].nearWorld).toBeNull();
  lod.dispose();
});

test('a season flip and back during a sliced build does not leave the tile current', async () => {
  const homes = residential(city, undefined, () => 0, () => 0, 'low');
  // Which houses were built while the lights were on, and which since they went out.
  const lit = new Set<string>(), after = new Set<string>();
  let flippedBack = false;
  const lod = houseLod({ houses: homes.city.buildings.filter(b => homes.isHouse(b.id)), bounds: city.bounds, ground: () => 0,
    foundation: () => 0, far: homes.farFinishFor, roofUnits: 3, slicing: { budgetMs: () => 0, nextFrame: () => new Promise<void>(r => setTimeout(r)) },
    near: b => {
      if (flippedBack) after.add(b.id);
      // Out again from inside the build, so it has straddled both flips whatever the timing.
      else if (holiday.on) { lit.add(b.id); showHoliday(false); flippedBack = true; }
      return homes.finishFor(b);
    } });
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(90, 150, 0); camera.updateMatrixWorld(); lod.group.updateMatrixWorld(true);
  const tile = lod.tiles[0];
  tile.update(camera);
  showHoliday(true);
  expect(tile.nearWorld).toBeNull();
  // The build that straddled the flips is thrown away: every house it decorated is built again.
  await vi.waitFor(() => { tile.update(camera); expect(tile.nearWorld).not.toBeNull(); });
  expect(lit.size).toBe(1);
  for (const id of lit) expect(after).toContain(id);
  const first = tile.nearWorld;
  for (let i = 0; i < 20; i++) { tile.update(camera); await new Promise(r => setTimeout(r, 10)); }
  expect(tile.nearWorld).toBe(first);
  lod.dispose();
});

test('every near and far house buffer matches the pre-slicing geometry, including packed seams', () => {
  const lod = make('near');
  try {
    const hash = createHash('sha256');
    lod.group.traverse(mesh => {
      if (!(mesh instanceof THREE.Mesh)) return;
      const g = mesh.geometry;
      const attrs: Record<string, THREE.BufferAttribute | null> = { ...g.attributes, index: g.index };
      if (mesh instanceof THREE.InstancedMesh) {
        attrs.instanceMatrix = mesh.instanceMatrix;
        attrs.instanceColor = mesh.instanceColor;
      }
      for (const [name, attr] of Object.entries(attrs)) {
        if (!attr) continue;
        const a = attr.array;
        hash.update(JSON.stringify([name, a.constructor.name, attr.itemSize, attr.normalized, a.length]));
        hash.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
      }
    });
    expect(hash.digest('hex')).toBe('f587a6347c16be11f2a4f59fdb7041b7d0f644f0e8984f39b8cef7ad64c3ab67');
  } finally { lod.dispose(); }
});
