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
  for (const [sign, y, kind] of [[1, .699, 1], [-1, 1.01, 2]]) {
    for (const x of [-.47, -.25, .01, .25, .47]) {
      const hit = new Raycaster(new Vector3(x, y, sign * 4), new Vector3(0, 0, -sign)).intersectObject(mesh)[0];
      expect(hit?.face && k.getX(hit.face.a), 'bar at ' + [x, y]).toBe(kind);
    }
  }
  mesh.material.dispose();
  g.dispose();
});
