import { InstancedMesh, MathUtils, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene, LANDMARKS } from '../landmark-scene';

const MALLS = ['lenox-square', 'lenox-square-far', 'phipps-plaza', 'phipps-plaza-far'] as const;

describe('mall view presets on a narrow stage', () => {
  it.each(MALLS)('%s Top holds the whole model in a 550 px wide stage', id => {
    const model = createLandmarkScene(id, false);
    model.group.updateMatrixWorld(true);
    const { pos, target, fov, minAspect } = LANDMARKS[id].views.Top;
    // The standalone Lab widens the field of view the same way (viewFov in main.ts).
    const aspect = 550 / 1000;
    const half = Math.tan(MathUtils.degToRad(fov / 2)) * Math.max(1, minAspect / aspect);
    const camera = new PerspectiveCamera(MathUtils.radToDeg(2 * Math.atan(half)), aspect);
    camera.position.set(...pos);
    camera.lookAt(new Vector3(...target));
    camera.updateMatrixWorld(true);
    const point = new Vector3();
    let across = 0, down = 0;
    model.group.traverse(object => {
      // The lab's sloping stage may run off the frame; the model may not.
      if (!(object instanceof Mesh) || object instanceof InstancedMesh || object.userData.labOnly) return;
      const position = object.geometry.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld).project(camera);
        across = Math.max(across, Math.abs(point.x));
        down = Math.max(down, Math.abs(point.y));
      }
    });
    expect(across).toBeLessThanOrEqual(1);
    expect(down).toBeLessThanOrEqual(1);
    model.dispose();
  });
});
