import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rain } from '../vignette/weather';
import { Bolt } from './lightning-bolt';

describe('bolt', () => {
  const rain = new Rain(10).mesh.material as THREE.ShaderMaterial;
  it('strikes inside the view, close in and from the full board', () => {
    for (const orbit of [200, 2500, 12000, 32000])
      for (const tilt of [20, 55, 80]) {
        const camera = new THREE.PerspectiveCamera(22, 1.6, 20, 80000);
        const t = THREE.MathUtils.degToRad(tilt);
        camera.position.set(0, orbit * Math.cos(t), orbit * Math.sin(t));
        camera.lookAt(0, 0, 0);
        camera.updateMatrixWorld();
        let n = 0;
        const bolt = new Bolt(rain, () => ((n++ % 7) + 0.5) / 7);
        bolt.strike(camera, 0, 900);
        // The trunk's first vertex is its foot.
        const foot = new THREE.Vector3().fromBufferAttribute(bolt.mesh.geometry.getAttribute('position') as THREE.BufferAttribute, 0);
        const seen = foot.project(camera);
        expect(Math.abs(seen.x), `x at ${orbit} m, ${tilt}°`).toBeLessThan(1);
        expect(Math.abs(seen.y), `y at ${orbit} m, ${tilt}°`).toBeLessThan(1);
      }
  });
});
