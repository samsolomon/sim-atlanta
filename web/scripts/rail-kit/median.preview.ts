import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NORTH_LINE, northLineDepths, northLineGuideway, northLinePiers, northLineProfile, northLineStructure } from '../../src/city/midtown-marta-guideway';
import { Builder, compactAttributes } from '../../src/vignette/geom';
import { colourDrop, updateFarForms } from '../../src/terrain/far-form';
import { cq400Geometry, cq400Material, LINE_COLORS } from '../../src/vignette/cq400';
import { TRAFFIC_MODELS } from '../../src/vignette/traffic-models';
import { vehicleMaterial } from '../../src/vignette/vehicles';
import { lowGuideway, registerLowTrack } from './low-guideway';
import { medianFixture } from './median.fixture';
import { medianBarriers, medianProfile } from './median';
import type { Median } from './median';
import type { Fixture } from './preview';

// The full study retains both banks. The detail view keeps whole triangles
// near the central road. Copy the retained attributes so fit ignores the rest.
function section(mesh: THREE.Mesh, half: number, low: boolean, replaceRails = false) {
  const source = mesh.geometry;
  if (source.index) throw Error('Expected an unindexed guideway');
  const positions = source.getAttribute('position');
  const normals = source.getAttribute('normal');
  const railing = colourDrop(source, ['#b9bcb8']);
  const bracket = colourDrop(source, ['#3f3d3a']);
  const pier = colourDrop(source, ['#9b978d']);
  const sleeper = colourDrop(source, ['#523f33']);
  const vertices: number[] = [];
  for (let i = 0; i < positions.count; i += 3) {
    if ([0, 1, 2].every(k => Math.abs(positions.getX(i + k)) > half)) continue;
    const tri = i / 3;
    if (replaceRails && railing(tri)) {
      // The inherited lamp mast shares the railing paint. Its vertical
      // faces span 3.2 m, whereas the original railings stop at 1.1 m.
      const ys = [0, 1, 2].map(k => positions.getY(i + k));
      if (Math.max(...ys) - Math.min(...ys) < 2) continue;
    }
    // The top of each bearing tier is inside the next tier or the girder.
    if (low && pier(tri) && normals.getY(i) > 0.9) continue;
    if (low && (bracket(tri) || (sleeper(tri) && normals.getY(i) < 0.9))) continue;
    vertices.push(i, i + 1, i + 2);
  }
  const geometry = new THREE.BufferGeometry();
  for (const [key, attr] of Object.entries(source.attributes)) {
    const size = attr.itemSize;
    const data = attr.array.slice(0, vertices.length * size);
    vertices.forEach((v, i) => data.set(attr.array.subarray(v * size, v * size + size), i * size));
    geometry.setAttribute(key, new THREE.BufferAttribute(data, size, attr.normalized));
  }
  mesh.geometry = geometry;
  source.dispose();
  return mesh;
}

// Baseline is the existing North Line kit, with its own two span axes,
// ordinary road centreline and native six-metre crossing assumption.
function existingGuideway(input: Median) {
  const spans = input.tracks.map(line => ({
    name: NORTH_LINE, kind: 'bridge' as const, cls: 'rail',
    pts: line.pts.filter(([x]) => Math.abs(x) <= 81),
  }));
  const roads = input.roads.map(r => ({ cls: 'primary', pts: r.axis.pts }));
  const draft = northLineProfile(input.tracks, spans, input.ground, roads);
  const piers = northLinePiers(draft, roads, () => false, spans, input.ground);
  const depths = northLineDepths(draft, piers);
  const profile = northLineProfile(input.tracks, spans, input.ground, roads, i => depths[i]);
  return { profile, piers };
}

