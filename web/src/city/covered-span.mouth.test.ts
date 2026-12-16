import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { cutGround, deckCutWalls, lostDeckGround, lostDeckNodeSet, lostDeckWalls, nearDecks } from '../terrain/lost-deck';
import { createDowntownTerrain } from '../terrain/model';
import { createSurfaceTransport } from '../terrain/transport';
import { coveredPlans, fitRecesses, mouthHeight, nearNsMouth, portalApronYields, withCoveredRail } from './covered-span';
import { withoutTram } from './streetcar';
import { lostDeck } from '../terrain/lost-deck';
import { slab } from '../terrain/slab';

// Match the historical comparison in City (?slab=off&deck=on).
slab.on = false;
lostDeck.on = true;

const dir = resolve(__dirname, '../../public/data/scene/downtown');
const staged = ['vignette.json', 'ground.json', 'ground.i16'].every(f => existsSync(resolve(dir, f)));
afterEach(() => vi.unstubAllGlobals());

// Sam (2026-11-30): "a bump, and the rail is disconnected between the outside track and the track in
// the portal". The open track draped on ground still ramping up to the deck behind the mouth: from the
// bed 3 m out to 3.8 m above it at the headwall.
it.skipIf(!staged)('runs each NS track into its portal on one level: no bump or step at the mouth', () => {
  const ctx: object = new Proxy({}, { get: () => () => ctx });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const json = (f: string) => JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
  const city = json('vignette.json'), m = json('ground.json');
  const grid = new GroundGrid(m, lostDeckGround(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer));
  const zero = m.vertical.sceneZeroNavd88M, b = m.bounds;
  const ground = (x: number, z: number) => { const y = grid.sample(x, z); return y === null ? null : y - zero; };
  const raised = lostDeckNodeSet(m);
  const decks = nearDecks([...city.terrainTransport.roads, ...city.terrainTransport.rail]);
  const edge = lostDeckWalls(m, undefined, decks);
  const spanPlans = coveredPlans(mouthHeight(grid), city.terrainTransport.rail);
  fitRecesses(spanPlans, city.buildings);
  const mouth = nearNsMouth(spanPlans);
  const cut = deckCutWalls(city.terrainTransport.rail, ground, (x, z) => raised.has(Math.round((z - b.minZ) / 5) * m.cols + Math.round((x - b.minX) / 5)), 6.5, 4, nearDecks([...city.terrainTransport.roads, ...city.terrainTransport.rail], 9, (x, z) => !mouth(x, z)));
  const area = createDowntownTerrain(grid, { ...city, buildings: [], roads: [], rail: [] }, [], { quality: 'high', bottomY: -48, yields: [...cut.yields, ...edge.yields, ...portalApronYields(spanPlans, cutGround(ground, cut.yields))] });
  const surface = withoutTram({ ...city, buildings: [], roads: [] });
  const plans = coveredPlans(mouthHeight(grid, area.groundAt), surface.terrainTransport!.rail);
  fitRecesses(plans, city.buildings);
  const t = createSurfaceTransport(withCoveredRail(surface, plans), grid, area.groundAt);
  const meshes: THREE.Mesh[] = [];
  t.group.updateMatrixWorld(true);
  t.group.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  for (const mm of meshes) for (const mat of [mm.material].flat()) mat.side = THREE.DoubleSide;
  const ns = plans.find(p => p.spec.id === 'ns-gwcc-plaza')!;
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  const bad: string[] = [];
  let samples = 0;
  // The middle and east tracks. The west track's last metres read the deck-side ground in this
  // harness, which has no recess slots and no ballast carve; City renders it flat into the mouth
  // (stills 2026-11-30, mouth-south-low).
  for (const p of ns.portals) for (const c of [0, 4.2]) {
    let last: number | null = null;
    for (let d = -6; d <= 2; d += 1) {
      const x = p.x + p.dx * d - p.dz * c, z = p.z + p.dz * d + p.dx * c;
      ray.set(new THREE.Vector3(x, 40, z), down);
      const h = ray.intersectObjects(meshes, false).find(h => h.object.name === 'Freight track');
      if (!h) { last = null; continue; }
      samples++;
      // Flat at the bed by the mouth (the track rides 0.13 m over it, the bed reads within ~0.15 m); beyond the apron's 3 m flat it may follow the approach's own grade.
      if (Math.abs(h.point.y - p.bed) > 0.35 + Math.max(0, -d - 3) * 0.2) bad.push(`(${x.toFixed(1)},${z.toFixed(1)}) ${(h.point.y - p.bed).toFixed(2)} off the bed`);
      if (last !== null && Math.abs(h.point.y - last) > 0.25) bad.push(`(${x.toFixed(1)},${z.toFixed(1)}) step ${(h.point.y - last).toFixed(2)}`);
      last = h.point.y;
    }
  }
  // No gap on any of the three tracks, the west one included: its stations sat on the corridor rings'
  // shared vertices, in a float32 crack between two clipped pieces, and 6 m of it went undrawn.
  const gaps: string[] = [];
  for (const p of ns.portals) for (const c of [-4.2, 0, 4.2]) for (let d = -12; d <= 0; d += 0.5) {
    const x = p.x + p.dx * d - p.dz * c, z = p.z + p.dz * d + p.dx * c;
    ray.set(new THREE.Vector3(x, 40, z), down);
    if (!ray.intersectObjects(meshes, false).some(h => h.object.name === 'Freight track')) gaps.push(`(${x.toFixed(1)},${z.toFixed(1)})`);
  }
  expect(gaps).toEqual([]);
  // One track, drawn once, over the 3 m in front of each mouth: the recess track and the open one
  // overlapped there, out of phase, and the rails jogged (south portal, 2026-11-30: 2-3 layers).
  const doubled: string[] = [];
  for (const p of ns.portals) for (const c of [-4.4, 0, 4.4]) for (let d = -2.75; d <= -0.25; d += 0.5) {
    const x = p.x + p.dx * d - p.dz * c, z = p.z + p.dz * d + p.dx * c;
    ray.set(new THREE.Vector3(x, 40, z), down);
    const n = ray.intersectObjects(meshes, false).filter(h => h.object.name === 'Freight track').length;
    if (n !== 1) doubled.push(`(${x.toFixed(1)},${z.toFixed(1)}) ${n}`);
  }
  expect(doubled).toEqual([]);
  // Ballast wall to wall across the approach near each mouth: tracks leaving a portal 4.9 m apart
  // and converging left a green wedge between their 4.2 m strips (coordinator, 2026-11-30).
  const wedge: string[] = [];
  for (const p of ns.portals) {
    const cs = [-4.4, 0, 4.4].map(c => c), lo = Math.min(...cs), hi = Math.max(...cs);
    for (const d of [-1.5, -4, -8, -12, -16]) for (let c = lo; c <= hi; c += 0.25) {
      const x = p.x + p.dx * d - p.dz * c, z = p.z + p.dz * d + p.dx * c;
      ray.set(new THREE.Vector3(x, 40, z), down);
      if (!ray.intersectObjects(meshes, false).some(h => h.object.name === 'Freight track')) wedge.push(`(${x.toFixed(1)},${z.toFixed(1)})`);
    }
  }
  expect(wedge).toEqual([]);
  // The widening is ballast only: across every freight triangle by the mouths the texture still runs
  // 4.2 m to its width, so the rails keep their gauge (stretched to 5.1 m, 1.44 m rails drew 1.74 m).
  const stretched: string[] = [];
  let faces = 0;
  for (const mm of meshes.filter(o => o.name === 'Freight track')) {
    const at = mm.geometry.attributes.position, uvs = mm.geometry.attributes.uv, index = mm.geometry.index;
    const corner = (k: number) => { const i = index ? index.getX(k) : k; const v = new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(mm.matrixWorld); return [v.x, v.z, uvs.getX(i)]; };
    for (let k = 0; k + 2 < (index ? index.count : at.count); k += 3) {
      const [a, b, c] = [corner(k), corner(k + 1), corner(k + 2)];
      if (!ns.portals.some(p => Math.hypot(a[0] - p.x, a[1] - p.z) < 14)) continue;
      const det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (Math.abs(det) < 0.5) continue; // slivers: their gradient is all rounding
      const gx = ((b[2] - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (b[1] - a[1])) / det, gz = ((c[2] - a[2]) * (b[0] - a[0]) - (b[2] - a[2]) * (c[0] - a[0])) / det;
      const across = Math.hypot(gx, gz) * 4.2;
      faces++;
      if (across < 0.9 || across > 1.15) stretched.push(`(${a[0].toFixed(1)},${a[1].toFixed(1)}) ${across.toFixed(2)}`);
    }
  }
  expect(faces).toBeGreaterThan(40);
  expect(stretched).toEqual([]);
  // Where two open tracks overlap at a switch outside a mouth, both lie at one height. Only the outer
  // track's corridor was cut, ending 1.6 m beside the middle track on a 0.4 m step; the diverging
  // track's ballast draped up over it and its rails ran 0.16 m over the other's: jogged rails.
  const apart: string[] = [];
  for (const p of ns.portals) for (const c of [0, 4.4]) for (let d = -4; d >= -30; d -= 2) {
    const x = p.x + p.dx * d - p.dz * c, z = p.z + p.dz * d + p.dx * c;
    ray.set(new THREE.Vector3(x, 40, z), down);
    const ys = ray.intersectObjects(meshes, false).filter(h => h.object.name === 'Freight track').map(h => h.point.y);
    // ...but not exactly one: each stands 15 mm over the last, or the sleepers flicker.
    const gap = Math.max(...ys) - Math.min(...ys);
    if (ys.length > 1 && (gap > 0.05 || gap < 0.008)) apart.push(`(${x.toFixed(1)},${z.toFixed(1)}) ${gap.toFixed(3)}`);
  }
  expect(apart).toEqual([]);
  // In the throat the ground lies at the tracks' bed, under their ballast. The apron
  // read the uncut ground, 0.29 m over the cut floor the tracks' bed is read from, and showed green
  // between the recess tracks (south portal, 2026-11-30).
  const proud: string[] = [];
  for (const p of ns.portals) for (let c = -p.half + 0.5; c <= p.half - 0.5; c += 0.5) for (const d of [-2.75, -2, -1.25]) {
    const x = p.x + p.dx * d - p.dz * c, z = p.z + p.dz * d + p.dx * c, g = area.groundAt(x, z);
    if (g !== null && g > p.bed + 0.05) proud.push(`(${x.toFixed(1)},${z.toFixed(1)}) +${(g - p.bed).toFixed(2)}`);
  }
  expect(proud).toEqual([]);
  // The deck beside and behind each NS headwall is flat: the west cut wall stopped 3.4 m short of the
  // south headwall (a footbridge's reach) over a pit to -13.2, and the ground behind the headwall
  // sloped down into the cut beside it (coordinator, 2026-11-30: 'one flat deck').
  const south = ns.portals.reduce((a, q) => (q.z > a.z ? q : a));
  const pit: string[] = [];
  for (let z = south.z + 1; z <= south.z + 4; z += 0.5) for (let x = -583; x <= -579; x += 0.5) {
    const g = area.groundAt(x, z);
    if (g !== null && g < -4.5) pit.push(`(${x},${z.toFixed(1)}) ${g.toFixed(1)}`);
  }
  expect(pit).toEqual([]);
  const notch: string[] = [];
  for (const p of ns.portals) for (let c = -(p.half + 4); c <= p.half + 4; c += 1) for (const d of [1.5, 3]) {
    if (Math.abs(c) < p.half + 0.5) continue;
    const x = p.x + p.dx * d - p.dz * c, z = p.z + p.dz * d + p.dx * c, g = area.groundAt(x, z), deck = area.groundAt(x + p.dx * 4, z + p.dz * 4);
    if (g !== null && deck !== null && Math.abs(g - deck) > 0.5) notch.push(`(${x.toFixed(1)},${z.toFixed(1)}) ${(g - deck).toFixed(1)}`);
  }
  expect(notch).toEqual([]);
  // A recess too shallow for a slot keeps its floor at the bed to its back face: the ground ramping up
  // to the filled deck behind stood in the north opening (2026-11-30).
  const ramp: string[] = [];
  for (const p of ns.portals) if (p.depth < 2) for (let c = -p.half + 0.5; c <= p.half - 0.5; c += 1) for (let d = 0.25; d <= p.depth; d += 0.25) {
    const x = p.x + p.dx * d - p.dz * c, z = p.z + p.dz * d + p.dx * c, g = area.groundAt(x, z);
    const out = area.groundAt(p.x - p.dx - p.dz * c, p.z - p.dz + p.dx * c);
    if (g !== null && out !== null && g > out + 0.3) ramp.push(`(${x.toFixed(1)},${z.toFixed(1)}) +${(g - out).toFixed(1)}`);
  }
  expect(ramp).toEqual([]);
  expect(ns.portals.some(p => p.depth < 2)).toBe(true);
  expect(samples).toBeGreaterThan(20);
  expect(bad).toEqual([]);
}, 180_000);
