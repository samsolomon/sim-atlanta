import * as THREE from 'three';
import { Builder, compactAttributes } from '../../src/vignette/geom';
import { cq400Geometry, cq400Material, LINE_COLORS } from '../../src/vignette/cq400';
import { canterbury, junction } from './junction';
import { drawTurnout } from './turnout';
import type { Fixture } from './preview';

const preview: Fixture = (params, low, night) => {
  const before = params.has('before');
  const body = new Builder();
  const parts = canterbury.map(t => drawTurnout(body, t, low, before));
  const track = new THREE.Mesh(compactAttributes(body.geometry({ byteNormals: true })),
    new THREE.MeshLambertMaterial({ vertexColors: true }));
  track.name = 'Canterbury switches';
  track.userData.parts = parts;
  track.receiveShadow = true;
  const ground = new THREE.Mesh(new THREE.BoxGeometry(46, .16, 190),
    new THREE.MeshLambertMaterial({ color: '#939f78' }));
  ground.position.set(0, -.105, -38);
  ground.name = 'Study ground';
  const graph = junction(canterbury);
  const cars = canterbury.map(({ track }, i) => {
    // Keep both scale cars on connected track for the straight control.
    const path = i || before ? 'gold' : 'red';
    const direction = i ? -1 : 1;
    const exit = graph.path({ track, path, direction })[i ? 0 : 1].edge;
    const p = graph.ports.get(exit.to)!;
    const colour = LINE_COLORS[i ? 'gold' : 'red'];
    const car = new THREE.Mesh(cq400Geometry({ cab: true, u0: 0, u1: .25 }, colour),
      cq400Material(colour, { value: 1 }, night));
    car.name = 'Scale CQ400';
    car.position.set(p.x - 24 * p.dx, p.railhead - 24 * p.grade, p.z - 24 * p.dz);
    car.rotation.y = Math.atan2(direction * p.dx, direction * p.dz);
    car.castShadow = true;
    return car;
  });
  return { title: 'Canterbury Junction', meshes: [track, ground, ...cars] };
};

export default preview;
