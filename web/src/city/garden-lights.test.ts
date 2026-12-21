import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { seasonChoice } from '../landscape/season';
import { local } from '../vignette/time';
import { gardenLights, setGardenLightsDate } from './garden-lights';

afterEach(() => {
  seasonChoice.value = null;
  setGardenLightsDate({ month: 7, day: 1 });
});

it('keeps the curtains through January 10 in Atlanta and frees them outside the season', () => {
  const group = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  const material = new THREE.MeshLambertMaterial();
  const trees = [[1743.5, -4147.5], [1744.5, -4177.5], [1750.5, -4210.5], [1727.5, -4185.5]]
    .map(([x, z]) => ({ x, y: -20, z, s: 2, c: .5, th: 16 }));
  const curtains = gardenLights(group, trees, material, false, { minX: -1000, minZ: -4900 }, () => -20)!;
  const at = (time: string) => {
    setGardenLightsDate(local(new Date(time)));
    curtains.update(camera, 1);
  };

  camera.position.set(1745, 60, -4170);
  at('2026-11-26T23:59:59-05:00');
  expect(group.children).toHaveLength(0);
  at('2026-11-27T00:00:00-05:00');
  expect(group.children).toHaveLength(1);
  const mesh = group.children[0] as THREE.Mesh;
  const dispose = vi.spyOn(mesh.geometry, 'dispose');
  const disposeMaterial = vi.spyOn(material, 'dispose');
  expect(mesh.material).toBe(material);
  const colors = mesh.geometry.getAttribute('color');
  const lit = colors.array;
  curtains.update(camera, 0);
  expect(mesh.geometry.getAttribute('color')).toBe(colors);
  expect(colors.array).not.toEqual(lit);
  curtains.update(camera, 1);
  expect(colors.array).toBe(lit);
  at('2027-01-10T23:59:59-05:00');
  expect(group.children).toEqual([mesh]);
  at('2027-01-11T00:00:05-05:00');
  expect(group.children).toHaveLength(0);
  expect(dispose).toHaveBeenCalledOnce();
  expect(disposeMaterial).not.toHaveBeenCalled();
  at('2027-07-14T22:00:00-04:00');
  expect(group.children).toHaveLength(0);
  seasonChoice.value = 'summer';
  at('2026-12-14T22:00:00-05:00');
  expect(group.children).toHaveLength(0);
  curtains.dispose();
  material.dispose();
});

it('builds the formal Garden spans only between drawn deciduous trees', () => {
  const group = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  const material = new THREE.MeshLambertMaterial();
  const trees = [
    { x: 1599.5, y: -20, z: -3962.5, s: 2, c: .5, th: 7 },
    { x: 1613.5, y: -20, z: -3966.5, s: 2, c: .1, th: 7 },
  ];
  const bounds = { minX: -1000, minZ: -4100 };
  const layer = gardenLights(group, trees, material, true, bounds, () => -20)!;
  camera.position.set(1610, 80, -3965);
  setGardenLightsDate({ month: 12, day: 24 });
  layer.update(camera, 1);
  expect(group.children).toHaveLength(0);

  layer.dispose();
  trees[1].c = .5;
  layer.update(camera, 1);
  expect(group.children.map(child => child.name)).toEqual(['Formal Garden light curtains']);
  expect(gardenLights(group, trees, material, true, { ...bounds, minZ: -3300 }, () => -20)).toBeNull();
  layer.dispose();
  material.dispose();
});
