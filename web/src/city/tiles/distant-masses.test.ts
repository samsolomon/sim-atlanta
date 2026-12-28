import { expect, it } from 'vitest';
import { BoxGeometry, DirectionalLight, Group, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { Bridge } from './bridge';
import { Selection, cost, limits } from './selection';
import type { StripRuntime } from './runtime';

function fixture() {
  const selection = new Selection('low');
  const bridge = new Bridge({ selection } as StripRuntime, new Group(), [], [0,0,1,1], { value: 0 }, () => {});
  selection.charge('shared', limits.low);
  const camera = new PerspectiveCamera(22, 1.6, 1, 40000);
  const sun = new DirectionalLight();
  sun.position.set(0, 200, 1);
  const mesh = new Mesh(new BoxGeometry(500, 300, 500));
  mesh.position.set(0, 0, 2000);
  mesh.scale.setScalar(0.1);
  mesh.updateMatrix();
  mesh.castShadow = true;
  mesh.geometry.setDrawRange(3, 18);
  const entry = { mesh, visible: true };
  const area = { id:'east-s5', ox:0, oz:2000, bottomY:0, ground:{step:40, cols:2, rows:2},
    bounds:{minX:0,maxX:40,minZ:2000,maxZ:2040}, buildings:1, ringVerts:4, roofTris:2 };
  bridge.distant.add(area, entry);
  return { entry, mesh, camera, sun, bridge, selection, update: () => bridge.distant.update(camera, sun) };
}

it('restores before a turn, an orbit in either direction or a reversal, preserving a partial fade', () => {
  const { mesh, entry, camera, update, bridge, selection } = fixture();
  update();
  expect(mesh.visible).toBe(false);
  expect(bridge.frameCost()).toEqual({ ...limits.low, triangles: limits.low.triangles - 10 });
  expect(selection.fits(cost(0,1))).toBe(false);
  expect(selection.charge('uninterruptible', cost(0,1))).toBe(false);
  for (const direction of [1,-1]) {
    for (const orbit of [540,2200,540]) {
      for (let i=0;i<=360;i+=5) {
        const a = direction*i*Math.PI/180;
        camera.position.set(orbit*Math.sin(a), 0, orbit*Math.cos(a));
        camera.lookAt(0,0,0);
        update();
        const point = mesh.position.clone().project(camera);
        if (Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z)) <= 1) {
          expect(mesh.visible).toBe(true);
          expect(bridge.frameCost()).toEqual(limits.low);
        }
      }
    }
  }
  camera.position.set(0,0,0);
  camera.lookAt(mesh.position);
  update();
  expect(mesh.visible).toBe(true);
  expect(mesh.geometry.drawRange).toEqual({ start:3, count:18 });
  entry.visible = false;
  update();
  expect(mesh.visible).toBe(false);
});

it('retains an off-camera caster at the edge of the upcoming sun box without changing the cached map', () => {
  const { mesh, sun, update, bridge } = fixture();
  update();
  expect(mesh.visible).toBe(false);
  const before = sun.shadow.matrix.clone();
  sun.target.position.set(29,0,2000);
  sun.position.copy(sun.target.position).add(new Vector3(0,200,1));
  update();
  expect(sun.shadow.matrix).toEqual(before);
  expect(mesh.visible && mesh.castShadow).toBe(true);
  expect(bridge.distant.omitted).toBe(0);
  sun.target.position.x = sun.position.x = 40;
  update();
  expect(mesh.visible).toBe(false);
});
