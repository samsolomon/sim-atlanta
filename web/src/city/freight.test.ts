import * as THREE from 'three';
import { expect, it } from 'vitest';
import { CityFreight, DOWNTOWN_ENTRY_MS, DOWNTOWN_SLOT_MS } from './freight';
import { createNorcrossFreight, FREIGHT_SLOT_MS, FREIGHT_SPEED_MPS, norcrossPassage } from './brookwood-freight';
import { COUPLER_GAP, passageSummary } from './freight-consist';
import { CityGhosts, GHOST, GHOST_SCALE } from './ghosts';
import { FREIGHT_LENGTH } from '../vignette/freight-stock';
import { FREIGHT_CLIP_PLANES, FreightBatches, freightMaterial } from './freight-batches';
import { BOX_40_SCALE } from '../vignette/intermodal';
import { leadFirst } from './vehicle-follow';

const point = (s: number, rise = .02) => ({ s, position: new THREE.Vector3(s, s * rise, 0) });
/** Slot 0 runs up the chainage from the first section's start. */
const at = (head: number) => DOWNTOWN_ENTRY_MS + head / 4.5 * 1000;

it('follows both trucks across joined treads and clips a car at a mapped cover gap', () => {
  const freight = new CityFreight([[point(30), point(0)], [point(30), point(100)], [point(350), point(400)]], []);
  const lead = freight.poses.children[0] as THREE.Object3D & { material: THREE.MeshLambertMaterial };
  const leadLength = FREIGHT_LENGTH[freight.passage(0).units[0].kind];
  freight.update(at(42));
  expect(lead.userData.trainId).toBe('illustrative:freight:downtown');
  expect(lead.position.x).toBeCloseTo(42 - leadLength / 2);
  expect(lead.position.y).toBeCloseTo(lead.position.x * .02);
  // The lead faces the direction of travel (+x here).
  expect(new THREE.Vector3(0, 0, 1).applyQuaternion(lead.quaternion).x).toBeGreaterThan(.99);
  // Materials are padded to FREIGHT_CLIP_PLANES with planes that never clip; count the real ones.
  const real = () => lead.material.clippingPlanes!.filter(p => p.constant < 1e5);
  expect(lead.material.clippingPlanes).toHaveLength(FREIGHT_CLIP_PLANES);
  expect(real()).toHaveLength(0); // crosses the joined seam
  freight.update(at(108));
  expect(lead.visible).toBe(true);
  expect(real()).toHaveLength(1);
  expect(real()[0].distanceToPoint(point(101).position)).toBeLessThan(0);
  freight.update(at(310));
  // Nothing is drawn wholly inside the cover between 100 m and 350 m.
  for (const car of freight.poses.children.filter(c => c.visible)) {
    const half = car.userData.lengthM / 2;
    expect(car.position.x - half < 100 || car.position.x + half > 350).toBe(true);
  }
  freight.update(at(42));
  expect(lead.position.x).toBeCloseTo(42 - leadLength / 2); // clock rewind
  freight.dispose();
  expect(freight.group.children).toHaveLength(0);
});

it('runs odd slots the other way with the lead still facing forward', () => {
  const freight = new CityFreight([[point(0, 0), point(2000, 0)]], []);
  freight.update(DOWNTOWN_ENTRY_MS + DOWNTOWN_SLOT_MS + 100 / 4.5 * 1000);
  const lead = freight.poses.children[0];
  const leadLength = FREIGHT_LENGTH[freight.passage(1).units[0].kind];
  expect(lead.visible).toBe(true);
  expect(lead.position.x).toBeCloseTo(2000 - 100 + leadLength / 2);
  expect(new THREE.Vector3(0, 0, 1).applyQuaternion(lead.quaternion).x).toBeLessThan(-.99);
  freight.dispose();
});

it('does not expose an 11 m sliver just because the consist can include a shorter switcher', () => {
  for (const length of [11, 12]) {
    const freight = new CityFreight([[point(0, 0), point(length, 0)]], []);
    freight.update(at(10));
    expect(freight.visibleCars).toBe(length === 11 ? 0 : 1);
    freight.dispose();
  }
});