const median: Fixture = (params, low, night) => {
  const kind = params.get('case');
  const input = medianFixture(kind === 'straight' || kind === 'curved' ? kind : 'skew');
  const before = params.has('before');
  const { profile, piers } = before ? existingGuideway(input) : medianProfile(input);
  const light = low && !before && params.get('form') !== 'legacy';
  const far = light && params.get('form') === 'far';
  const whole = params.has('whole');
  const half = whole ? Infinity : 42;
  const { mesh, lamps } = northLineStructure(profile, piers, input.ground);
  const meshes: THREE.Mesh[] = [
    section(light ? lowGuideway(input, profile) : northLineGuideway(input.tracks, profile, input.ground), half, low),
    section(mesh, half, low, !before),
    lamps,
  ];
  if (!before && !light) {
    const concrete = new Builder();
    medianBarriers(concrete, profile, low ? 'low' : 'high');
    const barrier = section(new THREE.Mesh(compactAttributes(concrete.geometry({ byteNormals: true })), mesh.material), half, low);
    // The deck edge and piers share the same concrete batch on both tiers.
    mesh.userData.parapetTriangles = barrier.geometry.attributes.position.count / 3;
    const combined = mergeGeometries([mesh.geometry, barrier.geometry]);
    if (!combined) throw Error('Incompatible span attributes');
    mesh.geometry.dispose();
    barrier.geometry.dispose();
    mesh.geometry = combined;
  }
  const track = input.tracks[0];
  const u = track.length / 2, p = track.at(u);
  const colour = LINE_COLORS.red;
  const car = new THREE.Mesh(cq400Geometry({ cab: true, u0: 0, u1: 0.25 }, colour),
    cq400Material(colour, { value: 1 }, night));
  car.name = 'Scale CQ400';
  car.position.set(p.x, profile.at(track, u) + 0.07, p.z);
  car.rotation.y = Math.atan2(p.dx, p.dz);
  meshes.push(car);
  const road = input.roads[0], r = road.axis.at(road.axis.length / 2);
  const pavement = new Builder();
  pavement.box(2 * road.halfWidth, road.top, road.axis.length, 0, road.top / 2, 0, '#65666a');
  const width = whole ? 630 : 100;
  const length = road.axis.length;
  for (const side of [-1, 1]) {
    pavement.box(0.16, 0.012, length, side * 5.35, road.top, 0, '#f4ead0');
    pavement.box(0.1, 0.012, length, side * 0.12, road.top, 0, '#e8b24e');
  }
  const angle = Math.atan2(r.dx, r.dz);
  const terrain = new THREE.Mesh(pavement.geometry().rotateY(angle), new THREE.MeshLambertMaterial({ vertexColors: true }));
  terrain.name = 'Study ramp';
  const ground = new THREE.Mesh(new THREE.BoxGeometry(width, 0.2, 100), new THREE.MeshLambertMaterial({ color: '#9baf86' }));
  ground.position.y = -0.1;
  ground.name = 'Study ground';
  meshes.push(terrain, ground);
  for (const offset of [-13, 3, 21]) {
    const model = TRAFFIC_MODELS[offset === 3 ? 'pickup' : 'sedan'];
    const vehicle = new THREE.Mesh(model.build({ near: !low, lean: low }), vehicleMaterial(night));
    const lane = offset === 3 ? -2.6 : 2.6;
    vehicle.name = 'Scale traffic';
    vehicle.position.set(r.dx * offset + lane * r.nx, road.top, r.dz * offset + lane * r.nz);
    vehicle.rotation.y = angle + (lane < 0 ? Math.PI : 0);
    meshes.push(vehicle);
  }
  for (const part of meshes) part.receiveShadow = part.castShadow = true;
  if (light) registerLowTrack(meshes[0], lamps, far);
  // The default Low study follows the orbit. An explicit form pins a
  // comparison even on the other side of the distance boundary.
  return {
    title: before ? 'North Line study' : 'Median study',
    meshes,
    update: light && !params.has('form') ? eye => updateFarForms(eye, 'low', night.value) : undefined,
    setNight(on) {
      lamps.material.emissiveIntensity = on ? 1 : 0;
      lamps.visible = !far || on;
    },
  };
};

export default median;
