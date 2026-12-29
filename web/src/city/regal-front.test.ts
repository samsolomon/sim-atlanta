import { readFileSync } from 'node:fs';
import { Group, Matrix4, Mesh, Raycaster, Vector3, type InstancedMesh, type MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import type { GroundGrid } from '../terrain/grid';
import type { TerrainCity } from '../terrain/transport-data';
import { pointInRing } from '../vignette/geom';
import { World, type VBuilding } from '../vignette/world';
import { midtownFoundations } from './midtown-foundations';
import { batchLandmarks } from '../materials/landmark-batch';
import { boxesFromObject } from './far-board';
import { createRegalFront, frontDims, theatreParts } from './regal-front';
import { createRegalSign, regalBaseNavd88M, regalParentId, setRegalClock, southFaceZ } from './regal-sign';

const context = JSON.parse(readFileSync(
  new URL('../../../pipeline/prototypes/square-board/brookwood-south/context.json', import.meta.url), 'utf8',
)) as { buildings: VBuilding[] };
const zero = 323.8;
const buildings = midtownFoundations(context as unknown as TerrainCity, zero).buildings as VBuilding[];
const site = buildings.find(b => b.id === regalParentId)!;
const grid = { manifest: { vertical: { sceneZeroNavd88M: zero } } } as unknown as GroundGrid;
const meshes = (front: NonNullable<ReturnType<typeof createRegalFront>>) => front.group.children as Mesh[];
const points = (mesh: Mesh) => {
  const p = mesh.geometry.getAttribute('position');
  return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]);
};

describe.each([['low', 500], ['high', 1500]] as const)('Regal theatre front, %s', (quality, cap) => {
  const front = createRegalFront(buildings, site, grid, quality)!;
  const all = meshes(front).flatMap(points);

  it('keeps inside the triangle budget', () => {
    expect(all.length / 3).toBeLessThanOrEqual(cap);
  });

  it('stays inside the mapped arch height and leaves the sign in the clear', () => {
    expect(Math.max(...all.map(p => p[1]))).toBeLessThanOrEqual(site.floorY! + 27);
    const sign = createRegalSign(context.buildings, zero, quality)!;
    const { x, y, z } = sign.group.position;
    // Nothing of the front stands between the main sign and 19th Street above the vault and marquee.
    for (let i = 0; i < all.length; i += 3) {
      const tri = all.slice(i, i + 3);
      const span = (axis: number) => [Math.min(...tri.map(p => p[axis])), Math.max(...tri.map(p => p[axis]))];
      const [x0, x1] = span(0), [y0, y1] = span(1);
      const near = x1 > x - 5.2 && x0 < x + 5.2 && y1 > y - 1.05 && y0 < y + 1.05 && span(2)[1] > z;
      expect(near, JSON.stringify(tri)).toBe(false);
    }
  });

  it('draws the marquee band on the mapped front edge, the recessed centre included', () => {
    const curve = site.parts!.find(p => p.id === 'osm:way:1562299156')!.rings[0];
    const screen = meshes(front)[3];
    const height = regalBaseNavd88M - zero + (frontDims.marquee.bottom + frontDims.marquee.top) / 2;
    front.group.updateMatrixWorld(true);
    // -427 is between the two notches cut into the back of the marquee's part.
    for (const x of [-427, -443, -435, -419, -411]) {
      const [hit] = new Raycaster(new Vector3(x, height, -4300), new Vector3(0, 0, -1)).intersectObject(screen);
      expect(hit?.point.z, `x = ${x}`).toBeCloseTo(southFaceZ(curve, x), 0);
    }
  });

  it('keeps the marquee in front of everything else at its height', () => {
    const [shellMesh] = meshes(front);
    const body = points(shellMesh);
    const lip = Math.max(...meshes(front).slice(1).flatMap(points).map(p => p[2]));
    // Nothing near the middle of the marquee band stands south of its lit face.
    const band = body.filter(p => Math.abs(p[0] + 427) < 8 && p[1] < site.floorY! + 6);
    expect(Math.max(...band.map(p => p[2]))).toBeLessThanOrEqual(lip + 0.01);
  });

  it('replaces the theatre parts only and keeps the shell', () => {
    const after = front.buildings.find(b => b.id === regalParentId)!;
    expect(after.rings).toBe(site.rings);
    expect(after.parts!.map(p => p.id)).toEqual(site.parts!.map(p => p.id));
    expect(after.parts!.filter(p => p.replaced).map(p => p.id).sort()).toEqual([...theatreParts].sort());
    expect(front.buildings.filter(b => b.id !== regalParentId)).toEqual(buildings.filter(b => b !== site));
  });

  // The white placeholder shows these masses until the row mounts, so a tall one out over the low
  // frontage would visibly shrink (it did: one mass at crest height from flank to flank).
  it('gives the placeholder masses that stay as low as what mounts', () => {
    const masses = boxesFromObject(front.group, front.group, 3, true);
    const south = (b: (typeof masses)[number]) => b.cz + Math.abs(b.ux) * b.hz + Math.abs(b.uz) * b.hx;
    const crest = frontDims.datumNavd88M - zero + frontDims.parapet.crest;
    expect(Math.max(...masses.map(b => b.y1))).toBeCloseTo(crest, 1);
    for (const b of masses) {
      // Only the arch wall, well back from the street, stands above the vault.
      if (b.y1 > regalBaseNavd88M - zero + frontDims.marquee.top + frontDims.vault.rise + 0.1) expect(south(b)).toBeLessThan(-4413);
      // Out at the marquee's lip nothing stands above the marquee.
      if (south(b) > -4402) expect(b.y1).toBeLessThanOrEqual(regalBaseNavd88M - zero + frontDims.marquee.top + 0.1);
    }
  });

  it('puts its lights out with the cinema', () => {
    const lamps = meshes(front)[1].material as MeshLambertMaterial;
    setRegalClock(Date.parse('2026-12-14T22:00:00-05:00'));
    const glass = meshes(front)[2].material as MeshLambertMaterial;
    front.setNight(1);
    expect(lamps.emissiveIntensity).toBeGreaterThan(0);
    // The lobby glow behind the arch is faint beside the marquee.
    expect(glass.emissiveIntensity).toBeGreaterThan(0);
    expect(glass.emissiveIntensity).toBeLessThan(lamps.emissiveIntensity / 3);
    const screen = meshes(front)[3].material as MeshLambertMaterial;
    expect(screen.emissiveIntensity).toBeGreaterThan(0);
    // Nothing emits by day, and the three lit meshes keep the same flags: that is what lets the
    // landmark batch draw them as one.
    front.setNight(0);
    for (const lit of [lamps, glass, screen]) expect(lit.emissiveIntensity).toBe(0);
    const [first, ...rest] = meshes(front).slice(1);
    for (const mesh of rest) expect([mesh.castShadow, mesh.receiveShadow]).toEqual([first.castShadow, first.receiveShadow]);
    front.setNight(1);
    setRegalClock(Date.parse('2026-12-15T00:30:00-05:00'));
    front.setNight(1);
    expect(lamps.emissiveIntensity).toBe(0);
    expect(glass.emissiveIntensity).toBe(0);
    expect(screen.emissiveIntensity).toBe(0);
  });
});