it('draws one instanced batch per car kind and clip material, matching every visible pose', () => {
  const tracks = [[point(0), point(150)], [point(180), point(350)]];
  const freight = new CityFreight(tracks, []);
  const matrix = new THREE.Matrix4();
  try {
    for (const head of [140, 190, 280, 700, 140]) {
      freight.update(at(head));
      const batches = freight.group.children.filter((mesh): mesh is THREE.InstancedMesh =>
        mesh instanceof THREE.InstancedMesh && mesh.visible);
      const count = batches.reduce((sum, mesh) => sum + mesh.count, 0);
      expect(count).toBe(freight.visibleCars);
      expect(freight.draws).toBe(batches.length);
      const kinds = new Set(freight.passage(0).units.map(u => u.kind));
      expect(batches.length).toBeLessThanOrEqual(kinds.size * 2 * tracks.length);
      for (const car of freight.poses.children.filter(c => c.visible) as (THREE.Object3D & { material: THREE.Material })[]) {
        car.updateMatrix();
        expect(batches.some(batch => batch.material === car.material && Array.from({ length: batch.count }, (_, i) => {
          batch.getMatrixAt(i, matrix);
          return matrix.elements.every((v, j) => Math.abs(v - car.matrix.elements[j]) < .0001);
        }).some(Boolean))).toBe(true);
      }
    }
  } finally {
    freight.dispose();
  }
});

it('gives every freight material the same clipping-plane count, so instanced freight shares one program', () => {
  const freight = new CityFreight([[point(0), point(150)], [point(180), point(350)]], [new THREE.Plane(new THREE.Vector3(1, 0, 0), 10)]);
  for (const head of [20, 160, 300]) {
    freight.update(at(head));
    for (const mesh of freight.group.children.filter((m): m is THREE.InstancedMesh => m instanceof THREE.InstancedMesh)) {
      expect((mesh.material as THREE.Material).clippingPlanes).toHaveLength(FREIGHT_CLIP_PLANES);
      // One container patch and cache key on every freight material, and every shape binds its attributes.
      const material = mesh.material as THREE.Material;
      expect(material.customProgramCacheKey()).toBe('freight-containers-autorack');
      for (const name of ['aSlot', 'aShade', 'aLoad']) expect(mesh.geometry.getAttribute(name), name).toBeDefined();
    }
  }
  freight.dispose();
});

it.each(['downtown', 'brookwood'])('keeps a moving autorack’s paint as the preceding car leaves %s', line => {
  // Both seeded passages have two consecutive racks: the first is brown (0), the second grey (1).
  const downtown = line === 'downtown';
  const train = downtown ? new CityFreight([[point(0, 0), point(220, 0)]], [])
    : createNorcrossFreight([[0, 0], [220, 0]], () => 0, []);
  const slot = downtown ? 14 : 6, index = downtown ? 7 : 4;
  const passage = train instanceof CityFreight ? train.passage(slot) : norcrossPassage(slot);
  expect(passage.units.slice(index-1, index+1).map(unit => unit.kind)).toEqual(['autorack', 'autorack']);
  const offset = passage.units.slice(0, index).reduce((s, unit) => s + FREIGHT_LENGTH[unit.kind] + COUPLER_GAP, FREIGHT_LENGTH.autorack / 2);
  try {
    for (const center of [130, 225]) {
      if (train instanceof CityFreight) train.update(slot * DOWNTOWN_SLOT_MS + at(center + offset));
      else train.update(slot * FREIGHT_SLOT_MS + (center + offset) / FREIGHT_SPEED_MPS * 1000, false);
      expect(train.poses.children[index-1].visible).toBe(center === 130);
      const car = train.poses.children[index];
      expect(car.visible).toBe(true);
      const paint: number[] = [];
      const matrix = new THREE.Matrix4();
      for (const batch of train.group.children) {
        if (!(batch instanceof THREE.InstancedMesh) || !batch.visible) continue;
        for (let i = 0; i < batch.count; i++) {
          batch.getMatrixAt(i, matrix);
          if (Math.abs(matrix.elements[12] - car.position.x) < .001)
            paint.push(batch.geometry.getAttribute('aLoad').getY(i));
        }
      }
      expect(paint).toEqual([1]);
    }
  } finally {
    train.dispose();
  }
});

