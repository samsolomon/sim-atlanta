import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { LiveBus } from '../model/types';
import { GroundGrid, type GroundManifest } from '../terrain/grid';
import type { TransportRun } from '../terrain/transport-data';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { makeProjector } from '../core/scene-data';
import type { TerrainCity } from '../terrain/transport-data';
import { BUS_STREETS, CityBuses, busRuns } from './buses';
import { POOL } from './headlight-pools';
import { BUS_FRONT_AXLE, BUS_REAR_AXLE } from '../vignette/xcelsior';
import { VehicleFollow } from './vehicle-follow';
import { busCard } from '../map/card';
import { stripBusRoads } from './tiles/ground-traffic';

// A 5 × 5 grid, 100 m apart, flat at 300 m except a 10 m dip under the bridge's midpoint.
const gm: GroundManifest = { version: 1, rows: 5, cols: 5, stepM: 100, bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 }, scaleM: 0.1, offsetM: 0, noData: -32768, encoding: 'signed int16 little-endian', vertical: { crs: 'EPSG:5703', sceneZeroNavd88M: 300 }, sha256: '' };
const raw = new Int16Array(25).fill(3000);
raw[2 * 5 + 3] = 2900; // (x 100, z 0)
const grid = new GroundGrid(gm, raw.buffer);
const groundAt = (x: number, z: number) => { const h = grid.sample(x, z); return h === null ? null : h - 300; };
const bounds = gm.bounds;
const street: TransportRun = { kind: 'ground', cls: 'secondary', pts: [[-190, 0], [190, 0]] };
const cross: TransportRun = { kind: 'ground', cls: 'secondary', pts: [[-50, -190], [-50, 190]] };
const bridge: TransportRun = { kind: 'bridge', cls: 'primary', pts: [[100, -100], [100, 100]] };
const freeway: TransportRun = { kind: 'ground', cls: 'motorway', pts: [[-190, 150], [190, 150]] };
// Stand-in for transport.deckAt: the bridge's flat abutment chord at scene zero, plus the tread lift.
const deckAt = (x: number, z: number, part: TransportRun) =>
  part === bridge && Math.abs(x - 100) <= 7 && Math.abs(z) <= 100 ? 0.12 : null;
const R = 6_371_008.8, DEG = Math.PI / 180;
let t = 1_000;
const fix = (id: string, x: number, z: number, at = t, bearing?: number): LiveBus => {
  const asOf = new Date(at).toISOString();
  return { id, at, position: { value: { lon: x / (DEG * R), lat: -z / (DEG * R) }, tier: 'live', source: 'test', asOf },
    bearing: bearing === undefined ? undefined : { value: bearing, tier: 'live', source: 'test', asOf } };
};
const make = () => new CityBuses({ runs: [street, cross, bridge, freeway], groundAt, deckAt, origin: { lon: 0, lat: 0 }, bounds,
  geometry: new THREE.BoxGeometry(), material: new THREE.MeshBasicMaterial() });

