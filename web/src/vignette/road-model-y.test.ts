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
    for (const z of [2.17, 2.26, 2.30]) expect(kindAt(sign * .6, z)).toBe(1);
    for (const z of [-2.19, -2.29, -2.32]) expect(kindAt(sign * .6, z)).toBe(2);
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
  expect(bumper.z - face(.2, .45).z).toBeGreaterThan(.03);
  expect(bumper.z - face(.2, .30).z).toBeGreaterThan(.11);
  for (const s of [-1, 1]) {
    const tip = face(s * .90, .833);
    expect(tip.kind).toBe(1);
    // The pointed outer lens sits within 70 mm of the front edge of the arch.
    expect(tip.z - (1.648 + .419)).toBeGreaterThan(0);
    expect(tip.z - (1.648 + .419)).toBeLessThan(.07);
    expect(face(s * .7, .575).kind).toBe(1);
    expect(face(s * .7, .598).kind).toBe(4);
    for (const y of [.324, .361]) {
      const slat = face(s * .4, y);
      expect(slat.kind).toBe(4);
      const intake = (face(s * .4, y - .012).z + face(s * .4, y + .012).z) / 2;
      expect(slat.z - intake).toBeGreaterThan(.003);
    }
    expect(face(s * .57, .31).kind).toBe(4);
    expect(face(s * .57, .40).kind).toBe(0);
  }
  mesh.material.dispose();
  g.dispose();
});

it('raises both fender crowns above the hood without a split across the arch', () => {
  const geometry = roadModelYGeometry();
  const p = geometry.getAttribute('position');
  const kind = geometry.getAttribute('aKind');
  const mesh = new Mesh(geometry, new MeshBasicMaterial());
  const contacts = [];
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 1e-5) contacts.push(p.getZ(i));
  const axle = Math.max(...contacts);
  expect(2.395 - axle).toBeCloseTo(.747, 3);
  const height = (x: number) =>
    new Raycaster(new Vector3(x, 2, axle), new Vector3(0, -1, 0)).intersectObject(mesh)[0].point.y;
  for (const sign of [-1, 1]) {
    expect(height(sign * .8) - height(0)).toBeGreaterThan(.04);
    const painted = new Set<string>();
    for (let i = 0; i < p.count; i++) {
      const x = sign * p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (kind.getX(i) !== 0 || x < .87 || y < .78 || z < 1.66 || z > 2.06) continue;
      const key = [x, y, z].join(',');
      expect(painted.has(key), key).toBe(false);
      painted.add(key);
    }
    expect(painted.size).toBeGreaterThan(10);
  }
  mesh.material.dispose();
  geometry.dispose();
});

it('fits 255/45R19 tyres with 20 mm of space above each tread', () => {
  const geometry = roadModelYGeometry();
  const p = geometry.getAttribute('position');
  const diameter = 19 * .0254 + 2 * .255 * .45;
  for (const z of [-1.242, 1.648]) {
    for (const side of [-1, 1]) {
      const tread = [];
      const arch = [];
      for (let i = 0; i < p.count; i++) {
        if (Math.abs(p.getZ(i) - z) > 1e-5 || side * p.getX(i) <= 0) continue;
        if (Math.abs(p.getY(i) - diameter) < 1e-5) tread.push(side * p.getX(i));
        if (side * p.getX(i) > .94 && p.getY(i) > diameter) arch.push(p.getY(i));
      }
      expect(Math.max(...tread) - Math.min(...tread)).toBeCloseTo(.255, 4);
      expect(Math.min(...arch) - diameter).toBeCloseTo(.02, 4);
    }
  }
  geometry.dispose();
});
