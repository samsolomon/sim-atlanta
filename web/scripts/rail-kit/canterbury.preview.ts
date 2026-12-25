import * as THREE from 'three';
import { Builder, compactAttributes } from '../../src/vignette/geom';
import { CAR_GAP, CAR_LENGTH, LINE_COLORS, cq400Consist, cq400Geometry, cq400Material } from '../../src/vignette/cq400';
import { carPose } from './canterbury-clearance';
import { drawCanterbury, groundGrid, nearest, railAt, railLine, type Name, type Way } from './canterbury-track';
import type { Fixture } from './preview';

/** One four-car train per track, by the middle of the train in metres past the split. Red south
 * crosses above Gold south. Direction by track is INFERRED from right-hand running. */
export const TRAINS: { name: Name; line: 'red' | 'gold'; direction: 1 | -1; s: number }[] = [
  { name: '400-west', line: 'red', direction: -1, s: 545 },
  { name: 'north-west', line: 'gold', direction: -1, s: 530 },
  { name: '400-east', line: 'red', direction: 1, s: 400 },
  { name: 'north-east', line: 'gold', direction: 1, s: 300 },
];

/** Surveyed ground, held below the beds so the coarse grid cannot show through the ballast. */
function groundMesh(ways: Way[]) {
  const b = new Builder();
  const lines = ways.map(railLine);
  const rows = groundGrid.map(row => row.map(([x, y, z]) => {
    let top = Infinity;
    for (const line of lines) {
      const near = nearest(line, x, z);
      if (near.off < 7) top = Math.min(top, near.p[1] - .7);
    }
    return [x, Math.min(y, top), z];
  }));
  for (let i = 1; i < rows.length; i++) for (let k = 1; k < rows[i].length; k++)
    b.quad(rows[i - 1][k - 1], rows[i - 1][k], rows[i][k], rows[i][k - 1], '#8b9571');
  // Close the sides so the board reads as a cut block of land.
  const last = rows.length - 1, side = rows[0].length - 1;
  const rim = [rows[0], rows.map(r => r[side]), [...rows[last]].reverse(), rows.map(r => r[0]).reverse()];
  for (const edge of rim) for (let i = 1; i < edge.length; i++) {
    const [p, q] = [edge[i - 1], edge[i]];
    b.quad(p, q, [q[0], q[1] - 2, q[2]], [p[0], p[1] - 2, p[2]], '#7d745f');
  }
  const mesh = new THREE.Mesh(b.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = 'Study ground';
  mesh.receiveShadow = true;
  return mesh;
}

function train(way: Way, { line, direction, s }: typeof TRAINS[number], night: { value: number }) {
  const rails = railLine(way), middle = railAt(way, s), colour = LINE_COLORS[line], cars = cq400Consist(1);
  return cars.map(({ spec, flip, litEnd }, i) => {
    const facing = (flip ? -direction : direction) as 1 | -1;
    const at = middle + direction * ((cars.length - 1) / 2 - i) * (CAR_LENGTH + CAR_GAP);
    const role = litEnd ? (i === 0 ? 1 : -1) : 0;
    const car = new THREE.Mesh(cq400Geometry(spec, colour), cq400Material(colour, { value: role }, night));
    car.name = 'Scale CQ400';
    car.userData.track = way.name;
    car.applyMatrix4(carPose(rails, at, facing));
    car.castShadow = car.receiveShadow = true;
    return car;
  });
}

const preview: Fixture = (_params, low, night) => {
  const { builder, parts, ways } = drawCanterbury(low);
  const track = new THREE.Mesh(compactAttributes(builder.geometry({ byteNormals: true })),
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  track.name = 'Canterbury';
  track.userData.parts = parts;
  track.castShadow = track.receiveShadow = true;
  const cars = TRAINS.flatMap(t => train(ways.find(w => w.name === t.name)!, t, night));
  return { title: 'Canterbury Junction', meshes: [track, groundMesh(ways), ...cars] };
};
export default preview;
