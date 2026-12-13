import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { World } from './world';

/** A small board of broadleaf trees (colour seeds ≥ 0.26 are deciduous). */
function grove() {
  const w = new World({ bounds: { minX: 0, maxX: 200, minZ: 0, maxZ: 200 }, buildings: [], roads: [], rail: [] }, null, { terrain: 'flat', clumps: 3, lightMapMax: 64 });
  w.realTrees = Array.from({ length: 12 }, (_, i) => [20 + (i % 4) * 40, 30 + Math.floor(i / 4) * 50, 12, 4] as [number, number, number, number]);
  w.buildTrees(new THREE.OctahedronGeometry(1));
  w.trees.forEach((t, i) => { t.c = 0.3 + (i * 0.05) % 0.6; });
  const branches = () => {
    let b: THREE.InstancedMesh | undefined;
    w.group.traverse(o => { if (o instanceof THREE.InstancedMesh && o.geometry.attributes.color && !(o.material as THREE.MeshLambertMaterial).flatShading && (o.material as THREE.MeshLambertMaterial).vertexColors) b = o; });
    return b!;
  };
  return { w, branches };
}

describe('generic tree branch skeletons', () => {
  it('skip drawing under full summer leaf and return when leaves thin or drop', () => {
    const { w, branches } = grove();
    w.setSeason(180);
    expect(branches().visible).toBe(false);
    w.setSeason(15);
    expect(branches().visible).toBe(true);
    w.setSeason(335);
    expect(branches().visible).toBe(true);
  });

  it('hide for far views and stop casting shadows on request', () => {
    const { w, branches } = grove();
    w.setSeason(15);
    w.setDetail({ farTrees: true, branchShadows: false });
    expect(branches().visible).toBe(false);
    expect(branches().castShadow).toBe(false);
    w.setDetail({ farTrees: false });
    expect(branches().visible).toBe(true);
    // Season changes keep the far-view choice.
    w.setDetail({ farTrees: true });
    w.setSeason(16);
    expect(branches().visible).toBe(false);
  });
});

describe('branch instances', () => {
  it('draw only for thinning broadleaves, never pines or magnolias', () => {
    const { w, branches } = grove();
    // Make a third of the grove evergreen.
    w.trees.forEach((t, i) => { if (i % 3 === 0) t.c = 0.1; });
    w.setSeason(15); // winter: every broadleaf bare
    const broadleaves = w.trees.filter(t => t.c >= 0.26).length;
    expect(branches().count).toBe(broadleaves);
    w.setSeason(180);
    expect(branches().count).toBe(0);
  });
});

describe('named crown sizes', () => {
  it('enlarge broadleaves past the usual cap without changing any colour seed', () => {
    const build = (big: boolean) => {
      const w = new World({ bounds: { minX: 0, maxX: 400, minZ: 0, maxZ: 400 }, buildings: [], roads: [], rail: [] }, null, { terrain: 'flat', clumps: 3, lightMapMax: 64 });
      w.realTrees = Array.from({ length: 30 }, (_, i) => [20 + (i % 6) * 60, 20 + Math.floor(i / 6) * 70, 12, 4] as [number, number, number, number]);
      if (big) w.crownSize = () => ({ h: 30, r: 13 });
      w.buildTrees();
      return w.trees;
    };
    const plain = build(false), big = build(true);
    expect(big.map(t => t.c)).toEqual(plain.map(t => t.c));
    big.forEach((t, i) => {
      if (t.c >= 0.26) {
        expect(t.s).toBeGreaterThan(4.5);
        // A real trunk: at least a quarter of the 30 m height.
        expect(t.th!).toBeGreaterThanOrEqual(30 * 0.25 - 1e-9);
      } else {
        expect(t.s).toBe(plain[i].s);
        expect(t.th).toBe(plain[i].th);
      }
    });
  });

  it('make a planted broadleaf deciduous whatever seed it drew', () => {
    const w = new World({ bounds: { minX: 0, maxX: 400, minZ: 0, maxZ: 400 }, buildings: [], roads: [], rail: [] }, null, { terrain: 'flat', clumps: 3, lightMapMax: 64 });
    w.realTrees = Array.from({ length: 40 }, (_, i) => [10 + (i % 8) * 45, 20 + Math.floor(i / 8) * 70, 20, 8] as [number, number, number, number]);
    w.crownSize = () => ({ h: 24, r: 9, broadleaf: true });
    w.buildTrees();
    for (const t of w.trees) expect(t.c).toBeGreaterThanOrEqual(0.26);
  });
});

describe('canopy instances', () => {
  const meshes = (w: World) => w.group.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh);
  const canopyOf = (w: World) => meshes(w).find(o => o.geometry.type === 'OctahedronGeometry')!;
  /** The instances the canopy draws: matrix and colour, in order. */
  const drawn = (w: World) => {
    const c = canopyOf(w);
    return [...c.instanceMatrix.array.slice(0, c.count * 16), ...(c.count ? c.instanceColor!.array.slice(0, c.count * 3) : [])];
  };

  it('submit only the clumps still on the tree, in every season and in either order', () => {
    const { w } = grove();
    // A third evergreen: pines take no canopy instances, magnolias never drop.
    w.trees.forEach((t, i) => { if (i % 4 === 0) t.c = 0.1; else if (i % 4 === 1) t.c = 0.2; });
    // Summer, autumn, winter, early spring, summer again, and backwards.
    for (const doy of [180, 335, 348, 91, 180, 91, 348, 335]) {
      w.setSeason(doy);
      const canopy = canopyOf(w);
      for (let i = 0; i < canopy.count; i++) expect(canopy.instanceMatrix.array[i * 16 + 15]).toBe(1);
      for (let i = 0; i < canopy.count; i++) {
        const m = new THREE.Matrix4();
        canopy.getMatrixAt(i, m);
        expect(m.determinant()).toBeGreaterThan(0);
      }
      // The same instances as a grove that only ever saw this day: dropped ones come back.
      const fresh = grove().w;
      fresh.trees.forEach((t, i) => { t.c = w.trees[i].c; });
      fresh.setSeason(doy);
      expect(canopy.count).toBe(canopyOf(fresh).count);
      expect(drawn(w)).toEqual(drawn(fresh));
    }
    w.setSeason(180);
    const full = canopyOf(w).count;
    w.setSeason(348);
    expect(canopyOf(w).count).toBeLessThan(full);
    expect(canopyOf(w).count).toBeGreaterThan(0); // magnolias
    w.setSeason(180);
    expect(canopyOf(w).count).toBe(full);
  });

  it('bound the instances drawn now, not the ones drawn last season', () => {
    const { w } = grove();
    w.setSeason(348);
    for (const mesh of meshes(w)) mesh.computeBoundingSphere();
    w.setSeason(180);
    for (const mesh of meshes(w).filter(o => o === canopyOf(w) || (o.material as THREE.MeshLambertMaterial).vertexColors)) expect(mesh.boundingSphere).toBeNull();
  });
});
