import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { patchLab } from './config';
import { Box3, Vector3, Raycaster } from 'three';
import { loadFixture, selectedFixture } from './preview';

it('only opens studies for an explicit dev Models query', () => {
  for (const q of ['', 'view=models&dev', 'view=models&kit=median', 'view=city&dev&kit=median',
    'view=models&v=cq400', 'view=models&dev&kit=median&model=cq400', 'view=models&v=cq400&dev&kit=median'])
    expect(selectedFixture(new URLSearchParams(q))).toBeUndefined();
  expect(selectedFixture(new URLSearchParams('view=models&dev&kit=median'))).toBe('median');
});

it('installs the runner against the current lab and rejects stale anchors', () => {
  const source = readFileSync('src/models/main.ts', 'utf8');
  const patched = patchLab(source);
  expect(patched).toContain('cars = kitStudy.meshes');
  expect(patched.indexOf('eyeLevel.hidden = !isTree')).toBeLessThan(patched.indexOf('cars = kitStudy.meshes'));
  expect(patched).toContain('function resize() {\n    keepStudyUrl();');
  expect(() => patchLab(source.replace('mountLab();', ''))).toThrow(/hook changed/);
});

it('keeps a full alignment and a lab detail with a train and traffic', async () => {
  const params = new URLSearchParams('view=models&dev&kit=median');
  const fixture = await loadFixture(params);
  expect(fixture).toBeDefined();
  for (const whole of [true, false]) {
    if (whole) params.set('whole', '');
    else params.delete('whole');
    let high = 0;
    for (const low of [false, true]) {
      const study = fixture!(params, low, { value: 0 });
      try {
        const box = new Box3();
        for (const mesh of study.meshes) box.expandByObject(mesh);
        const size = box.getSize(new Vector3());
        if (whole) expect(size.x).toBeGreaterThan(600);
        else expect(size.x).toBeLessThan(120);
        expect(study.meshes.filter(m => m.name === 'Scale CQ400')).toHaveLength(1);
        expect(study.meshes.filter(m => m.name === 'Scale traffic')).toHaveLength(3);
        // The median axis must leave the skew ramp open. Probe through
        // both rails at car height and just below the required soffit.
        for (const y of [1.2, 5.69]) {
          const ray = new Raycaster(new Vector3(-9, y, -10), new Vector3(0.9, 0, 1).normalize(), 0, 27);
          expect(ray.intersectObjects(study.meshes.slice(0, 3))).toHaveLength(0);
        }
        const parts = study.meshes.slice(0, 3).map(m => m.geometry.attributes.position.count / 3);
        expect(parts.every(t => t > 0)).toBe(true);
        if (low) expect(parts[0]).toBeLessThan(high);
        else high = parts[0];
      } finally {
        for (const m of study.meshes) {
          m.geometry.dispose();
          for (const material of [m.material].flat()) material.dispose();
        }
      }
    }
  }
});

it('changes the stock crossing structure while keeping the same traffic for comparison', async () => {
  const params = new URLSearchParams('view=models&dev&kit=median');
  const fixture = (await loadFixture(params))!;
  const after = fixture(params, false, { value: 0 });
  params.set('before', '');
  const before = fixture(params, false, { value: 0 });
  try {
    const traffic = (meshes: typeof after.meshes) =>
      meshes.filter(m => m.name === 'Scale traffic').map(m => m.position.toArray());
    expect(traffic(before.meshes)).toEqual(traffic(after.meshes));
    expect(before.meshes[1].userData.parapetTriangles).toBeUndefined();
    expect(after.meshes[1].userData.parapetTriangles).toBeGreaterThan(0);
    expect(after.meshes.length).toBe(before.meshes.length);
    const carHeight = (meshes: typeof after.meshes) =>
      meshes.find(m => m.name === 'Scale CQ400')!.position.y;
    // The stock profile sizes the crossing girder to the 1.85 m minimum,
    // then clears grade. The raised ramp needs 0.8 m more in the study.
    expect(carHeight(before.meshes)).toBeCloseTo(4.9 + 1.85 + 0.15 + 0.07, 3);
    expect(carHeight(after.meshes) - carHeight(before.meshes)).toBeCloseTo(0.8, 3);
  } finally {
    for (const m of [...before.meshes, ...after.meshes]) {
      m.geometry.dispose();
      for (const material of [m.material].flat()) material.dispose();
    }
  }
});
