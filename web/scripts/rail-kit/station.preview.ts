import * as THREE from 'three';
import { cq400Geometry, cq400Material, LINE_COLORS } from '../../src/vignette/cq400';
import { dwell, type StationPanel } from './station-panel';
import { stationParts } from './station-parts';
import type { Fixture } from './preview';

export function fixture(kind: string, curved: boolean, side: boolean): StationPanel {
  const track = { length: 210, point(s: number) {
    const d = s - 105;
    const angle = curved ? d / 1800 : 0;
    return { x: curved ? 1800 * (1 - Math.cos(angle)) : 0, z: curved ? -1800 * Math.sin(angle) : -d,
      dx: Math.sin(angle), dz: -Math.cos(angle), bedY: 0 };
  } };
  return { track, halfWidth: 14, cutDepth: kind === 'grade' ? 0 : 5.95,
    cover: kind === 'covered' ? [119, 169] : undefined, soffit: 5.3,
    accessPlatform: side ? 'west' : 'centre', canopy: { underside: 4.55, bay: 12 },
    offsets: { a: -5, b: 5 },
    platforms: side ? [
      { id: 'west', start: 6, end: 204, bounds: [-12, 0], edges: [{ trackId: 'a', side: 'left' }] },
      { id: 'east', start: 6, end: 204, bounds: [0, 12], edges: [{ trackId: 'b', side: 'right' }] },
    ] : [{ id: 'centre', start: 6, end: 204, bounds: [-4, 4], edges: [
      { trackId: 'a', side: 'right' }, { trackId: 'b', side: 'left' },
    ] }],
  };
}

const preview: Fixture = (params, low, night) => {
  const panel = fixture(params.get('case') ?? 'covered', params.has('curve'), params.has('side'));
  const mesh = stationParts(panel, low, params.has('before'));
  const ground = new THREE.Mesh(new THREE.BoxGeometry(46, .4, 218),
    new THREE.MeshLambertMaterial({ color: '#999381' }));
  ground.name = 'Study ground';
  ground.position.y = -.25;
  const train = dwell(panel, panel.platforms[0].id, 'a', 105, params.has('reverse') ? -1 : 1, 6);
  const cars = train.map((p, i) => {
    const colour = LINE_COLORS.blue;
    const car = new THREE.Mesh(cq400Geometry({ cab: p.cab, u0: i / 6, u1: (i + 1) / 6 }, colour),
      cq400Material(colour, { value: 1 }, night));
    car.name = 'Scale CQ400';
    car.position.set(p.x, p.y, p.z);
    car.rotation.y = p.angle;
    car.castShadow = true;
    return car;
  });
  return { title: 'Station sections', meshes: [mesh, ground, ...cars] };
};
export default preview;
