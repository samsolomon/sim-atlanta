import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { railStructures } from '../terrain/rail-structures';
import { createSurfaceTransport } from '../terrain/transport';
import { prepareEastCut } from './east-cut';
import { withoutTram } from './streetcar';

const dir = resolve(__dirname, '../../public/data/scene/downtown');
const staged = ['vignette.json', 'scene.json', 'ground.json', 'ground.i16', '../../ga/routes.json'].every(f => existsSync(resolve(dir, f)));

describe('rail viaduct over the Connector, as built', () => {
  it.skipIf(!staged)('carries every track on one deck: one slab under each tread, tracks side by side level', () => {
    const json = (f: string) => JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
    const city = json('vignette.json'), spec = json('scene.json'), routes = json('../../ga/routes.json');
    const grid = new GroundGrid(json('ground.json'), Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const zero = grid.manifest.vertical.sceneZeroNavd88M;
    const ground = (x: number, z: number) => { const y = grid.sample(x, z); return y === null ? null : y - zero; };
    const transport = createSurfaceTransport(withoutTram(city), grid, ground, prepareEastCut(routes, spec, grid, city.terrainTransport.rail));
    const st = railStructures(city.terrainTransport.rail).find(s => s.runs.length === 6)!;
    const inBox = (x: number, z: number) => Math.abs((x - st.ox) * st.dx + (z - st.oz) * st.dz) < 45 &&
      Math.abs(-(x - st.ox) * st.dz + (z - st.oz) * st.dx) < 20;
    const meshes: THREE.Mesh[] = [];
    transport.group.updateMatrixWorld(true);
    transport.group.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    for (const m of meshes) for (const mat of [m.material].flat()) mat.side = THREE.DoubleSide;
    const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
    ray.far = 3;
    // Every tread point on the span: one slab top just under it, then its underside, 0.85 m down
    // (the old per-track decks stacked two or three coplanar slabs where tracks met).
    let points = 0;
    const heights: { x: number; z: number; y: number }[] = [];
    for (const tread of transport.freightTreads) for (const p of tread) {
      if (!inBox(p.position.x, p.position.z)) continue;
      points++;
      heights.push({ x: p.position.x, z: p.position.z, y: p.position.y });
      ray.set(new THREE.Vector3(p.position.x, p.position.y + 0.02, p.position.z), down);
      const hits = ray.intersectObjects(meshes, false).filter(h => h.distance > 0.04);
      const near = hits.filter(h => h.distance < 1.2);
      expect(near.length, `${p.position.x.toFixed(1)},${p.position.z.toFixed(1)}`).toBe(2);
      expect(near[0].distance).toBeLessThan(0.1);
    }
    expect(points).toBeGreaterThan(20);
    // Side by side, within 5 m: the treads agree to 5 cm.
    for (const a of heights) for (const b of heights)
      if (Math.hypot(a.x - b.x, a.z - b.z) < 5) expect(Math.abs(a.y - b.y)).toBeLessThan(0.05);
  });
});
