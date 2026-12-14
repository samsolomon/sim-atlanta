import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { treeKind } from '../landscape/season';
import { cellRandom } from './geom';
import { World } from './world';

type Tree = [number, number, number, number];
const listed: Tree[] = Array.from({ length: 24 }, (_, i) => [20.5 + (i % 6) * 30, 20.5 + Math.floor(i / 6) * 40, 12, 4]);

function seeds(trees: Tree[], buildings: { id: string; h: number; rings: [number, number][][] }[] = []) {
  const w = new World({ bounds: { minX: 0, maxX: 200, minZ: 0, maxZ: 200 }, buildings, roads: [], rail: [] } as never, null, { terrain: 'flat', clumps: 3, lightMapMax: 64 });
  w.realTrees = trees;
  w.buildTrees(new THREE.OctahedronGeometry(1));
  return new Map((w as unknown as { trees: { x: number; z: number; c: number }[] }).trees.map(t => [`${t.x},${t.z}`, t.c]));
}

describe('mapped tree seeds', () => {
  const all = seeds(listed);

  it('keeps every other tree when one leaves the list', () => {
    const fewer = seeds(listed.slice(1));
    expect(fewer.size).toBe(all.size - 1);
    for (const [k, c] of fewer) expect(c).toBe(all.get(k));
  });

  it('keeps every other tree when a building covers one', () => {
    const covered = seeds(listed, [{ id: 'osm:way:1', h: 6, rings: [[[16, 16], [25, 16], [25, 25], [16, 25]]] }]);
    expect(covered.size).toBe(all.size - 1);
    for (const [k, c] of covered) expect(c).toBe(all.get(k));
  });

  it('holds a cell-centre tree through drift under half a metre', () => {
    expect(cellRandom(-998.05, -3298.95)).toBe(cellRandom(-998.5, -3298.5));
  });

  it('spreads kinds as an even draw does: 18% pine, 3% magnolia', () => {
    let pine = 0, magnolia = 0, n = 0;
    for (let x = -1000.5; x < 1000; x += 7) for (let z = -3000.5; z < -1000; z += 7) {
      const kind = treeKind(cellRandom(x, z));
      n++; if (kind === 'pine') pine++; else if (kind === 'magnolia') magnolia++;
    }
    expect(Math.abs(pine / n - 0.18)).toBeLessThan(0.01);
    expect(Math.abs(magnolia / n - 0.03)).toBeLessThan(0.006);
  });
});
