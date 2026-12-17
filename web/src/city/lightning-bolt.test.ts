import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rain } from '../vignette/weather';
import { Bolt } from './lightning-bolt';

const everywhere = () => true;

describe('bolt', () => {
  const rain = new Rain(10).mesh.material as THREE.ShaderMaterial;
  it('stands on ground below scene zero: no stored height is negative, and the foot lands there', () => {
    const camera = new THREE.PerspectiveCamera(22, 1.6, 20, 80000);
    camera.position.set(0, 1400, 2000);
    camera.lookAt(0, -30, 0);
    camera.updateMatrixWorld();
    const bolt = new Bolt(rain);
    for (let i = 0; i < 200; i++) {
      bolt.strike(camera, -30, 900, everywhere);
      const at = bolt.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let v = 0; v < at.count; v++) expect(at.getY(v)).toBeGreaterThanOrEqual(0);
      const center = (bolt.mesh.material as THREE.ShaderMaterial).uniforms.uCenter.value as THREE.Vector3;
      // The shader draws y + uCenter.y - 10.
      expect(at.getY(0) + center.y - 10).toBeCloseTo(-30);
    }
  });
  it('is never folded into the rain box: it shares the shader but keeps its own box', () => {
    const material = new Bolt(rain).mesh.material as THREE.ShaderMaterial;
    expect(material.vertexShader).toBe(rain.vertexShader); // one program
    // City's board and the furthest strike lie well inside one unfaded box centred on the origin.
    expect(material.uniforms.uBox.value * 0.45).toBeGreaterThan(100_000);
    expect([material.uniforms.uZoom.value, material.uniforms.uAnchorY.value]).toEqual([0, 0]);
  });
  it('strikes inside the view, close in and from the full board', () => {
    for (const orbit of [200, 2500, 11000, 32000])
      for (const tilt of [20, 55, 80]) {
        // City's far plane (city.ts): 20 km, or the orbit limit and 4 km.
        const camera = new THREE.PerspectiveCamera(22, 1.6, 20, Math.max(20000, orbit + 4000));
        const t = THREE.MathUtils.degToRad(tilt);
        camera.position.set(0, orbit * Math.cos(t), orbit * Math.sin(t));
        camera.lookAt(0, 0, 0);
        camera.updateMatrixWorld();
        let n = 0;
        const bolt = new Bolt(rain, () => ((n++ % 7) + 0.5) / 7);
        bolt.strike(camera, 0, 900, everywhere);
        // The trunk's first vertex is its foot.
        const foot = new THREE.Vector3().fromBufferAttribute(bolt.mesh.geometry.getAttribute('position') as THREE.BufferAttribute, 0);
        const seen = foot.project(camera);
        expect(Math.abs(seen.x), `x at ${orbit} m, ${tilt}°`).toBeLessThan(1);
        expect(Math.abs(seen.y), `y at ${orbit} m, ${tilt}°`).toBeLessThan(1);
        const at = bolt.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
        const v = new THREE.Vector3();
        for (let i = 0; i < at.count; i++) expect(v.fromBufferAttribute(at, i).project(camera).z, `past the far plane at ${orbit} m, ${tilt}°`).toBeLessThan(1);
      }
  });
  it('strikes only the board from the full-board view, and not at all with the board out of view', () => {
    const camera = new THREE.PerspectiveCamera(22, 1.6, 20, 36000);
    const t = THREE.MathUtils.degToRad(55);
    camera.position.set(0, 32000 * Math.cos(t), 32000 * Math.sin(t));
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const board = (x: number, z: number) => Math.abs(x) < 2000 && Math.abs(z) < 4000;
    let seed = 1;
    const bolt = new Bolt(rain, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    let struck = 0;
    for (let i = 0; i < 200; i++) {
      const foot = bolt.strike(camera, 0, 900, board);
      if (!foot) continue;
      struck++;
      expect(board(foot.x, foot.z), `foot at ${Math.round(foot.x)}, ${Math.round(foot.z)}`).toBe(true);
      // The middle strand's first vertex is the foot itself.
      const at = bolt.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      expect(board(at.getX(at.count / 3), at.getZ(at.count / 3))).toBe(true);
    }
    expect(struck).toBeGreaterThan(190);
    expect(bolt.strike(camera, 0, 900, () => false)).toBeNull();
  });
  it('still finds a small board from 32 km at a flat tilt, where the far plane is near', () => {
    // City's midtown camera: far is the orbit limit and 4 km.
    const camera = new THREE.PerspectiveCamera(22, 1.6, 20, 36000);
    const t = THREE.MathUtils.degToRad(70);
    camera.position.set(0, 32000 * Math.cos(t), 32000 * Math.sin(t));
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    let seed = 1;
    const bolt = new Bolt(rain, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    let struck = 0;
    for (let i = 0; i < 100; i++) if (bolt.strike(camera, 0, 900, (x, z) => Math.abs(x) < 3000 && Math.abs(z) < 3000)) struck++;
    expect(struck).toBeGreaterThan(90);
  });
});
