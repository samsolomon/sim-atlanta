import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { boxLod, boxUniforms, setBox, weatherCentre } from './weather-box';

describe('weather box', () => {
  it('sits ahead of the orbit target, away from the camera, at the target height', () => {
    const target = new THREE.Vector3(100, -20, 200);
    const out = weatherCentre(new THREE.Vector3(100, 780, 800), target, new THREE.Vector3());
    expect(out.x).toBeCloseTo(100);
    expect(out.z).toBeCloseTo(100); // 10% of the 1 km orbit
    expect(out.y).toBe(-20);
  });
  it('stays on the target looking straight down', () => {
    const target = new THREE.Vector3(5, 0, 7);
    expect(weatherCentre(new THREE.Vector3(5, 500, 7), target, new THREE.Vector3()).toArray()).toEqual([5, 0, 7]);
  });
  it('doubles the box for each doubling of the orbit, and keeps it as built with no distance', () => {
    expect(boxLod(3000, 2400) - boxLod(1500, 2400)).toBeCloseTo(1);
    const uniforms = boxUniforms(700);
    setBox(uniforms, 0);
    expect([uniforms.uZoom.value, uniforms.uLod.value]).toEqual([0, 0]);
    setBox(uniforms, 1500);
    expect(uniforms.uZoom.value).toBe(1);
    expect(uniforms.uLod.value).toBeCloseTo(boxLod(1500, 700));
  });
});
