import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { roadModelYGeometry, roadModelYTrafficGeometry } from './road-model-y';

it.each([
  ['Lab', roadModelYGeometry, 4000],
  ['City candidate', roadModelYTrafficGeometry, 400],
] as const)('%s fits the Premium envelope and exposes both bars', (_, build, limit) => {
  const g = build();
  g.computeBoundingBox();
  const box = g.boundingBox!;
  expect(box.max.z - box.min.z).toBeCloseTo(4.79, 3);
  expect(box.max.y).toBeCloseTo(1.624, 3);
  expect(g.index!.count / 3).toBeLessThanOrEqual(limit);
  expect(g.groups).toHaveLength(0);
  const p = g.getAttribute('position');
  const k = g.getAttribute('aKind');
  const contacts = [];
  let width = 0;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 1e-5) contacts.push(p.getZ(i));
    if (k.getX(i) === 0 && p.getY(i) < 1) width = Math.max(width, 2 * Math.abs(p.getX(i)));
  }
  expect(width).toBeCloseTo(1.92, 3);
  expect(Math.max(...contacts) - Math.min(...contacts)).toBeCloseTo(2.89, 3);
  const mesh = new Mesh(g, new MeshBasicMaterial());
  for (const [sign, y, kind] of [[1, build === roadModelYGeometry ? .742 : .699, 1], [-1, 1.01, 2]]) {
    for (const x of [-.47, -.25, .01, .25, .47]) {
      const hit = new Raycaster(new Vector3(x, y, sign * 4), new Vector3(0, 0, -sign)).intersectObject(mesh)[0];
      expect(hit?.face && k.getX(hit.face.a), 'bar at ' + [x, y]).toBe(kind);
    }
  }
  mesh.material.dispose();
  g.dispose();
});

it('shows a painted roof perimeter and both pairs of lamp corners from overhead', () => {
  const g = roadModelYTrafficGeometry();
  const mesh = new Mesh(g, new MeshBasicMaterial());
  const kindAt = (x: number, z: number) => {
    const hit = new Raycaster(new Vector3(x, 150, z), new Vector3(0, -1, 0)).intersectObject(mesh)[0];
    return hit?.face && g.getAttribute('aKind').getX(hit.face.a);
  };
  expect(kindAt(.1, 0)).toBe(3);
  expect(kindAt(.1, .43)).toBe(0);
  expect(kindAt(.1, -1.03)).toBe(0);
  for (const sign of [-1, 1]) {
    expect(kindAt(sign * .56, 0)).toBe(0);
    expect(kindAt(sign * .6, 2.26)).toBe(1);
    expect(kindAt(sign * .6, -2.29)).toBe(2);
  }
  mesh.material.dispose();
  g.dispose();
});

it('breaks the rounded hood at the lens and carries the tips back above the low beams', () => {
  const g = roadModelYGeometry();
  const mesh = new Mesh(g, new MeshBasicMaterial());
  const face = (x: number, y: number) => {
    const hit = new Raycaster(new Vector3(x, y, 4), new Vector3(0, 0, -1)).intersectObject(mesh)[0];
    return { kind: g.getAttribute('aKind').getX(hit.face!.a), z: hit.point.z, normal: hit.normal! };
  };
  const hood = face(.2, .767);
  const bumper = face(.2, .71);
  expect(hood.normal.y).toBeGreaterThan(.8);
  expect(bumper.normal.z).toBeGreaterThan(.98);
  expect(Math.abs(face(.2, .48).z - bumper.z)).toBeLessThan(.02);
  for (const s of [-1, 1]) {
    const tip = face(s * .82, .794);
    expect(tip.kind).toBe(1);
    expect(tip.z).toBeLessThan(bumper.z - .18);
    expect(face(s * .7, .575).kind).toBe(1);
    expect(face(s * .7, .598).kind).toBe(4);
    expect(face(s * .57, .27).kind).toBe(4);
    expect(face(s * .57, .36).kind).toBe(0);
  }
  mesh.material.dispose();
  g.dispose();
});

it('carries a single split-normal ridge from each lamp tip into the upper arch', () => {
  const geometry = roadModelYGeometry();
  const p = geometry.getAttribute('position');
  const kind = geometry.getAttribute('aKind');
  const normals = geometry.getAttribute('normal');
  for (const sign of [-1, 1]) {
    const painted = new Map<string, number[]>();
    for (let i = 0; i < p.count; i++) {
      const x = sign * p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (kind.getX(i) !== 0 || x < .87 || y < .78 || z < 1.66 || z > 2.06) continue;
      const key = [x, y, z].join(',');
      const indices = painted.get(key) ?? [];
      indices.push(i);
      painted.set(key, indices);
    }
    const ridge = [...painted.values()].filter(ids => ids.length === 2).sort(([a], [b]) => p.getZ(b) - p.getZ(a));
    expect(ridge.length).toBeGreaterThanOrEqual(6);
    const heights = ridge.map(([i]) => p.getY(i));
    expect(p.getZ(ridge[0][0])).toBeCloseTo(2.055, 3);
    expect(p.getZ(ridge[ridge.length - 1][0])).toBeCloseTo(1.666, 3);
    const peak = heights.indexOf(Math.max(...heights));
    expect(heights[peak]).toBeGreaterThan(heights[0]);
    for (let i = 1; i < ridge.length; i++) {
      expect((heights[i] - heights[i - 1]) * (i <= peak ? 1 : -1)).toBeGreaterThanOrEqual(0);
    }
    const [above, below] = ridge[peak];
    expect(Math.abs(normals.getY(above) - normals.getY(below))).toBeGreaterThan(.3);
  }
  geometry.dispose();
});