it('writes each well\'s containers into its instance: colour + 1, 0 for none, 40 ft as a length factor', () => {
  const batches = new FreightBatches(false);
  const material = freightMaterial([]);
  const pose = batches.createPose(material);
  batches.begin();
  batches.append('wellA', pose, { bottom: { color: 0, long: true }, top: { color: 6, long: false } });
  batches.append('wellA', pose, { bottom: { color: 3, long: true }, top: null });
  batches.append('wellA', pose);
  batches.finish();
  const mesh = batches.group.children.find((m): m is THREE.InstancedMesh => m instanceof THREE.InstancedMesh && m.count === 3)!;
  const load = mesh.geometry.getAttribute('aLoad') as THREE.InstancedBufferAttribute;
  const row = (i: number) => [load.getX(i), load.getY(i), load.getZ(i), load.getW(i)];
  expect(row(0)).toEqual([1, 7, 1, Math.fround(BOX_40_SCALE)]);
  expect(row(1)).toEqual([4, 0, 1, 1]);
  expect(row(2)).toEqual([0, 0, 1, 1]);
  // The well shape tags both container slots; the car body is slot 0.
  const slots = new Set(mesh.geometry.getAttribute('aSlot').array);
  expect([...slots].sort()).toEqual([0, 1, 2]);
  batches.dispose();
  material.dispose();
});

it('puts the leading locomotive first for follow, whichever way the train runs', () => {
  const freight = new CityFreight([[point(0, 0), point(900, 0)], [point(910, 0), point(2000, 0)]], []);
  for (const [slot, dir] of [[0, 1], [1, -1]]) {
    // Far enough in that the train is astride the 10 m cover between the two sections.
    for (let travelled = 60; travelled < 1500; travelled += 7) {
      freight.update(DOWNTOWN_ENTRY_MS + slot * DOWNTOWN_SLOT_MS + travelled / 4.5 * 1000);
      const cars = leadFirst(freight.poses.children);
      if (!cars.length) continue;
      const front = Math.max(...cars.map(c => dir * c.x));
      expect(dir * cars[0].x, `slot ${slot} at ${travelled} m`).toBeCloseTo(front);
    }
    const first = [...freight.poses.children].filter(c => c.visible)
      .sort((a, b) => a.userData.consistIndex - b.userData.consistIndex)[0];
    expect(freight.passage(slot).units[Math.round(first.userData.consistIndex)].power).toBe(true);
  }
  freight.dispose();
});

it('lights the drawn track ahead of the lead at night, never across a cover gap, and lights the lamps with no new program', () => {
  const freight = new CityFreight([[point(0), point(150)], [point(180), point(350)]], []);
  const pools: { near: THREE.Vector3; far: THREE.Vector3 }[] = [];
  let active = true;
  freight.lights = { get active() { return active; }, inRange: () => true,
    add: (nx, ny, nz, fx, fy, fz) => { pools.push({ near: new THREE.Vector3(nx, ny, nz), far: new THREE.Vector3(fx, fy, fz) }); return true; } };
  try {
    freight.update(at(50));
    expect(pools).toHaveLength(1);
    expect(pools[0].near.x).toBeCloseTo(50); // the lead's front coupler
    expect(pools[0].far.x).toBeGreaterThan(50);
    expect(pools[0].near.y).toBeCloseTo(50 * .02 + .1);
    // Approaching the cover at 150 m: the pool would light covered track, so none.
    pools.length = 0;
    freight.update(at(140));
    expect(freight.visibleCars).toBeGreaterThan(0);
    expect(pools).toHaveLength(0);
    active = false;
    freight.update(at(50));
    expect(pools).toHaveLength(0);
    // Locomotive lamps glow through the shared freight patch; its program key is unchanged.
    const material = freightMaterial([]);
    expect(material.customProgramCacheKey()).toBe('freight-containers-autorack');
    const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <emissivemap_fragment>' } as unknown as THREE.WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.fragmentShader).toContain('freightNight');
    expect(shader.vertexShader).toContain('vStockLight = stockLight');
    material.dispose();
  } finally {
    freight.dispose();
  }
});

