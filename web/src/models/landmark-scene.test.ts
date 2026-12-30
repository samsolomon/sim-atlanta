import { Box3, Mesh, MeshLambertMaterial, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene, LANDMARKS, type LandmarkKind } from './landmark-scene';
import { widenedFov } from './view-fov';

describe('Terminus in the Model Lab', () => {
  it('retains the measured roof and district extents on both tiers', () => {
    const low = createLandmarkScene('terminus', true);
    const high = createLandmarkScene('terminus', false);
    for (const [model, triangles, bytes] of [[low, 5_842, 755_472], [high, 9_182, 1_190_880]] as const) {
      const box = new Box3().setFromObject(model.group);
      expect(box.max.y).toBeCloseTo(147.9, 3);
      expect(box.min.z).toBeCloseTo(-113.27, 3);
      expect(box.max.z).toBeCloseTo(118, 3);
      expect(model.draws).toBe(2);
      expect(model.triangles).toBeLessThanOrEqual(triangles);
      expect(model.bytes).toBeLessThanOrEqual(bytes);
      model.dispose();
    }
  });

  it.each([true, false])('continues all 15 fins through the 68 m join (low=%s)', low => {
    const model = createLandmarkScene('terminus', low);
    const [shell] = model.group.children as Mesh[];
    const position = shell.geometry.getAttribute('position');
    const finRanges: number[][] = [];
    for (let i = 0; i < position.count; i += 3) {
      const vertices = [i, i + 1, i + 2];
      if (!vertices.every(v => Math.abs(position.getX(v) - 30.09) < .001)) continue;
      const ys = vertices.map(v => position.getY(v));
      if (Math.abs(Math.min(...ys) - .65) > .001 || Math.max(...ys) <= 68) continue;
      finRanges.push(vertices.map(v => position.getZ(v)).sort((a, b) => a - b));
    }
    expect(finRanges).toHaveLength(30);
    for (let i = 0; i < finRanges.length; i += 2) {
      const start = 67.7 + 48.6 * (i / 2 + 1) / 16 - .575;
      for (const [left, , right] of finRanges.slice(i, i + 2)) {
        expect(left).toBeCloseTo(start, 3);
        expect(right).toBeCloseTo(start + 1.15, 3);
      }
    }
    model.dispose();
  });

  it('keeps occupied rooms one floor high below and beside the separately lit diagonal', () => {
    const model = createLandmarkScene('terminus', false);
    const [, lamps] = model.group.children as Mesh[];
    const position = lamps.geometry.getAttribute('position');
    const roomSills: number[] = [];
    let diagonal = 0;
    for (let i = 0; i < position.count; i += 3) {
      const vertices = [i, i + 1, i + 2];
      if (vertices.every(v => Math.abs(position.getX(v) - 30.18) < .001)) diagonal++;
      if (!vertices.every(v => Math.abs(position.getX(v) - 30.07) < .001 && position.getY(v) >= 8)) continue;
      const ys = vertices.map(v => position.getY(v));
      expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(4, 3);
      roomSills.push(Math.min(...ys));
    }
    expect(roomSills.some(y => y < 68)).toBe(true);
    expect(roomSills.some(y => y >= 68)).toBe(true);
    expect(diagonal).toBe(2);
    model.dispose();
  });

  it('switches the existing panes between reflected daylight and emissive night', () => {
    const model = createLandmarkScene('terminus', false);
    const materials = model.group.children.map(mesh => (mesh as Mesh).material as MeshLambertMaterial);
    expect(materials.map(material => material.emissiveIntensity)).toEqual([1, 0]);
    expect(materials.every(material => material.map === null && material.emissiveMap === null)).toBe(true);
    model.setNight(1);
    expect(materials[1].emissiveIntensity).toBeGreaterThan(0);
    model.setNight(0);
    expect(materials[1].emissiveIntensity).toBe(0);
    model.dispose();
  });
});

describe('landmark view presets on narrow stages', () => {
  // The desktop Lab stage, then the narrower ones the standalone sidebar leaves (550 x 900 last).
  const DESKTOP = 1.45, STAGES = [DESKTOP, 1, 550 / 900];
  // These presets frame the building and let its wide surroundings run off, even on desktop.
  // The two malls (and their far forms) are the same until the narrow-stage framing in #1309 is done.
  const RUNS_OFF: LandmarkKind[] = ['armour-shop', 'buckhead-theatre', 'terminus',
    'lenox-square', 'lenox-square-far', 'phipps-plaza', 'phipps-plaza-far',
    // Lawns and gardens run off; the houses and museum are framed.
    'swan-house', 'governors-mansion', 'history-center'];

  it.each(Object.keys(LANDMARKS) as LandmarkKind[])('%s is not cropped by a narrow stage', id => {
    const model = createLandmarkScene(id, false);
    model.group.updateMatrixWorld(true);
    for (const [name, view] of Object.entries(LANDMARKS[id].views)) {
      const { pos, target, fov, minAspect } = view as { pos: number[]; target: number[]; fov: number; minAspect?: number };
      let allowed = 1;
      for (const aspect of STAGES) {
        const camera = new PerspectiveCamera(widenedFov(fov, minAspect, aspect), aspect);
        camera.position.fromArray(pos);
        camera.lookAt(new Vector3().fromArray(target));
        camera.updateMatrixWorld(true);
        camera.updateProjectionMatrix();
        let widest = 0;
        const point = new Vector3();
        model.group.traverse(object => {
          if (!(object instanceof Mesh)) return;
          const position = object.geometry.getAttribute('position');
          for (let i = 0; i < position.count; i++) {
            point.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld);
            // The Theatre's Front is framed on its 30.5 m facade alone, not the park around it.
            if (id === 'buckhead-theatre' && name === 'Front' && (point.z > 3 || Math.abs(point.x) > 15.5)) continue;
            if (point.clone().applyMatrix4(camera.matrixWorldInverse).z > -1) continue;
            widest = Math.max(widest, Math.abs(point.project(camera).x));
          }
        });
        if (aspect === DESKTOP && RUNS_OFF.includes(id)) allowed = Math.max(1, widest * 1.001);
        expect(widest, `${name} at ${aspect}`).toBeLessThanOrEqual(allowed);
      }
    }
    model.dispose();
  });
});
