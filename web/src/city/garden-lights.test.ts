import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { seasonChoice } from '../landscape/season';
import { local } from '../vignette/time';
import { gardenLights, setGardenLightsDate } from './garden-lights';

afterEach(() => {
  seasonChoice.value = null;
  setGardenLightsDate({ month: 7, day: 1 });
});

it('keeps the curtains through December 31 in Atlanta and frees them outside the season', () => {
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
  const nightMesh = group.children[0] as THREE.Mesh;
  expect(nightMesh.material).toBe(material);
  const colors = nightMesh.geometry.getAttribute('color');
  const disposeMaterial = vi.spyOn(material, 'dispose');
  curtains.update(camera, 0);
  expect((group.children[0] as THREE.Mesh).geometry.getAttribute('color').array).not.toEqual(colors.array);
  curtains.update(camera, 1);
  const mesh = group.children[0] as THREE.Mesh;
  expect(mesh.geometry.getAttribute('color').array).toEqual(colors.array);
  const dispose = vi.spyOn(mesh.geometry, 'dispose');
  at('2026-12-31T23:59:59-05:00');
  expect(group.children).toEqual([mesh]);
  at('2027-01-01T00:00:05-05:00');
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

it.each([[false, 4560], [true, 1650]] as const)(
  'defers the Great Lawn display and shares the facade material (Low: %s)', (low, vertices) => {
    const group = new THREE.Group(), camera = new THREE.PerspectiveCamera();
    const material = new THREE.MeshLambertMaterial();
    const ground = vi.fn(() => -20);
    const lawn = gardenLights(group, [], material, low, { minX: -1000, minZ: -4100 }, ground)!;
    expect(gardenLights(group, [], material, low, { minX: -1000, minZ: -3300 }, ground)).toBeNull();
    setGardenLightsDate({ month: 12, day: 24 });
    lawn.update(camera, 1);
    expect(ground).not.toHaveBeenCalled();
    camera.position.set(1590, 260, -3926);
    lawn.update(camera, 1);
    expect(group.children).toHaveLength(1);
    const night = group.children[0] as THREE.Mesh;
    expect(night.name).toBe('Great Lawn Orchestral Orbs');
    expect(night.material).toBe(material);
    expect(night.geometry.getAttribute('position').count).toBe(vertices);
    expect(new Set(night.geometry.getAttribute('aStyle').array)).toEqual(new Set([-6]));
    const nightColors = night.geometry.getAttribute('color').array;
    const nightPalette = new Set<string>();
    for (let i = 0; i < nightColors.length; i += 3) {
      nightPalette.add(`${nightColors[i]},${nightColors[i + 1]},${nightColors[i + 2]}`);
    }
    expect(nightPalette).toEqual(new Set(['105,173,255', '255,81,120', '255,182,80', '77,205,131', '135,98,255']));
    const dispose = vi.spyOn(night.geometry, 'dispose');
    lawn.update(camera, .49);
    expect(dispose).toHaveBeenCalledOnce();
    const day = group.children[0] as THREE.Mesh;
    expect(new Set(day.geometry.getAttribute('aStyle').array)).toEqual(new Set([-1]));
    const dayColors = day.geometry.getAttribute('color');
    expect(dayColors.count).toBe(vertices);
    // Curtain glass is about .04 in linear luminance. Require at least mid-grey (.18).
    for (let i = 0; i < dayColors.count; i++) {
      const luminance = .2126 * dayColors.getX(i) + .7152 * dayColors.getY(i) + .0722 * dayColors.getZ(i);
      expect(luminance).toBeGreaterThan(.18);
    }
    lawn.update(camera, .5);
    expect((group.children[0] as THREE.Mesh).geometry.getAttribute('color').array).toEqual(nightColors);
    setGardenLightsDate({ month: 1, day: 11 });
    lawn.update(camera, 1);
    expect(group.children).toHaveLength(0);
    material.dispose();
  },
);

it.each([false, true])('draws the woods from a cold close or wide view (Low: %s)', low => {
  const group = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  const material = new THREE.MeshLambertMaterial();
  const trees = [[1743.5, -4147.5], [1744.5, -4177.5], [1750.5, -4210.5], [1727.5, -4185.5],
    [1703.5, -4219.5], [1737.5, -4164.5], [1748.5, -4243.5], [1693.5, -4234.5]]
    .map(([x, z]) => ({ x, y: -30, z, s: 2, c: .5, th: 16 }));
  const bounds = { minX: -1000, minZ: -4900 };
  const curtains = gardenLights(group, trees, material, low, bounds, () => -30)!;
  setGardenLightsDate(local(new Date('2026-12-24T22:00:00-05:00')));
  const orbit = (distance: number) => {
    const bearing = THREE.MathUtils.degToRad(65), tilt = THREE.MathUtils.degToRad(46);
    camera.position.set(1752 - distance * Math.sin(bearing) * Math.sin(tilt),
      -30 + distance * Math.cos(tilt), -4168 + distance * Math.cos(bearing) * Math.sin(tilt));
  };

  orbit(150);
  curtains.update(camera, 1);
  const near = group.children[0] as THREE.Mesh;
  expect(near.geometry.getAttribute('position').count).toBeGreaterThan(low ? 660 : 1200);
  near.geometry.computeBoundingBox();
  expect(near.geometry.boundingBox!.min.z).toBeGreaterThan(-4220);
  const disposeNear = vi.spyOn(near.geometry, 'dispose');
  for (const distance of [600, 1500]) {
    orbit(distance);
    curtains.update(camera, 1);
    expect(group.children).toHaveLength(1);
    const far = group.children[0] as THREE.Mesh;
    expect(far.name).toBe('Storza Woods distant lights');
    expect(far.material).toBe(material);
    far.geometry.computeBoundingBox();
    expect(far.geometry.boundingBox!.min.z).toBeGreaterThan(-4220);
    expect(far.geometry.getAttribute('position').count).toBeLessThan(120);
    curtains.dispose();
  }
  expect(disposeNear).toHaveBeenCalledOnce();
  curtains.update(camera, 0);
  expect(group.children).toHaveLength(0);
  curtains.update(camera, 1);
  orbit(1900);
  curtains.update(camera, 1);
  expect(group.children).toHaveLength(0);
  material.dispose();
});
