import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import tunnelRuns from './fixtures/midtown-tunnel.json';
import { CityGhosts } from './ghosts';
import { NORTH_MOUTH_DEPTH, NORTH_TUNNEL_DEPTH, northGhostAlignment, placeholderGround } from './north-ghost';
import { CityTrains } from './trains';

// A Red Line path along the mapped tunnel ways (scene metres for lon/lat: the projector is identity).
const way = (tunnelRuns as { pts: number[][] }[]).flatMap(r => r.pts).sort((a, b) => b[1] - a[1]);
const coords = [400, -900, ...way.flatMap(p => p), way[way.length - 1][0], -5600];
const cum = coords.reduce<number[]>((c, _, i) => (i % 2 || i === 0 ? c : [...c, c[c.length - 1] + Math.hypot(coords[i] - coords[i - 2], coords[i + 1] - coords[i - 1])]), [0]);
const rf = { paths: [{ id: 'red', routeId: 'marta:route:RED', coords, cum }] } as never;
const project = (lon: number, lat: number): [number, number] => [lon, lat];
const flat = () => 300;

describe('North Line ghost tunnel', () => {
  it('runs ghost-only from downtown’s edge through the mapped tunnel, deep in the middle and shallower at its ends', () => {
    const al = northGhostAlignment(rf, project, flat, -1300)!;
    expect(al).not.toBeNull();
    expect((al as { ghostOnly?: boolean }).ghostOnly).toBe(true);
    expect(al.line.at(0).z).toBeLessThan(-1299);
    expect(al.openToSky!(al.line.length / 2)).toBe(false);
    expect(300 - al.elev(al.line.length / 2)).toBeCloseTo(NORTH_TUNNEL_DEPTH);
    expect(300 - al.elev(0)).toBeCloseTo(NORTH_MOUTH_DEPTH);
    // It runs on past the portal, open there (cars clearing the mouth keep locating).
    expect(al.openToSky!(al.line.length - 1)).toBe(true);
    expect(al.line.at(al.line.length).z).toBeLessThan(-5200);
    expect(al.referenceY!(100)).toBeCloseTo(300);
  });

  it('ends on the drawn North Line’s mouth: its centreline and car height, without a step (Brookwood)', () => {
    // A straight shape down the mapped tunnel (the fixture's interleaves its two ways, zigzagging).
    const straight = { paths: [{ id: 'red', routeId: 'marta:route:RED', coords: Array.from({ length: 471 }, (_, i) => [345, -900 - 10 * i]).flat(), cum: Array.from({ length: 471 }, (_, i) => 10 * i) }] } as never;
    const plain = northGhostAlignment(straight, project, flat, -1300)!;
    let portal = 0;
    while (portal < plain.line.length && !plain.openToSky!(portal)) portal += 1;
    const P = plain.line.at(portal);
    // The drawer's two tracks start 3 m east of the shape's portal, 5.2 m apart, rising north out of the cut.
    const Line = plain.line.constructor as typeof import('../vignette/geom').Line;
    const lines = [-2.6, 2.6].map(o => new Line([[P.x + 3 + o, P.z], [P.x + 3 + o, P.z - 300]]));
    const y = (_l: unknown, s: number) => 290 + 0.05 * s;
    const al = northGhostAlignment(straight, project, flat, -1300, { lines, y })!;
    let mouth = 0;
    while (mouth < al.line.length && !al.openToSky!(mouth)) mouth += 0.5;
    const m = al.line.at(mouth);
    expect(m.x).toBeCloseTo(P.x + 3, 1);
    expect(m.z).toBeCloseTo(P.z, 0); // the scan steps 0.5 m
    // Car height: the drawer's, less CityTrains' 0.55 m lift; continuous across the mouth.
    expect(al.elev(mouth)).toBeCloseTo(290 - 0.55, 1);
    expect(Math.abs(al.elev(mouth - 0.5) - al.elev(mouth + 0.5))).toBeLessThan(0.1);
    expect(al.elev(mouth + 100)).toBeCloseTo(295 - 0.55, 1);
    // On the drawn centreline past the mouth; eased sideways before it, unchanged far back.
    expect(al.line.at(mouth + 50).x).toBeCloseTo(P.x + 3, 1);
    expect(Math.abs(al.line.at(mouth - 5).x - (P.x + 3))).toBeLessThan(0.5);
    expect(al.line.at(mouth - 400).x).toBeCloseTo(plain.line.at(portal - 400).x, 0);
    expect(al.elev(mouth - 400)).toBeCloseTo(plain.elev(portal - 400), 1);
    // No fold: the line only runs north near the mouth.
    for (let d = -60; d < 60; d += 2) expect(al.line.at(mouth + d + 2).z).toBeLessThan(al.line.at(mouth + d).z + 0.01);
  });

  it('holds the drawer’s level just inside the mouth, though the hill above rises toward it', () => {
    const straight = { paths: [{ id: 'red', routeId: 'marta:route:RED', coords: Array.from({ length: 471 }, (_, i) => [345, -900 - 10 * i]).flat(), cum: Array.from({ length: 471 }, (_, i) => 10 * i) }] } as never;
    const hill = (_x: number, z: number) => 300 + Math.max(0, -4900 - z) * 0.05;
    const plain = northGhostAlignment(straight, project, hill, -1300)!;
    let portal = 0;
    while (portal < plain.line.length && !plain.openToSky!(portal)) portal += 1;
    const P = plain.line.at(portal);
    const Line = plain.line.constructor as typeof import('../vignette/geom').Line;
    const lines = [-2.6, 2.6].map(o => new Line([[P.x + o, P.z], [P.x + o, P.z - 300]]));
    const al = northGhostAlignment(straight, project, hill, -1300, { lines, y: () => 290 })!;
    let mouth = 0;
    while (mouth < al.line.length && !al.openToSky!(mouth)) mouth += 0.5;
    // A car straddling the mouth: its ghost half 5-15 m inside sits on the drawer's level.
    for (const d of [5, 10, 15]) expect(Math.abs(al.elev(mouth - d) - (290 - 0.55))).toBeLessThan(0.3);
  });

  it('starts where downtown’s tunnel stops, at its height (Civic Center: no overlap, no step)', () => {
    const al = northGhostAlignment(rf, project, flat, -1533, undefined, 300 - 13)!;
    expect(al.line.at(0).z).toBeCloseTo(-1533, 1);
    expect(al.elev(0)).toBeCloseTo(287, 1);
    expect(Math.abs(al.elev(1) - al.elev(0))).toBeLessThan(0.05);
    // Past the ease, the estimated depth as before.
    expect(300 - al.elev(400)).toBeCloseTo(NORTH_TUNNEL_DEPTH, 1);
  });

  it('hands a car past downtown’s end to a ghost tunnel starting beside it, not on it', () => {
    const M = 6371000 * Math.PI / 180;
    const bounds = { minX: -600, maxX: 1000, minZ: -1600, maxZ: 600 };
    const Line = (northGhostAlignment(rf, project, flat, -1300)!.line.constructor) as typeof import('../vignette/geom').Line;
    // Downtown ends at z = -1500 on x = 400; the ghost tunnel runs on north from 12.5 m to the side.
    const downtown = { line: new Line([[400, 0], [400, -1500]]), elev: () => -12, openToSky: () => false };
    const north = Object.assign({ line: new Line([[412.5, -1500], [412.5, -3000]]), elev: () => -12, openToSky: () => false }, { ghostOnly: true });
    const trains = new CityTrains([downtown], { name: 't', origin: { lon: 0, lat: 0 }, bounds, notes: '', sources: [], profiles: { red: { s0: 0, step: 1, z: [0] } } },
      bounds, new Map([['marta:route:RED', '#cc0000']]), []);
    const ghosts = new CityGhosts();
    trains.ghosts = ghosts;
    trains.xrayId = 't'; // only the selected train ghosts
    const planes = Array.from({ length: 4 }, () => new THREE.Plane());
    trains.addGhostAlignments([north], { minX: -1000, maxX: 1800, minZ: -6500, maxZ: 1100 }, planes);
    (trains as unknown as { project: typeof project }).project = (lon, lat) => [lon * M, -lat * M];
    // A northbound three-car consist centred 12 m short of downtown’s end: its lead car is centred 11.8 m past
    // the end, still nearest downtown's track there, and must reach the ghost tunnel beside it.
    const state = { id: 't', routeId: 'marta:route:RED', pathId: 'red', heading: 0, lon: 400 / M, lat: 1488 / M,
      s: { value: 0, tier: 'scheduled' as const, source: 'test', asOf: '' }, headsign: '', vehicleType: 'rail',
      lengthM: { value: 3 * 23, tier: 'illustrative' as const, source: 'test', asOf: '' } };
    ghosts.begin(); trains.update([state], 0); ghosts.end();
    expect(trains.ghostCars).toBe(3);
    const ghostAt = () => ['cq400 cab', 'cq400 middle'].flatMap(name => {
      const bt = ghosts.batch(name, () => new THREE.BufferGeometry(), planes, 64);
      return Array.from({ length: bt.n }, (_, i) => { const m = new THREE.Matrix4(); bt.mesh.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m); });
    });
    // The lead car (past z -1500) rides the ghost tunnel beside x 412.5, not downtown's end at x 400.
    const lead = ghostAt().filter(p => p.z < -1500);
    expect(lead.length).toBe(1);
    expect(lead[0].x).toBeGreaterThan(408);
  });

  it('hands a car back from the ghost tunnel to downtown’s track beside its start', () => {
    const M = 6371000 * Math.PI / 180;
    const bounds = { minX: -600, maxX: 1000, minZ: -1600, maxZ: 600 };
    const Line = (northGhostAlignment(rf, project, flat, -1300)!.line.constructor) as typeof import('../vignette/geom').Line;
    const downtown = { line: new Line([[400, 0], [400, -1500]]), elev: () => -12, openToSky: () => false };
    const north = Object.assign({ line: new Line([[412.5, -1500], [412.5, -3000]]), elev: () => -12, openToSky: () => false }, { ghostOnly: true });
    const trains = new CityTrains([downtown], { name: 't', origin: { lon: 0, lat: 0 }, bounds, notes: '', sources: [], profiles: { red: { s0: 0, step: 1, z: [0] } } },
      bounds, new Map([['marta:route:RED', '#cc0000']]), []);
    const ghosts = new CityGhosts();
    trains.ghosts = ghosts;
    trains.xrayId = 't'; // only the selected train ghosts
    const planes = Array.from({ length: 4 }, () => new THREE.Plane());
    trains.addGhostAlignments([north], { minX: -1000, maxX: 1800, minZ: -6500, maxZ: 1100 }, planes);
    (trains as unknown as { project: typeof project }).project = (lon, lat) => [lon * M, -lat * M];
    // Centred on the ghost tunnel 12 m in: the rear car is 11.8 m short of its start, still nearest it.
    const state = { id: 't', routeId: 'marta:route:RED', pathId: 'red', heading: 0, lon: 412.5 / M, lat: 1512 / M,
      s: { value: 0, tier: 'scheduled' as const, source: 'test', asOf: '' }, headsign: '', vehicleType: 'rail',
      lengthM: { value: 3 * 23, tier: 'illustrative' as const, source: 'test', asOf: '' } };
    ghosts.begin(); trains.update([state], 0); ghosts.end();
    expect(trains.ghostCars).toBe(3);
    const ghostAt = () => ['cq400 cab', 'cq400 middle'].flatMap(name => {
      const bt = ghosts.batch(name, () => new THREE.BufferGeometry(), planes, 64);
      return Array.from({ length: bt.n }, (_, i) => { const m = new THREE.Matrix4(); bt.mesh.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m); });
    });
    // The rear car (short of z -1500) rides downtown's track beside x 400, not the tunnel's start.
    const rear = ghostAt().filter(p => p.z > -1500);
    expect(rear.length).toBe(1);
    expect(rear[0].x).toBeLessThan(404);
  });

  it('never hands a car sideways onto a ghost tunnel crossing its line', () => {
    const M = 6371000 * Math.PI / 180;
    const bounds = { minX: -600, maxX: 1000, minZ: -1600, maxZ: 600 };
    const Line = (northGhostAlignment(rf, project, flat, -1300)!.line.constructor) as typeof import('../vignette/geom').Line;
    const downtown = { line: new Line([[400, 0], [400, -1500]]), elev: () => -12, openToSky: () => false };
    // An east-west ghost tunnel crossing 3.2 m beyond the lead car's projected position.
    const across = Object.assign({ line: new Line([[200, -1515], [600, -1515]]), elev: () => -12, openToSky: () => false }, { ghostOnly: true });
    const trains = new CityTrains([downtown], { name: 't', origin: { lon: 0, lat: 0 }, bounds, notes: '', sources: [], profiles: { red: { s0: 0, step: 1, z: [0] } } },
      bounds, new Map([['marta:route:RED', '#cc0000']]), []);
    trains.ghosts = new CityGhosts();
    trains.addGhostAlignments([across], { minX: -1000, maxX: 1800, minZ: -6500, maxZ: 1100 }, Array.from({ length: 4 }, () => new THREE.Plane()));
    const cont = (trains as unknown as { continuation(al: unknown, sc: number, heading: number): { al: unknown } | undefined }).continuation(downtown, 1511.8, 0);
    expect(cont?.al).not.toBe(across);
  });

  it('samples the placeholder’s ground grids', () => {
    const g = placeholderGround([{ area: { id: 'a', ox: 0, oz: 0, bounds: { minX: 0, maxX: 20, minZ: 0, maxZ: 20 }, bottomY: 0, ground: { step: 10, cols: 3, rows: 3 }, buildings: 0, ringVerts: 0, roofTris: 0 },
      ground: new Int16Array([0, 100, 200, 0, 100, 200, 0, 100, 200]), ringN: new Uint8Array(), y: new Int16Array(), xz: new Int16Array(), roof: new Uint8Array() }]);
    expect(g(5, 5)).toBeCloseTo(5);
    expect(g(15, 0)).toBeCloseTo(15);
    expect(g(50, 50)).toBeNull();
  });

  it('places a car past its alignment’s end on the alignment that runs there (the Civic Center seam)', () => {
    // Downtown's alignment along x ends at z = −1500; the ghost tunnel runs on north from z = −1300.
    const al = northGhostAlignment(rf, project, flat, -1300)!;
    const M = 6371000 * Math.PI / 180;
    const bounds = { minX: -600, maxX: 1000, minZ: -1500, maxZ: 600 };
    const p0 = al.line.at(0);
    const downtown = { line: new (al.line.constructor as typeof import('../vignette/geom').Line)([[p0.x, 0], [p0.x, -1500]]), elev: () => -12, openToSky: () => false };
    const trains = new CityTrains([downtown], { name: 't', origin: { lon: 0, lat: 0 }, bounds, notes: '', sources: [], profiles: { red: { s0: 0, step: 1, z: [0] } } },
      bounds, new Map([['marta:route:RED', '#cc0000']]), []);
    const ghosts = new CityGhosts();
    trains.ghosts = ghosts;
    trains.xrayId = 't'; // only the selected train ghosts
    const planes = Array.from({ length: 4 }, () => new THREE.Plane());
    trains.addGhostAlignments([al], { minX: -1000, maxX: 1800, minZ: -6500, maxZ: 1100 }, planes);
    (trains as unknown as { project: typeof project }).project = (lon, lat) => [lon * M, -lat * M];
    // A northbound six-car consist centred at z = −1483: its front cars are past downtown’s end, and one
    // car (centred near z −1495) straddles the join.
    const state = { id: 't', routeId: 'marta:route:RED', pathId: 'red', heading: 0, lon: p0.x / M, lat: 1483 / M,
      s: { value: 0, tier: 'scheduled' as const, source: 'test', asOf: '' }, headsign: '', vehicleType: 'rail',
      lengthM: { value: 6 * 23, tier: 'illustrative' as const, source: 'test', asOf: '' } };
    ghosts.begin(); trains.update([state], 0); ghosts.end();
    expect(trains.ghostCars).toBe(6);
    // The car straddling the join is tunnel on both sides: nothing clips it.
    const clips = ['cq400 cab', 'cq400 middle'].flatMap(name => {
      const b = ghosts.batch(name, () => new THREE.BufferGeometry(), planes, 64);
      const a = b.mesh.geometry.getAttribute('aGhostClip').array as Float32Array;
      return Array.from({ length: b.n }, (_, i) => Array.from(a.slice(4 * i, 4 * i + 4)));
    });
    expect(clips).toHaveLength(6);
    // Unclipped is KEEP_ALL (0, 0, 0, 1): every point is on the kept side.
    for (const c of clips) expect(c).toEqual([0, 0, 0, 1]);
  });

  it('draws its trains only as ghosts, never cars, beyond the drawn board', () => {
    const al = northGhostAlignment(rf, project, flat, -1300)!;
    const bounds = { minX: -600, maxX: 600, minZ: -1300, maxZ: 600 };
    const M = 6371000 * Math.PI / 180;
    const trains = new CityTrains([], { name: 't', origin: { lon: 0, lat: 0 }, bounds, notes: '', sources: [], profiles: { red: { s0: 0, step: 1, z: [0] } } },
      bounds, new Map([['marta:route:RED', '#cc0000']]), []);
    const ghosts = new CityGhosts();
    trains.ghosts = ghosts;
    trains.xrayId = 't'; // only the selected train ghosts
    // A downtown ghost batch already exists (made at boot with downtown's edges) when the tunnel joins.
    const downtownClip = (trains as unknown as { clip: THREE.Plane[] }).clip;
    const downtownBatch = ghosts.batch('cq400 cab', () => new THREE.BufferGeometry(), downtownClip, 64);
    const reach = { minX: -1000, maxX: 1800, minZ: -6500, maxZ: 1100 };
    const board = Array.from({ length: 4 }, () => new THREE.Plane());
    trains.addGhostAlignments([al], reach, board);
    const p = al.line.at(al.line.length / 2);
    const state = { id: 't', routeId: 'marta:route:RED', pathId: 'red', heading: 0, lon: p.x / M, lat: -p.z / M,
      s: { value: 0, tier: 'scheduled' as const, source: 'test', asOf: '' }, headsign: '', vehicleType: 'rail',
      lengthM: { value: 6 * 23, tier: 'illustrative' as const, source: 'test', asOf: '' } };
    (trains as unknown as { project: typeof project }).project = (lon, lat) => [lon * M, -lat * M];
    ghosts.begin(); trains.update([state], 0); ghosts.end();
    expect(trains.ghostCars).toBe(6);
    // Drawn by a batch with the board-wide planes, not the downtown one.
    expect(downtownBatch.n).toBe(0);
    // The cars' own batch carries the board-wide planes.
    const cars = (ghosts as unknown as { batches: Map<unknown, { n: number; mesh: THREE.Mesh }> }).batches.get('cq400 cab@1');
    expect(cars?.n).toBe(2);
    expect((cars!.mesh.material as THREE.Material).clippingPlanes).toBe(board);
    expect(trains.surfaceCars).toBe(0);
    expect(trains.group.children.filter(c => c.visible && c.userData.trainId === 't')).toHaveLength(0);
  });
});
