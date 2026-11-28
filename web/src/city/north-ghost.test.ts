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

  it('samples the placeholder’s ground grids', () => {
    const g = placeholderGround([{ area: { id: 'a', ox: 0, oz: 0, bounds: { minX: 0, maxX: 20, minZ: 0, maxZ: 20 }, bottomY: 0, ground: { step: 10, cols: 3, rows: 3 }, buildings: 0, ringVerts: 0, roofTris: 0 },
      ground: new Int16Array([0, 100, 200, 0, 100, 200, 0, 100, 200]), ringN: new Uint8Array(), y: new Int16Array(), xz: new Int16Array(), roof: new Uint8Array() }]);
    expect(g(5, 5)).toBeCloseTo(5);
    expect(g(15, 0)).toBeCloseTo(15);
    expect(g(50, 50)).toBeNull();
  });

  it('draws its trains only as ghosts, never cars, beyond the drawn board', () => {
    const al = northGhostAlignment(rf, project, flat, -1300)!;
    const bounds = { minX: -600, maxX: 600, minZ: -1300, maxZ: 600 };
    const M = 6371000 * Math.PI / 180;
    const trains = new CityTrains([], { name: 't', origin: { lon: 0, lat: 0 }, bounds, notes: '', sources: [], profiles: { red: { s0: 0, step: 1, z: [0] } } },
      bounds, new Map([['marta:route:RED', '#cc0000']]), []);
    const ghosts = new CityGhosts();
    trains.ghosts = ghosts;
    // A downtown ghost batch already exists (made at boot with downtown's edges) when the tunnel joins.
    const downtownBatch = ghosts.batch('cq400 cab', () => new THREE.BufferGeometry(), [], 64);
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
    const used = [...ghosts.group.children].find(m => (m as THREE.InstancedMesh).count === 0 && ((m as THREE.Mesh).material as THREE.Material).clippingPlanes === board);
    expect(used).toBeDefined();
    expect(trains.surfaceCars).toBe(0);
    expect(trains.group.children.filter(c => c.visible && c.userData.trainId === 't')).toHaveLength(0);
  });
});