// Rooftop equipment is placed from one random sequence per building, so a replaced part has to make
// its draws and emit nothing.
it('leaves every other part of the shell exactly as drawn before', () => {
  const build = (b: VBuilding) => {
    const bounds = { minX: -600, maxX: -300, minZ: -4500, maxZ: -4350 };
    const w = new World({ bounds, buildings: [b], roads: [], rail: [] }, null, { cityFacades: true, terrain: 'flat', clumps: 1, lightMapMax: 256 });
    w.buildBuildings(() => 0, 8, undefined, 'high');
    return w;
  };
  const draw = (b: VBuilding) => {
    return build(b).group.children.filter((o): o is Mesh => (o as Mesh).isMesh).map(m =>
      Array.from(m.geometry.getAttribute('position').array, v => Math.round(v * 100)).join());
  };
  const after = createRegalFront(buildings, site, grid, 'high')!.buildings.find(b => b.id === regalParentId)!;
  // The same shell with each replaced part emptied by hand: the same triangles, minus theirs.
  const triangles = (strings: string[]) => new Set(strings[0].split(',').join(' ').match(/(\S+ ){8}\S+/g));
  const before = triangles(draw(site)), kept = triangles(draw(after));
  expect(kept.size).toBeLessThan(before.size);
  for (const t of kept) expect(before.has(t)).toBe(true);

  // The units are instances, which the vertices above do not show. Every one on a part that is
  // still drawn stands exactly where it did with nothing replaced.
  const units = (b: VBuilding) => build(b).group.children.filter((o): o is InstancedMesh => (o as InstancedMesh).isInstancedMesh)
    .flatMap(mesh => Array.from({ length: mesh.count }, (_, k) => {
      const m = new Matrix4();
      mesh.getMatrixAt(k, m);
      return m.elements.map(v => Math.round(v * 100) / 100);
    }));
  const replaced = after.parts!.filter(p => p.replaced);
  const retained = units(site).filter(e => !replaced.some(p => pointInRing(e[12], e[14], p.rings[0])));
  expect(retained.length).toBeGreaterThan(0);
  expect(units(after)).toEqual(retained);
});