it('builds locomotives with their lamps and lights only the lead’s at night', () => {
  const freight = new CityFreight([[point(0, 0), point(2000, 0)]], []);
  try {
    freight.update(at(300));
    const batches = freight.group.children.filter((m): m is THREE.InstancedMesh => m instanceof THREE.InstancedMesh && m.visible);
    // The lead's shape carries headlamps and ditch lights (stockLight 2), as the night shader expects.
    const lead = freight.passage(0).units[0].kind;
    const leadMesh = batches.find(m => Array.from({ length: m.count }, (_, i) => (m.geometry.getAttribute('aLoad') as THREE.InstancedBufferAttribute).getX(i)).includes(1))!;
    expect(leadMesh).toBeDefined();
    expect(Array.from(leadMesh.geometry.getAttribute('stockLight').array).includes(2), lead).toBe(true);
    // Exactly one instance in the whole train is lit: the lead.
    let lit = 0;
    for (const m of batches) {
      const loads = m.geometry.getAttribute('aLoad') as THREE.InstancedBufferAttribute;
      for (let i = 0; i < m.count; i++) if (loads.getX(i) === 1 && m.geometry.getAttribute('stockLight').array.includes(2)) lit++;
    }
    expect(lit).toBe(1);
  } finally {
    freight.dispose();
  }
});

it('ghosts the units under a cover in rust, on a line meeting both drawn ends, clipped where astride a mouth', () => {
  const edges: THREE.Plane[] = [];
  const freight = new CityFreight([[point(0), point(100)], [point(350), point(400)]], edges);
  const ghosts = new CityGhosts();
  freight.ghosts = ghosts;
  // The covered run's bed is 0; the drawn tread rises 0.02 per metre: the end blend carries it across.
  freight.setCovered([{ pts: [[100, 0], [350, 0]], freightS: [100, 350], bedAt: () => 0 }]);
  ghosts.begin(); freight.update(at(250)); ghosts.end();
  expect(freight.ghostCars).toBeGreaterThan(3);
  const b = ghosts.batch('freight proxy', () => new THREE.BufferGeometry(), edges, 64);
  expect(b.n).toBe(freight.ghostCars);
  // Alternate cars alternate codes (24, 25): the ink outlines each break between cars.
  const codes = Array.from({ length: b.n }, (_, i) => Math.round((b.mesh.geometry.getAttribute('aGhost').array[i] as number) * GHOST_SCALE));
  expect(new Set(codes)).toEqual(new Set([GHOST.freight, GHOST.freightAlt]));
  const clips = b.mesh.geometry.getAttribute('aGhostClip').array as Float32Array;
  let clipped = 0;
  for (let i = 0; i < b.n; i++) {
    const m = new THREE.Matrix4(); b.mesh.getMatrixAt(i, m);
    const p = new THREE.Vector3().setFromMatrixPosition(m);
    expect(p.y).toBeCloseTo(p.x * 0.02, 2);
    expect(Math.abs(p.z)).toBeLessThan(0.01);
    if (clips[4 * i + 3] !== 1 || clips[4 * i] !== 0) {
      clipped++;
      // It keeps the covered side of the 100 m mouth, not the drawn side.
      const keep = (x: number) => clips[4 * i] * x + clips[4 * i + 1] * x * 0.02 + clips[4 * i + 3];
      expect(keep(105)).toBeGreaterThan(0);
      expect(keep(95)).toBeLessThan(0);
    }
  }
  // Only the car astride the 100 m mouth is clipped (the head at 250 m hasn't reached 350 m).
  expect(clipped).toBe(1);
  // The cover's whole track, portal to portal, as dashes in the route track batch (code 28, above the
  // cars' so a car wins over the track beneath it), every 10 m along the gap on the tread.
  const t = ghosts.track(edges);
  expect(t.n).toBe(25);
  expect(GHOST.freightTrack).toBeGreaterThan(Math.max(GHOST.freight, GHOST.freightAlt));
  for (let i = 0; i < t.n; i++) {
    expect(Math.round((t.mesh.geometry.getAttribute('aGhost').array[i] as number) * GHOST_SCALE)).toBe(GHOST.freightTrack);
    const m = new THREE.Matrix4(); t.mesh.getMatrixAt(i, m);
    const p = new THREE.Vector3().setFromMatrixPosition(m);
    expect(p.x).toBeGreaterThan(100); expect(p.x).toBeLessThan(350);
    expect(p.y).toBeCloseTo(p.x * 0.02, 2);
  }
  // No ghosts without a CityGhosts.
  freight.ghosts = null;
  ghosts.begin(); freight.update(at(250)); ghosts.end();
  expect(freight.ghostCars).toBe(0);
  freight.dispose();
});

