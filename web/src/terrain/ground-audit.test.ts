import { describe, expect, it } from 'vitest';
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial } from 'three';
import { groundAudit } from './ground-audit';

function board() {
  return { id: 'board', bounds: { minX: -1, maxX: 10_000, minZ: -1, maxZ: 10 }, terrainAt: () => 0, terrain: [] };
}

function mesh(name: string, triangles: [x: number, depth: number][]) {
  const positions = triangles.flatMap(([x, depth]) => [x, -depth, 0, x, -depth, 1, x + 1, -depth, 0]);
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3));
  const object = new Mesh(geometry, new MeshBasicMaterial());
  object.name = name;
  return object;
}

describe('ground audit', () => {
  it('keeps one deepest example per cell and the best 400 while counting every hit', () => {
    const root = new Group();
    root.add(mesh('shallow', Array.from({ length: 451 }, (_, i) => [i * 16, 0.05])));
    // Revisit both a previously evicted cell and the original shallow winner.
    root.add(mesh('deep', [[450 * 16, 0.4], [0, 0.2], [0, 0.1]]));
    const report = groundAudit(root, [board()], { step: 2 });
    expect(report.penetrating).toBe(454 * 3);
    const shallow = report.layers.find(row => row.layer === 'shallow');
    const deep = report.layers.find(row => row.layer === 'deep');
    expect(shallow).toMatchObject({ triangles: 451, samples: 1353, penetrating: 1353, sites: 451, histogram: [1353, 0, 0, 0] });
    expect(deep).toMatchObject({ triangles: 3, samples: 9, penetrating: 9, sites: 2, histogram: [0, 6, 3, 0] });
    expect(report.worst).toHaveLength(400);
    expect(Math.floor(report.worst[0].x / 16)).toBe(450);
    expect(Math.floor(report.worst[1].x / 16)).toBe(0);
    expect(report.worst.slice(2).map(h => Math.floor(h.x / 16))).toEqual(
      Array.from({ length: 398 }, (_, i) => i + 1));
  });
});
