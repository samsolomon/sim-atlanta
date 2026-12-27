import { Builder } from '../../src/vignette/geom';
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
  const ground = studyGround(panel, low, params.has('before'));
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

// The cut is a section through the terrain. Match the wall samples so
// the street reaches its outside face even on the curved study.
function studyGround(panel: StationPanel, low: boolean, bare: boolean) {
  const { track, cutDepth, halfWidth } = panel;
  const b = new Builder();
  const endShift = Math.max(Math.abs(track.point(0).x), Math.abs(track.point(track.length).x));
  b.box(46 + 2 * endShift, .4, 218, 0, -.25, 0, '#999381');
  if (cutDepth) {
    const n = Math.ceil(track.length / (low ? 15 : 6));
    for (const side of [-1, 1]) {
      function point(i: number, v: number, h: number) {
        const p = track.point(track.length * i / n), x = (v + halfWidth + .5) * side;
        return [p.x - p.dz * x, p.bedY + h, p.z + p.dx * x];
      }
      const top = (i: number, v: number) => point(i, v, cutDepth);
      for (let i = 0; i < n; i++) {
        const a = side === 1 ? i : i + 1, z = side === 1 ? i + 1 : i;
        if (bare) b.quad(point(a, 0, -.05), top(a, 0), top(z, 0), point(z, 0, -.05), '#948675');
        b.quad(top(a, 0), top(a, 3), top(z, 3), top(z, 0), '#c8beab');
        b.quad(top(a, 3), top(a, 8), top(z, 8), top(z, 3), '#8b9a70');
        b.quad(point(z, 8, -.05), top(z, 8), top(a, 8), point(a, 8, -.05), '#948675');
      }
      for (const end of [0, n]) {
        const l = (end === 0) === (side === 1) ? 0 : 8, r = 8 - l;
        b.quad(point(end, l, -.05), point(end, r, -.05), top(end, r), top(end, l), '#948675');
      }
    }
  }
  const ground = new THREE.Mesh(b.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  ground.name = 'Study ground';
  ground.receiveShadow = true;
  return ground;
}