describe('CityBuses', () => {
  it('centres the Route 23 north fix on the painted Peachtree trunk', () => {
    const b = new CityBuses({ runs: stripBusRoads(), groundAt: () => 0, deckAt: () => null,
      bounds: { minX: -1000, maxX: 3500, minZ: -11300, maxZ: -6500 }, origin: { lon: 0, lat: 0 } });
    const p = b.snap(fix('north', -62.43, -6535, 1, 0))!;
    expect(p.run.name).toBe('Peachtree Road Northeast');
    const axis = p.line.at(p.s);
    expect((p.z-axis.z)*axis.dx - (p.x-axis.x)*axis.dz).toBeCloseTo(3.5);
    b.dispose();
  });

  it('shares the triangle allotment between timetable and live instances nearest the eye', () => {
    const b = make();
    b.eye = new THREE.Vector3(60, 1, 0);
    b.triangleLimit = 12; // one fixture box
    const near = { ...fix('near', 60, 0), at: null, timetable: {} };
    b.update([fix('far', -100, 0), near], 0);
    expect(b.positions.map(p => p.id)).toEqual(['near']);
    expect(b.drawnTriangles()).toBe(12);
    b.update([fix('live', 55, 0)], 16);
    expect(b.positions.map(p => p.id)).toEqual(['live']);
  });

  it.each(['selected', 'followed'])('preserves a %s timetable bus when the street cannot fit a bus', mode => {
    const b = make();
    const id = 'trip';
    const follow = new VehicleFollow();
    if (mode === 'followed') follow.start({ kind: 'bus', id, tier: 'scheduled' });
    const near = fix('near', 55, 0);
    const sample = (x: number) => {
      const fixAt = fix(id, x, 0, t, 90);
      return { ...fixAt, at: null, timetable: {},
        position: { ...fixAt.position, tier: 'scheduled' as const } };
    };
    b.eye = new THREE.Vector3(55, 1, 0);
    b.triangleLimit = 12;
    b.update([near, sample(-60)], 0, undefined, id);
    expect(b.positions.map(p => p.id)).toEqual([id]);
    expect(b.drawnTriangles()).toBe(12);

    b.triangleLimit = 11;
    b.update([near, sample(-58)], 16, undefined, id);
    expect(b.positions).toEqual([]);
    expect(b.drawnTriangles()).toBe(0);
    expect(busCard(b.trackedPosition(id)!.report, t)).toContain('>Timetable<');
    if (mode === 'followed') {
      expect(follow.frame(b.followPosition(id), bounds, 16, false)).toBeDefined();
      expect(follow.phase).toBe('unseen');
      expect(follow.vehicle?.id).toBe(id);
    }

    b.triangleLimit = 12;
    b.update([near, sample(-56)], 32, undefined, id);
    expect(b.positions.map(p => p.id)).toEqual([id]);
    if (mode === 'followed') {
      follow.frame(b.followPosition(id), bounds, 32, false);
      expect(follow.phase).toBe('drawn');
      expect(follow.lineage).toEqual([id]);
    }
    b.dispose();
  });

  it('glides timetable buses between samples without snapping them each frame', () => {
    const b = make();
    const sample = (x: number) => ({ ...fix('trip', x, 0, t, 90), at: null, timetable: {} });
    b.update([sample(0)], 1000, undefined, 'trip', 250);
    b.update([sample(10)], 1250, undefined, 'trip', 250);
    expect(b.positions[0].x).toBeCloseTo(0);
    b.update(null, 1375, undefined, 'trip', 250, true);
    expect(b.positions[0].x).toBeCloseTo(5);
    expect(b.snaps).toBe(2);
    b.update(null, 1500, undefined, 'trip', 250, true);
    expect(b.positions[0].x).toBeCloseTo(10);
    b.update([], 1501, undefined, 'trip', 250);
    expect(b.positions).toEqual([]);
    expect(b.mesh.count).toBe(0);
    b.dispose();
  });

  it('seats both axles within 20 mm on a graded road with two height samples', () => {
    let queries = 0;
    const graded = (x: number) => x * .08;
    const b = new CityBuses({ runs: [street], origin: { lon: 0, lat: 0 }, bounds, deckAt,
      groundAt: x => { queries++; return graded(x); } });
    const report = { ...fix('grade', 32, 0, t, 90), at: null, timetable: {} };
    b.update([report], 0, undefined, undefined, 250);
    b.update(null, 125, undefined, undefined, 250, true);
    expect(queries).toBe(2);
    const transform = new THREE.Matrix4();
    b.mesh.getMatrixAt(0, transform);
    for (const axle of [BUS_FRONT_AXLE, BUS_REAR_AXLE]) {
      const tyre = new THREE.Vector3(1.1, 0, axle).applyMatrix4(transform);
      expect(Math.abs(tyre.y - graded(tyre.x))).toBeLessThan(.02);
    }
    b.dispose();
  });

  it.each([1, 30])('keeps axles on a grade break at clock speed %i', speed => {
    const grade = (x: number) => Math.max(0,x)*.08;
    const b = new CityBuses({ runs: [street], origin: { lon: 0, lat: 0 }, bounds, deckAt, groundAt: grade });
    const sample = (x: number) => ({ ...fix('grade', x, 0, t, 90), at: null, timetable: {} });
    b.update([sample(-4.4)], 0, undefined, undefined, 250);
    b.update([sample(-4.4 + 2.5*speed)], 250, undefined, undefined, 250);
    const transform = new THREE.Matrix4();
    for (let now = 266; now <= 500; now+=16) {
      b.update(null, now, undefined, undefined, 250, true);
      b.mesh.getMatrixAt(0, transform);
      for (const axle of [BUS_FRONT_AXLE, BUS_REAR_AXLE]) {
        const tyre = new THREE.Vector3(1.1, 0, axle).applyMatrix4(transform);
        expect(Math.abs(tyre.y-grade(tyre.x)), `clock speed ${speed} at frame ${now}`).toBeLessThan(.02);
      }
    }
    b.dispose();
  });

  it('fits pitch from the available span at a graded bridge end', () => {
    const deck: TransportRun = { kind: 'bridge', cls: 'primary', pts: [[-60, 0], [60, 0]] };
    const b = new CityBuses({ runs: [deck], origin: { lon: 0, lat: 0 }, bounds,
      groundAt: () => -10, deckAt: x => x >= -60 && x <= 60 ? 10 + x*.08 : null });
    b.update([fix('deck-end', 59, 0, t, 90)], 0);
    expect(b.positions[0].y).toBeCloseTo(14.72, 3);
    expect(b.positions[0].pitch).toBeCloseTo(-Math.atan(.08), 3);
    b.dispose();
  });

  it('keeps the bus level when the two axle samples span deck and lower ground', () => {
    const b = new CityBuses({ runs: [street], origin: { lon: 0, lat: 0 }, bounds, deckAt,
      groundAt: x => x >= 0 ? 4 : 0 });
    b.update([fix('edge', 0, 0, t, 90)], 0);
    expect(b.positions[0].y).toBe(4);
    expect(b.positions[0].pitch).toBeCloseTo(0);
    b.dispose();
  });

  it('omits a timetable sample when the only nearby street is perpendicular to the trip', () => {
    const run: TransportRun = { kind: 'ground', cls: 'primary', pts: [[-100, 0], [100, 0]] };
    const b = new CityBuses({ runs: [run], groundAt, deckAt, origin: { lon: 0, lat: 0 }, bounds });
    const sample = fix('turn', 40, 3, t, 0);
    expect(b.snap(sample)).not.toBeNull();
    expect(b.snap({ ...sample, at: null, timetable: {} })).toBeNull();
    expect(b.snap({ ...fix('turn', 40, 3, t, 90), at: null, timetable: {} })).not.toBeNull();
    b.dispose();
  });

  it('keeps a brief timetable snap gap and allows longer holds only during a road transition', () => {
    const runs: TransportRun[] = [
      { kind: 'ground', cls: 'primary', pts: [[-170, 0], [-70, 0]] },
      { kind: 'ground', cls: 'primary', pts: [[70, 0], [170, 0]] },
    ];
    let changingRoads = false;
    const layer = new CityBuses({ runs, groundAt, deckAt, origin: { lon: 0, lat: 0 }, bounds,
      timetableRoadPending: () => changingRoads });
    const id = 'marta:bus:trip:gap';
    const follow = new VehicleFollow();
    follow.start({ kind: 'bus', id, tier: 'scheduled' });
    const update = (x: number, now: number, stop = 'First stop') => {
      const sample = fix(id, x, 0, t, 90);
      const scheduled = { tier: 'scheduled' as const, source: 'test', asOf: '' };
      layer.update([{ ...sample, at: null, timetable: { nextStop: { value: stop, ...scheduled } },
        position: { ...sample.position, ...scheduled } }],
        now, undefined, id, 0, false, follow.active);
      const drawn = layer.positions.find(bus => bus.id === id);
      if (layer.leftMappedRoads(id)) follow.stop('off-road');
      else follow.frame(drawn ? { id, x: drawn.x, z: drawn.z, cars: [drawn], hidden: null, tier: drawn.report.position.tier } : null,
        bounds, now, false);
      return { drawn, card: drawn ? busCard(drawn.report, now) : null };
    };

    const accepted = update(-46, 0);
    expect(accepted.card).toContain('>Timetable<');
    const held = update(-44, 300, 'Next stop after the gap');
    expect(held.drawn?.x).toBe(accepted.drawn?.x);
    expect(held.card).toContain('Next stop after the gap');
    expect(update(-46, 1_000).drawn).toBeDefined();
    expect(follow.active).toBe(true);

    changingRoads = true;
    expect(update(0, 10_000).drawn?.x).toBe(accepted.drawn?.x);
    changingRoads = false;
    expect(update(0, 10_250).drawn).toBeUndefined();
    expect(follow.phase).toBe('off-road');
    expect(follow.ended?.id).toBe(id);

    follow.start({ kind: 'bus', id, tier: 'scheduled' });
    update(-46, 12_000);
    expect(update(-44, 14_000).drawn).toBeDefined();
    expect(update(-44, 14_001).drawn).toBeUndefined();
    expect(follow.phase).toBe('off-road');

    follow.start({ kind: 'bus', id, tier: 'scheduled' });
    update(-46, 15_000);
    expect(update(0, 15_250).drawn).toBeUndefined();
    expect(follow.phase).toBe('off-road');

    follow.stop();
    const selected = update(-46, 16_000);
    const selectedHeld = update(0, 20_000, 'Selected stop after the gap');
    expect(selectedHeld.drawn?.x).toBe(selected.drawn?.x);
    expect(selectedHeld.card).toContain('Selected stop after the gap');
    expect(layer.leftMappedRoads(id)).toBe(false);
    layer.dispose();
  });

  it('places Lindbergh dwell fixes on the painted north loop', () => {
    const b = new CityBuses({ runs: stripBusRoads(), groundAt: () => 0, deckAt: () => null,
      bounds: { minX: -1000, maxX: 3500, minZ: -11300, maxZ: -6500 }, origin: { lon: 0, lat: 0 } });
    const berth = { value: 'marta-bus:stop:500281', tier: 'scheduled' as const, source: 'marta-bus-gtfs', asOf: '' };
    b.update([{ ...fix('dwell', 2045.94, -7740.28), at: null, timetable: { bay: berth } }], 0);
    expect(b.positions[0]?.x).toBeGreaterThan(2034);
    expect(b.positions[0]?.x).toBeLessThan(2044);
    expect(b.positions[0]?.y).toBe(0);
    b.dispose();
  });

  it('admits a close live connector fix and excludes timetable trips from the shortcut', () => {
    const b = new CityBuses({ runs: stripBusRoads(), origin: { lon: 0, lat: 0 },
      bounds: { minX: -1000, maxX: 3500, minZ: -11300, maxZ: -6500 },
      groundAt: () => 0, deckAt: () => null });
    const connector = fix('connector', 2009, -7750, t, 296);
    const live = b.snap(connector);
    expect(live?.run.name).toBe('Lindbergh internal connector');
    expect(Math.hypot(live!.x - 2009, live!.z + 7750)).toBeLessThan(0.4);
    expect(b.snap({ ...connector, at: null, timetable: {} })?.run.name).not.toBe('Lindbergh internal connector');
    b.dispose();
  });

  it('snaps Lenox access and the missing southwestbound Peachtree segment', () => {
    const b = new CityBuses({ runs: stripBusRoads(), groundAt: () => 0, deckAt: () => null,
      bounds: { minX: -1000, maxX: 3500, minZ: -11300, maxZ: -6500 }, origin: { lon: 0, lat: 0 } });
    expect(b.snap(fix('lenox', 3031, -10172))?.run.name).toBe('East Paces Ferry Road Northeast');
    const southwest = b.snap(fix('peachtree', 1911.889, -10033.132, 1, 236));
    expect(southwest?.run.pts[0]).toEqual([1953.4, -10053.88]);
    expect(b.snap(fix('opposite', 1911.889, -10033.132, 1, 56))?.run.pts[0]).not.toEqual([1953.4, -10053.88]);
    b.dispose();
  });

  it('snaps each report once, caches unsnappable reports, and shows none off the real present', () => {
    const b = make();
    const fixes = [fix('a', 0, 3), fix('far', 0, 80), fix('off', 500, 0)];
    b.update(fixes, 0);
    expect(b.snaps).toBe(3);
    for (let f = 1; f < 20; f++) b.update(fixes, f * 16);
    expect(b.snaps).toBe(3); // no re-snapping of the same reports, incl. the rejected two
    expect(b.summary().count).toBe(1);
    b.update(null, 400);
    expect(b.summary().count).toBe(0);
    expect(b.mesh.count).toBe(0);
  });

  it('drops a bus whose fix expired from the feed', () => {
    const b = make();
    b.update([fix('a', 0, 3)], 0);
    b.update([], 100);
    expect(b.summary().count).toBe(0);
  });

  it('keeps right of travel by the reported bearing', () => {
    const b = make();
    b.update([fix('east', 0, 0, t, 90), fix('west', 20, 0, t, 270)], 0);
    const [e, w] = b.positions;
    expect(e.z).toBeCloseTo(2.75); // eastbound (+x) keeps to +z (south), the right-hand side
    expect(w.z).toBeCloseTo(-2.75);
  });

  it('stands on the bridge tread, not the DEM under it, and on painted ground elsewhere', () => {
    const b = make();
    b.update([fix('br', 101, 40), fix('st', -100, 1)], 0);
    const br = b.positions.find((p) => p.id === 'br')!;
    const st = b.positions.find((p) => p.id === 'st')!;
    expect(br.y).toBeGreaterThan(-1); // the DEM here is −10
    expect(st.y).toBeCloseTo(groundAt(st.x, st.z)!);
  });

  it('keeps the snapped ground street when a bus passes under an elevated road', () => {
    const lower: TransportRun = { kind: 'ground', cls: 'unclassified', name: 'Elliott Street', pts: [[-634.28, -202.53], [-629.06, -199.14], [-624.1, -194.96]] };
    const bus = new CityBuses({ runs: [lower], origin: { lon: 0, lat: 0 },
      bounds: { minX: -700, maxX: -500, minZ: -300, maxZ: -100 },
      groundAt: (_x, _z, run) => run === lower ? -16 : -5, deckAt,
      geometry: new THREE.BoxGeometry(), material: new THREE.MeshBasicMaterial() });
    bus.update([fix('under', -626.6, -197, t, 310)], 0);
    expect(bus.positions[0].y).toBe(-16);
    bus.dispose();
  });

  it('at a crossing, takes the street running the reported way (bridge over street)', () => {
    const b = make();
    b.update([fix('over', 101, 0, t, 0), fix('under', 101, 1, t, 90)], 0);
    const over = b.positions.find((p) => p.id === 'over')!;
    const under = b.positions.find((p) => p.id === 'under')!;
    expect(over.y).toBeGreaterThan(-1); // northbound: on the bridge deck
    expect(under.y).toBeLessThan(-8); // eastbound: on the street beneath
  });

  it('glides along a street but places a report that turned a corner', () => {
    const b = make();
    b.update([fix('g', -150, 0, 1)], 0);
    b.update([fix('g', -90, 0, 2)], 1000);
    b.update([fix('g', -90, 0, 2)], 5000); // mid-glide on the same street
    expect(b.positions[0].x).toBeGreaterThan(-150);
    expect(b.positions[0].x).toBeLessThan(-90);
    // Next report is round the corner on the cross street: placed there, not driven through the block.
    b.update([fix('g', -50, 120, 3)], 6000);
    expect(b.positions[0].z).toBeCloseTo(120, 0);
    expect(Math.abs(b.positions[0].x - -50)).toBeLessThan(3);
  });

  it('places, not glides, a report round a bend on the same street', () => {
    const bend: TransportRun = { kind: 'ground', cls: 'residential', pts: [[-180, -180], [-120, -180], [-120, -100]] };
    const b = new CityBuses({ runs: [bend], groundAt, deckAt, origin: { lon: 0, lat: 0 }, bounds, geometry: new THREE.BoxGeometry(), material: new THREE.MeshBasicMaterial() });
    b.update([fix('k', -170, -180, 1)], 0);
    b.update([fix('k', -120, -110, 2)], 1000);
    b.update([fix('k', -120, -110, 2)], 5000); // a straight glide would be mid-block now
    const p = b.positions[0];
    expect(Math.abs(p.x - -120)).toBeLessThan(3);
    expect(Math.abs(p.z - -110)).toBeLessThan(3);
  });

  it('never snaps to a freeway', () => {
    const b = make();
    b.update([fix('m', 0, 150)], 0);
    expect(b.summary().count).toBe(0);
  });

  it('holds an in-bounds rejected fix only until the last accepted report expires', () => {
    const b = make();
    const good = fix('hold', 0, 0, 1000);
    const bad = fix('hold', 0, 80, 180000);
    b.update([good], 0, 1000);
    b.update([bad], 100, 180000);
    expect(b.positions[0].report).toBe(good);
    expect(b.positions[0].z).toBeCloseTo(2.75);
    b.update([bad], 200, 181001);
    expect(b.positions).toHaveLength(0);
    b.update([fix('hold', 10, 0, 182000)], 300, 182000);
    expect(b.positions.map(p => p.id)).toEqual(['hold']);
    b.update([fix('hold', 500, 0, 183000)], 400, 183000);
    expect(b.positions).toHaveLength(0);
  });

  it('rechecks the drawn surface without rematching a GPS report during a terrain swap', () => {
    let loaded = false;
    const b = new CityBuses({ runs: [street], origin: { lon: 0, lat: 0 }, bounds,
      groundAt: () => loaded ? 2 : null, deckAt });
    const fixes = [fix('waiting', 0, 0)];
    b.update(fixes, 0);
    expect(b.mesh.count).toBe(0);
    loaded = true;
    b.update(fixes, 10);
    expect(b.mesh.count).toBe(1);
    expect(b.positions[0].y).toBe(2);
    expect(b.snaps).toBe(1);
  });

  it.each([
    ['Peachtree Road', -64, 0], ['Peachtree Road', -64, 180],
    ['Piedmont Road', 2303, 0], ['Piedmont Road', 2293, 180],
  ] as const)('keeps one %s bus across the published seam at %s heading %s', (name, x, bearing) => {
    const b = new CityBuses({ runs: [], groundAt, deckAt, origin: { lon: 0, lat: 0 },
      bounds: { minX: -900, maxX: 3500, minZ: -6500, maxZ: -6300 }, joinZ: -6500 });
    const runs = stripBusRoads().filter(r => r.name?.startsWith(name));
    b.addRoads({ bounds: { minX: -900, maxX: 3500, minZ: -6650, maxZ: -6300 }, runs,
      surface: (x, z) => x/100 + (z+6500)/100 });
    const north = bearing === 0;
    const first = fix('seam', x, north ? -6465 : -6540, 1, bearing);
    const last = fix('seam', x, north ? -6540 : -6465, 2, bearing);
    b.update([first], 0);
    expect(b.positions).toHaveLength(1);
    const startZ = b.positions[0].z;
    b.update([last], 100);
    expect(b.positions[0].z).toBeCloseTo(startZ);
    let prev = startZ;
    for (let now = 200; now <= 8100; now += 100) {
      b.update([last], now);
      expect(b.mesh.count).toBe(1);
      const [p] = b.positions;
      expect(p.id).toBe('seam');
      expect(p.y).toBeCloseTo(p.x/100 + (p.z+6500)/100);
      expect(Math.abs(p.z-prev)).toBeLessThan(2.5);
      expect((north ? prev-p.z : p.z-prev)).toBeGreaterThan(-0.15);
      prev = p.z;
    }
    expect(north ? prev < -6504 : prev > -6496).toBe(true);
  });

  it('uses the next valid report without interpolating across disconnected lanes', () => {
    const south: TransportRun = { kind: 'ground', cls: 'primary', name: 'Same Street', pts: [[0, 90], [0, 0]] };
    const north: TransportRun = { kind: 'ground', cls: 'primary', name: 'Same Street', pts: [[15, 0], [15, -90]] };
    const b = new CityBuses({ runs: [south, north], groundAt, deckAt, origin: { lon: 0, lat: 0 }, bounds, joinZ: 0 });
    const accepted = fix('disconnected', 0, 60, 1, 0);
    b.update([accepted], 0);
    b.update([fix('disconnected', 15, -60, 2, 0)], 1000);
    expect(b.positions[0].z).toBeCloseTo(-60);
    expect(b.positions[0].report.at).toBe(2);
  });

  it('draws the selected bus outside the view but omits other distant instances', () => {
    const b = make();
    const camera = new THREE.PerspectiveCamera(45, 1, 1, 50);
    camera.updateMatrixWorld();
    b.eye = camera.position;
    b.view = new THREE.Frustum().setFromProjectionMatrix(camera.projectionMatrix);
    const fixes = [fix('selected', 150, 0), fix('distant', -150, 0), fix('near', 0, 0)];
    b.update(fixes, 0, undefined, 'selected');
    expect(b.positions.map(p => p.id)).toEqual(['selected', 'near']);
    expect(b.mesh.count).toBe(2);
  });

  it('reports occupancy for illustrative cars, level by level', () => {
    const b = make();
    b.update([fix('a', 0, 0, t, 90)], 0);
    const p = b.positions[0];
    expect(b.occupies(p.x + 4, p.y, p.z, 4.5, Math.PI / 2)).toBe(true); // same lane, overlapping
    expect(b.occupies(p.x + 30, p.y, p.z, 4.5, Math.PI / 2)).toBe(false); // well behind
    expect(b.occupies(p.x, p.y + 7, p.z, 4.5, 0)).toBe(false); // on a deck overhead
    expect(b.occupies(p.x, p.y, p.z + 6, 4.5, Math.PI / 2)).toBe(false); // next lane over
  });
});

