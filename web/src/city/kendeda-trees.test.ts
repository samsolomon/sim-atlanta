/**
 * The Kendeda walk's trees look exactly as they did before winter trees changed shape
 * (docs/trees-winter.md): trunk, leaf clumps, colours, blunt limbs and 56% see-through crown, on every
 * kind of day. fixtures/kendeda-trees.json was recorded from main 0601abddb, before that change.
 * WRITE_KENDEDA_TREES=1 records it again.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { BufferGeometry, InstancedMesh, Matrix4, MeshLambertMaterial, OctahedronGeometry, SphereGeometry } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { runSync } from '../core/slice';
import { joins } from '../square-board/sections';
import { GroundGrid } from '../terrain/grid';
import { buildDowntownTerrain } from '../terrain/model';
import type { Crown } from '../trees/rollout';
import { kendedaDistance } from './kendeda-walk';
import { auburnTransport } from './sweet-auburn-transport';

afterEach(() => vi.unstubAllGlobals());
const fixture = new URL('./fixtures/kendeda-trees.json', import.meta.url);
const DAYS = [18, 80, 95, 112, 180, 330, 340];
const round = (v: number) => Math.round(v * 1e4) / 1e4;
type Seen = Record<string, { trunk: number[]; leaves: number[]; colours: number[]; limbs: number[]; veil: number[]; opacity: number; blunt: number[] }>;

/** Everything drawn for each tree in the area, on each day, keyed `x,z@day`. */
function drawn(row: 'midtown-upper' | 'brookwood-south', quality: 'high' | 'low', trees: Crown[]) {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) });
  const root = new URL('../../../pipeline/prototypes/square-board/' + row + '/', import.meta.url);
  const read = (name: string) => readFileSync(new URL(name, root));
  const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
  const area = runSync(buildDowntownTerrain(grid, auburnTransport(JSON.parse(read('context.json').toString())), trees, {
    quality, simpleLeafClumps: true, bottomY: -48, join: joins(row), lights: { include: () => false, paths: [], lamps: [] },
  }));
  const out: Seen = {}, m = new Matrix4();
  try {
    for (const day of DAYS) {
      area.setSeason(day);
      const meshes = area.scenery.children.filter((o): o is InstancedMesh => o instanceof InstancedMesh && o.userData.perf === 'trees' && o.visible);
      for (const [x, z] of trees) {
        const seen: Seen[string] = { trunk: [], leaves: [], colours: [], limbs: [], veil: [], opacity: 0, blunt: [] };
        for (const mesh of meshes) for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m);
          const e = m.elements;
          if (Math.hypot(e[12] - x, e[14] - z) > 6) continue;
          const put = e.map(round), limbs = !!(mesh.geometry as BufferGeometry).getAttribute('color');
          if (mesh.geometry instanceof OctahedronGeometry) { seen.leaves.push(...put); seen.colours.push(...[...mesh.instanceColor!.array.slice(i * 3, i * 3 + 3)].map(round)); }
          else if (mesh.geometry instanceof SphereGeometry) { seen.veil.push(...put); seen.opacity = (mesh.material as MeshLambertMaterial).opacity; }
          else if (limbs) { seen.limbs.push(...put); seen.blunt = [...mesh.geometry.getAttribute('position').array.slice(0, 18)].map(round); }
          else seen.trunk.push(...put);
        }
        out[`${x},${z}@${day}`] = seen;
      }
    }
  } finally { area.dispose(); }
  return out;
}

// Real canopy-map positions 8 to 17 m from the walk, on both sides of the row seam, large and small.
const ROWS: Record<'midtown-upper' | 'brookwood-south', Crown[]> = {
  'midtown-upper': [[1702.5, -4098.5, 19.5, 10]],
  'brookwood-south': [[1744.5, -4177.5, 19.5, 10], [1750.5, -4210.5, 12, 4], [1729.5, -4144.5, 24, 9]],
};
const recording = !!process.env.WRITE_KENDEDA_TREES;
const recorded: Record<string, Seen> = existsSync(fixture) ? JSON.parse(readFileSync(fixture, 'utf8')) : {};

it.each(['high', 'low'] as const)('draws the walk\'s trees exactly as before on %s', quality => {
  for (const row of ['midtown-upper', 'brookwood-south'] as const) {
    const now = drawn(row, quality, ROWS[row]), key = `${row} ${quality}`;
    if (recording) { recorded[key] = now; writeFileSync(fixture, JSON.stringify(recorded) + '\n'); continue; }
    expect(Object.keys(now)).toEqual(Object.keys(recorded[key]));
    for (const [id, tree] of Object.entries(now)) {
      const [x, z] = id.split('@')[0].split(',').map(Number);
      expect(kendedaDistance(x, z)).toBeLessThan(18);
      expect(tree.trunk.length, id).toBe(16);
      for (const [part, values] of Object.entries(tree)) {
        const was = [recorded[key][id][part as keyof typeof tree]].flat();
        const is = [values].flat();
        expect(is.length, `${id} ${part}`).toBe(was.length);
        // Node and the recording machine may differ in a sine's last bit.
        for (let i = 0; i < is.length; i++) if (Math.abs(is[i] - was[i]) > 2e-3) throw new Error(`${key} ${id} ${part}[${i}]: ${was[i]} became ${is[i]}`);
      }
    }
    // The recording covers full leaf, thinning and bare trees, so it can catch each.
    const days = Object.values(recorded[key]);
    expect(days.some(d => d.limbs.length && d.veil.length && d.opacity === 0.56)).toBe(true);
    expect(days.some(d => d.limbs.length && !d.veil.length)).toBe(true);
    expect(days.some(d => !d.limbs.length)).toBe(true);
  }
}, 60_000);
