import { readFileSync } from 'node:fs';
import { Mesh, MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { TRACK_GAUGE, TRACK_RAIL_LIFT, TRACK_BALLAST_LIFT } from '../../terrain/track-bed';
import { armourLead } from '../../city/north-profile-study';
import { GroundGrid } from '../../terrain/grid';
import { createLandmarkScene } from '../landmark-scene';
import { approachMeshName, createArmourShop, shopShellName } from './armour-shop';
import { shopRoads } from './armour-shop-plan';
import { inShopFrame, ladderLinks, leadFromR16, r16End, storageRoads } from './armour-yard-plan';
import { leadBed } from './armour-yard';

function meshesOf(model: ReturnType<typeof createArmourShop>) {
  const meshes: Mesh[] = [];
  model.group.traverse(o => { if (o instanceof Mesh) meshes.push(o); });
  return meshes;
}
function dispose(model: ReturnType<typeof createArmourShop>) {
  for (const mesh of meshesOf(model)) {
    mesh.geometry.dispose();
    (mesh.material as MeshLambertMaterial).dispose();
  }
}

function cost(mesh: Mesh) {
  return [
    mesh.geometry.getAttribute('position').count / 3,
    Object.values(mesh.geometry.attributes).reduce((bytes, attribute) => bytes + attribute.array.byteLength, 0),
  ];
}

describe('Armour shop Model Lab fixture', () => {
  it.each([[true, 1800, 97_200], [false, 4500, 243_000]] as const)(
    'keeps the shell and lamps under the offline price for low=%s',
    (low, trianglesCap, byteCap) => {
      const model = createArmourShop(low, 'shop');
      try {
        const shell = model.group.getObjectByName(shopShellName)!;
        const partCosts = shell.children.map(child => cost(child as Mesh));
        expect(partCosts).toHaveLength(2);
        expect(partCosts.reduce((n, [triangles]) => n + triangles, 0)).toBeLessThanOrEqual(trianglesCap);
        expect(partCosts.reduce((n, [, bytes]) => n + bytes, 0)).toBeLessThanOrEqual(byteCap);
        expect(meshesOf(model)).toHaveLength(3);
        const lamps = shell.children[1] as Mesh;
        const light = lamps.material as MeshLambertMaterial;
        model.setNight(0);
        expect(light.emissiveIntensity).toBe(0);
        model.setNight(1);
        expect(light.emissiveIntensity).toBeGreaterThan(0);
      } finally {
        dispose(model);
      }
    },
  );

  it.each([true, false])('keeps both rails continuous and all fourteen openings clear for low=%s', low => {
    const model = createLandmarkScene('armour-shop', low);
    try {
      model.group.updateMatrixWorld(true);
      const shell = model.group.getObjectByName(shopShellName)!;
      const track = model.group.getObjectByName(approachMeshName)!;
      const ray = new Raycaster();
      expect(shopRoads).toHaveLength(7);
      for (const { passage } of shopRoads) {
        for (const [index, [x, z]] of passage.entries()) {
          const direction = index === 0 ? 1 : -1;
          ray.far = 4;
          ray.set(new Vector3(x - direction * 2, 2.5, z), new Vector3(direction, 0, 0));
          expect(ray.intersectObject(shell, true)).toHaveLength(0);
          ray.set(new Vector3(x - direction * 2, 6, z), new Vector3(direction, 0, 0));
          expect(ray.intersectObject(shell, true).length).toBeGreaterThan(0);
          for (const offset of [-TRACK_GAUGE / 2, TRACK_GAUGE / 2]) {
            for (const dx of [-.4, .4]) {
              ray.set(new Vector3(x + dx, 1, z + offset), new Vector3(0, -1, 0));
              const [hit] = ray.intersectObject(track);
              expect(hit?.point.y).toBeCloseTo(TRACK_BALLAST_LIFT + TRACK_RAIL_LIFT, 3);
            }
          }
        }
      }
      for (const mesh of [...shell.children, track] as Mesh[]) {
        const normals = mesh.geometry.getAttribute('normal');
        for (let i = 0; i < normals.count; i++) {
          const length = Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i));
          if (!Number.isFinite(length) || length < .98) throw new Error(`Invalid face normal at vertex ${i}`);
        }
      }
    } finally {
      model.dispose();
    }
  });
});