const vjson = resolve(__dirname, '../../public/data/scene/downtown/vignette.json');
const sjson = resolve(__dirname, '../../public/data/scene/downtown/scene.json');
describe.skipIf(!existsSync(vjson) || !existsSync(sjson))('CityBuses on the shipped downtown streets', () => {
  it('indexes ordinary at-grade streets as well as the scoped intervals (live regression: Decatur St, MLK Jr Dr, Courtland St)', () => {
    const vd: TerrainCity = JSON.parse(readFileSync(vjson, 'utf8'));
    const origin = JSON.parse(readFileSync(sjson, 'utf8')).origin;
    const runs = busRuns(vd, true);
    expect(runs.length).toBeGreaterThan((vd.terrainTransport?.roads.length ?? 0) + 100);
    const b = new CityBuses({ runs, groundAt: () => 0, deckAt: () => 0, origin, bounds: vd.bounds, geometry: new THREE.BoxGeometry(), material: new THREE.MeshBasicMaterial() });
    const unproject = (x: number, z: number) => ({ lon: origin.lon + x / (DEG * R * Math.cos(origin.lat * DEG)), lat: origin.lat - z / (DEG * R) });
    expect(makeProjector(origin)(unproject(10, 20).lon, unproject(10, 20).lat)[0]).toBeCloseTo(10);
    for (const name of ['Decatur Street', 'Martin Luther King Jr', 'Courtland Street']) {
      const road = vd.roads.find((r) => r.name?.includes(name) && BUS_STREETS.has(r.cls) && !r.bridge && !r.tunnel && r.pts.every(([x, z]) => Math.abs(x) < 900 && z > -1200 && z < 600))!;
      expect(road, name).toBeDefined();
      const [x, z] = road.pts[Math.floor(road.pts.length / 2)];
      const { lon, lat } = unproject(x + 6, z);
      const bus: LiveBus = { id: name, at: 1, position: { value: { lon, lat }, tier: 'live', source: 'test', asOf: '' } };
      expect(b.snap(bus), name).not.toBeNull();
    }
  });

  it('lights the street ahead of a bus at night, on its own street, and none by day or past the drawn ground', () => {
    const b = make();
    const pools: { near: THREE.Vector3; far: THREE.Vector3; power?: number }[] = [];
    let active = true;
    b.lights = { get active() { return active; }, inRange: () => true,
      add: (nx, ny, nz, fx, fy, fz, _w, power) => { pools.push({ near: new THREE.Vector3(nx, ny, nz), far: new THREE.Vector3(fx, fy, fz), power }); return true; } };
    // Eastbound (bearing 90) on the flat street: the pool starts at the front bumper and runs east on the ground.
    b.update([fix('east', -100, 0, t, 90)], 0);
    expect(pools).toHaveLength(1);
    const [{ near, far }] = pools;
    expect(far.x).toBeGreaterThan(near.x);
    // From 0.5 m under the bumper to the full reach ahead of the bumper, at street power.
    expect(far.distanceTo(new THREE.Vector3(near.x, far.y, near.z))).toBeCloseTo(POOL.bus.length + 0.5, 3);
    expect(pools[0].power).toBe(POOL.bus.power);
    expect(near.y).toBeCloseTo(groundAt(near.x, near.z)!, 5);
    expect(far.y).toBeCloseTo(groundAt(far.x, far.z)!, 5);
    // Near the board edge the pool would run off the drawn ground: none, though the bus shows.
    pools.length = 0;
    b.update([fix('edge', 185, 0, t + 1, 90)], 0);
    expect(b.summary().count).toBe(1);
    expect(pools).toHaveLength(0);
    active = false;
    b.update([fix('east', -100, 0, t + 2, 90)], 0);
    expect(pools).toHaveLength(0);
  });
});