it('ghosts follow the covered track where it bows, not the chord between its mouths; dashes stay inside', () => {
  const edges: THREE.Plane[] = [];
  const freight = new CityFreight([[point(0, 0), point(100, 0)], [point(350, 0), point(400, 0)]], edges);
  const ghosts = new CityGhosts();
  freight.ghosts = ghosts;
  // The covered run bows 30 m to the side between the mouths (chainage 100 to 350 along it).
  const bow: [number, number][] = Array.from({ length: 26 }, (_, i) => [100 + 10 * i, 30 * Math.sin(Math.PI * i / 25)]);
  freight.setCovered([{ pts: bow, freightS: [100, 350], bedAt: () => 0 }]);
  ghosts.begin(); freight.update(at(250)); ghosts.end();
  const b = ghosts.batch('freight proxy', () => new THREE.BufferGeometry(), edges, 64);
  const zs = Array.from({ length: b.n }, (_, i) => { const m = new THREE.Matrix4(); b.mesh.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m).z; });
  expect(Math.max(...zs)).toBeGreaterThan(15);
  // A gap 100-136 m with the head at 110 m: the last whole dash ends by 136 m.
  const short = new CityFreight([[point(0, 0), point(100, 0)], [point(136, 0), point(400, 0)]], edges);
  short.ghosts = ghosts;
  ghosts.begin(); short.update(at(110)); ghosts.end();
  const t = ghosts.track(edges);
  expect(t.n).toBeGreaterThan(0);
  for (let i = 0; i < t.n; i++) {
    const m = new THREE.Matrix4(); t.mesh.getMatrixAt(i, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).x + 5.5 / 2).toBeLessThanOrEqual(136.01);
  }
  freight.dispose(); short.dispose();
});

it('carries the covered path through a gap that reaches past its run’s mouths, with no jump', () => {
  const freight = new CityFreight([[point(0, 0), point(100, 0)], [point(354, 0), point(400, 0)]], []);
  // The drawn track stops 2 m short of each mouth, as City's does at some portals. The covered run bows
  // 30 m to the side, so a straight chord across the gap would show.
  const bow: [number, number][] = Array.from({ length: 26 }, (_, i) => [102 + 10 * i, 30 * Math.sin(Math.PI * i / 25)]);
  freight.setCovered([{ pts: bow, freightS: [102, 352], bedAt: () => 0 }]);
  const treadAt = (freight as unknown as { treadAt(s: number, t: THREE.Vector3): boolean }).treadAt.bind(freight);
  const p = new THREE.Vector3(), path: THREE.Vector3[] = [];
  for (let s = 99; s <= 355; s += 0.5) { expect(treadAt(s, p)).toBe(true); path.push(p.clone()); }
  const steps = path.slice(1).map((q, i) => q.distanceTo(path[i]));
  expect(Math.min(...steps)).toBeGreaterThan(0.4);
  expect(Math.max(...steps)).toBeLessThan(0.7);
  expect(Math.max(...path.map(q => q.z))).toBeGreaterThan(25);
  freight.dispose();
});