// From the blade to the east corner, 19th sees only the theatre front's blank walls.
it.each(['low', 'high'] as const)('leaves no generic window wall on the 19th Street frontage, %s', (quality) => {
  const front = createRegalFront(buildings, site, grid, quality)!;
  const after = front.buildings.find(b => b.id === regalParentId)!;
  const w = new World({ bounds: { minX: -600, maxX: -300, minZ: -4500, maxZ: -4350 }, buildings: [after], roads: [], rail: [] },
    null, { cityFacades: true, terrain: 'flat', clumps: 1, lightMapMax: 256 });
  w.buildBuildings(() => site.floorY!, 8, undefined, quality);
  front.group.updateMatrixWorld(true);
  w.group.updateMatrixWorld(true);
  const own = new Set<unknown>(front.group.children);
  const targets = [...front.group.children, ...w.group.children.filter(o => (o as Mesh).isMesh)];
  const seen: string[] = [];
  for (let x = -461.7; x < -391.5; x += 1.3) for (const h of [1, 3, 5, 9, 14]) {
    const [hit] = new Raycaster(new Vector3(x, site.floorY! + h, -4300), new Vector3(0, 0, -1)).intersectObjects(targets, false);
    if (hit && hit.point.z > -4422 && !own.has(hit.object)) seen.push(`x ${x.toFixed(1)} h ${h} z ${hit.point.z.toFixed(2)}`);
  }
  expect(seen).toEqual([]);
});

// The front ships before the Atlantic Station deck, which raises this shell's floor to its level.
it.each([['off', 0], ['on', 1]] as const)('keeps the sign clear and the roof line where it is with the deck %s', (_, deck) => {
  const raised = deck ? { ...site, floorY: regalBaseNavd88M - zero } : site;
  const front = createRegalFront(buildings.map(b => b === site ? raised : b), raised, grid, 'high')!;
  const all = meshes(front).flatMap(points);
  const sign = createRegalSign(context.buildings, zero, 'high')!.group.position;
  // The crest is an absolute height, and nothing of the front reaches into the letters.
  expect(Math.max(...all.map(p => p[1]))).toBeCloseTo(frontDims.datumNavd88M - zero + frontDims.parapet.crest, 2);
  const inFront = all.filter(p => Math.abs(p[0] - sign.x) < 5.2
    && Math.abs(p[1] - sign.y) < 1.05 && p[2] > sign.z);
  expect(inFront).toEqual([]);
  // The marquee hangs from the street base either way.
  const lamps = meshes(front).slice(3).flatMap(points);
  expect(Math.min(...lamps.map(p => p[1]))).toBeCloseTo(regalBaseNavd88M - zero + frontDims.marquee.bottom + 0.3, 2);
  // The flanks stand on the fitted floor, so the deck lifts their roofs and parapets by 1.25 m.
  const floor = frontDims.datumNavd88M - zero + deck * 1.25;
  const [shellMesh] = meshes(front);
  const body = points(shellMesh);
  const spans = (shellMesh.userData.massSpans as [number, number][]).slice(-2);
  for (const [i, id] of ['osm:way:1562299160', 'osm:way:1562299161'].entries()) {
    const { h } = site.parts!.find(p => p.id === id)!;
    const flank = body.slice(...spans[i]);
    // Its walls are upright, so its only level triangles are the roof.
    const roof = flank.filter((_, k) => new Set(flank.slice(k - k % 3, k - k % 3 + 3).map(p => p[1])).size === 1);
    expect(roof.length, id).toBeGreaterThan(0);
    for (const p of roof) expect(p[1], id).toBeCloseTo(floor + h, 2);
    expect(Math.max(...flank.map(p => p[1])), id).toBeCloseTo(floor + h + (h > 6 ? 1.1 : 0), 2);
  }
});

// The batcher tells lights apart by sampling them when the row loads. After closing time all three
// read dark, and merged under one material they would light as one for the rest of the session.
it('lights the lamps, lobby glow and screen apart after a load at 00:30', () => {
  setRegalClock(Date.parse('2026-12-15T00:30:00-05:00'));
  const front = createRegalFront(buildings, site, grid, 'high')!;
  const container = new Group();
  container.add(front.group);
  const batches = batchLandmarks([front], container);
  container.add(batches.group);
  setRegalClock(Date.parse('2026-12-15T22:00:00-05:00'));
  front.setNight(1);
  batches.sync();
  // What the batch draws emits: its glow ranges, or each material's own light.
  const emitted = new Set<string>();
  let ranges = 0;
  batches.group.traverse(o => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    const material = mesh.material as MeshLambertMaterial;
    const glow = material.userData.facade?.glow;
    ranges += glow?.count.value ?? 0;
    const e = material.emissive, k = material.emissiveIntensity;
    const lights: number[][] = glow?.count.value
      ? Array.from({ length: glow.count.value }, (_, i) => [0, 1, 2].map(c => glow.rgb.value[i * 3 + c] + [e.r, e.g, e.b][c] * k))
      : [[e.r * k, e.g * k, e.b * k]];
    for (const rgb of lights) if (rgb.some(v => v > 1e-4)) emitted.add(rgb.map(v => v.toFixed(3)).join());
  });
  expect(emitted.size).toBe(3);
  // Still the one lit-wall draw, a glow range each.
  expect(ranges).toBe(3);
  setRegalClock(Date.parse('2026-12-15T22:00:00-05:00'));
});