it('connects every west shop threshold to R16 through the west ladder', () => {
  const key = (p: number[]) => p.join(',');
  const neighbors = new Map<string, Set<string>>();
  const westApproaches = shopRoads.map(({ west, passage }) => [passage[0], ...west]);
  const routes = [leadFromR16, ...ladderLinks, ...storageRoads.map(r => r.points), ...westApproaches];
  const diamonds = new Set(['28.67,-38.45', '-31.5,-33.64']);
  for (const route of routes) {
    // Skip the marked crossing node on each scissor, keeping the two chords separate.
    const nodes = route.map(key).filter(node => !diamonds.has(node));
    for (let i = 1; i < nodes.length; i++) {
      for (const [a, b] of [[nodes[i - 1], nodes[i]], [nodes[i], nodes[i - 1]]]) {
        if (!neighbors.has(a)) neighbors.set(a, new Set());
        neighbors.get(a)!.add(b);
      }
    }
  }
  const reachable = new Set([key(leadFromR16[0])]);
  for (const node of reachable) {
    for (const next of neighbors.get(node) ?? []) reachable.add(next);
  }
  for (const { way, west, passage } of shopRoads) {
    expect(reachable.has(key(passage[0])), `west threshold of way ${way}`).toBe(true);
    expect(neighbors.get(key(west.at(-1)!))?.size, `west turnout of way ${way}`).toBeGreaterThanOrEqual(3);
  }
});

it('keeps level B connected and prices only distinct stock geometry at the full and far tiers', () => {
  const key = (p: number[]) => p.join(',');
  const routes = [leadFromR16, ...ladderLinks, ...storageRoads.map(r => r.points)];
  const diamonds = new Set(['28.67,-38.45', '-31.5,-33.64']);
  const reachable = new Set([key(leadFromR16[0])]);
  const pending = new Set(routes);
  while (pending.size) {
    const next = [...pending].find(route => route.some(p => reachable.has(key(p))));
    expect(next).toBeDefined();
    for (const p of next!) if (!diamonds.has(key(p))) reachable.add(key(p));
    pending.delete(next!);
  }
  expect(storageRoads).toHaveLength(9);

  const high = createLandmarkScene('armour-shop', false);
  const low = createLandmarkScene('armour-shop', true);
  const far = createArmourShop(true, 'far');
  try {
    const stock = high.group.getObjectByName('Illustrative parked Armour Yard stock')!;
    const fullCars = stock.children as Mesh[];
    expect(fullCars).toHaveLength(12);
    expect(new Set(fullCars.map(mesh => mesh.geometry)).size).toBe(2);
    expect(fullCars.every(car => car.userData.truth === 'illustrative')).toBe(true);
    expect(high.draws).toBe(15);
    expect(high.bytes).toBeLessThanOrEqual(5_000_000);
    expect(meshesOf(far)).toHaveLength(3);
    const farBytes = meshesOf(far).reduce((n, m) => n + cost(m)[1], 0);
    expect(farBytes).toBeLessThan(low.bytes);
  } finally {
    high.dispose();
    low.dispose();
    dispose(far);
  }
});

it.each([true, false, 'far'] as const)('shares the fitted R16 rail end across %s', quality => {
  const root = new URL('../../../../pipeline/prototypes/square-board/r16/', import.meta.url);
  const grid = new GroundGrid(JSON.parse(readFileSync(new URL('ground.json', root), 'utf8')),
    Uint8Array.from(readFileSync(new URL('ground.i16', root))).buffer);
  const lead = armourLead((x, z) => grid.sample(x, z)! - grid.manifest.vertical.sceneZeroNavd88M);
  expect(r16End.chainage).toBeCloseTo(lead.line.length, 4);
  const end = lead.line.at(lead.line.length);
  const bed = lead.at(lead.line.length) + grid.manifest.vertical.sceneZeroNavd88M - 249.6;
  const model = createArmourShop(quality !== false, quality === 'far' ? 'far' : 'fan');
  try {
    const rail = model.group.getObjectByName(approachMeshName) as Mesh;
    const vertices = rail.geometry.getAttribute('position');
    for (const [offset, y] of [[-1.6, bed], [1.6, bed], [-.7625, bed + .07], [-.6725, bed + .07],
      [.6725, bed + .07], [.7625, bed + .07]]) {
      const [x, z] = inShopFrame([end.x + offset * end.nx, end.z + offset * end.nz]);
      let error = Infinity;
      for (let i = 0; i < vertices.count; i++) {
        error = Math.min(error, Math.hypot(vertices.getX(i) - x, vertices.getY(i) - y, vertices.getZ(i) - z));
      }
      expect(error).toBeLessThan(.001);
    }
    const grade = (lead.at(lead.line.length) - lead.at(lead.line.length - .001)) / .001;
    expect((leadBed(.001) - leadBed(0)) / .001).toBeCloseTo(grade, 5);
  } finally {
    dispose(model);
  }
});