it('shows no ghost at all where City has no covered span, however the drawn track breaks', () => {
  const edges: THREE.Plane[] = [];
  const freight = new CityFreight([[point(0, 0), point(100, 0)], [point(350, 0), point(400, 0)]], edges);
  const ghosts = new CityGhosts();
  freight.ghosts = ghosts;
  freight.setCovered([]);
  ghosts.begin(); freight.update(at(250)); ghosts.end();
  expect(freight.ghostCars).toBe(0);
  expect(ghosts.track(edges).n).toBe(0);
  freight.dispose();
});

it('shows every cover’s track while selected, wherever the train is, and none when unselected', () => {
  const edges: THREE.Plane[] = [];
  // Two covers, 100-350 m and 1000-1100 m: 25 and 10 dashes.
  const freight = new CityFreight([[point(0, 0), point(100, 0)], [point(350, 0), point(1000, 0)], [point(1100, 0), point(1200, 0)]], edges);
  const ghosts = new CityGhosts();
  freight.ghosts = ghosts;
  // The lead at 20 m: no car is under either cover yet.
  ghosts.begin(); freight.update(at(20)); ghosts.end();
  expect(freight.ghostCars).toBe(0);
  expect(ghosts.track(edges).n).toBe(35);
  // The next frame holds the same dashes (cached), not a second copy.
  ghosts.begin(); freight.update(at(21)); ghosts.end();
  expect(ghosts.track(edges).n).toBe(35);
  freight.ghosts = null;
  ghosts.begin(); freight.update(at(250)); ghosts.end();
  expect(ghosts.track(edges).n).toBe(0);
  expect(ghosts.count).toBe(0);
  freight.dispose();
});

it('describes the passage and finds its lead under a cover, from its own clock', () => {
  const freight = new CityFreight([[point(0, 0), point(100, 0)], [point(350, 0), point(400, 0)]], []);
  const d = freight.describe(at(200))!;
  expect(d.consist).toBe(passageSummary(freight.passage(0)));
  expect(d.lead).toBe(freight.passage(0).units[0].kind);
  // Every unit past the end of the mapped track (400 m): there is no passage to describe.
  const trainM = freight.passage(0).units.reduce((a, u) => a + FREIGHT_LENGTH[u.kind] + 1, 0);
  expect(freight.describe(at(400 + trainM - 20))).not.toBeNull();
  expect(freight.describe(at(400 + trainM + 5))).toBeNull();
  // A cover longer than any passage (100-2000 m): follow's aim stays on the lead, going in, wholly
  // inside and coming out, a metre for each metre the train moves.
  const long = new CityFreight([[point(0, 0), point(100, 0)], [point(2000, 0), point(2100, 0)]], []);
  const len = long.passage(0).units.reduce((a, u) => a + FREIGHT_LENGTH[u.kind] + 1, 0);
  expect(len).toBeLessThan(1800);
  for (let head = 60; head <= 2060; head += 1) {
    const [lead] = long.followCars(at(head));
    expect(lead.x, `head at ${head}`).toBeCloseTo(long.at(at(head)).units[0].center, 3);
    expect(lead.shown).toBeUndefined();
  }
  // Off the mapped track there is nothing to aim at.
  expect(long.followCars(at(2100 + len + 5))).toEqual([]);
  long.dispose();
  freight.dispose();
});

it('gives no ghost to a car longer than its cover (it spans both portals)', () => {
  const edges: THREE.Plane[] = [];
  const freight = new CityFreight([[point(0, 0), point(100, 0)], [point(110, 0), point(400, 0)]], edges);
  const ghosts = new CityGhosts();
  freight.ghosts = ghosts;
  const lead = freight.passage(0).units[0], length = FREIGHT_LENGTH[lead.kind];
  // The lead centred on the 10 m cover: both its ends are out on drawn track.
  ghosts.begin(); freight.update(at(105 + length / 2)); ghosts.end();
  const b = ghosts.batch('freight proxy', () => new THREE.BufferGeometry(), edges, 64);
  for (let i = 0; i < b.n; i++) { const m = new THREE.Matrix4(); b.mesh.getMatrixAt(i, m); expect(Math.abs(new THREE.Vector3().setFromMatrixPosition(m).x - 105)).toBeGreaterThan(1); }
  freight.dispose();
});
