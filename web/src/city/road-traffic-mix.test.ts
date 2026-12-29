import { Vector3, type InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { Line } from '../vignette/geom';
import { VAN_PAINT, vanPaintIndex } from '../vignette/vehicles';
import { BOX_TRUCK } from '../vignette/road-trucks';
import { roadSemiGeometry, SEMI_LENGTH } from '../vignette/road-semi';
import { PICKUP_PAINTS, roadPickupLength } from '../vignette/road-f150';
import { ELECTRIC_SUV_PAINTS } from '../vignette/road-electric-suv';
import { electricPaint, electricTrafficGeometry, robotaxiCourse } from './electric-traffic';
import { electricColor, electricKind, MODEL_Y_SHARE, passengerKind, R2_SHARE, RoadTraffic, slotsFor, WORK_PICKUP_SHARE, type TrafficCourse } from './road-traffic';

const course = (speedMps: number, truckShare: number, semiShare?: number): TrafficCourse => ({
  line: new Line([[0, 0], [2000, 0]]), roads: [], speedMps, dailyFlow: 60000, truckShare, semiShare,
});
const kinds = (slots: { kind: string }[]) => new Set(slots.map(s => s.kind));

describe('road vehicle mix', () => {
  const arterial = course(13, 0.06), connector = course(18, 0.07, 0.7);
  it('keeps low on sedan, SUV and box truck, with the same slots as before', () => {
    const low = slotsFor([arterial, connector], 400, 1, 7, 'low');
    expect([...kinds(low)].sort()).toEqual(['box', 'sedan', 'suv']);
    const high = slotsFor([arterial, connector], 400, 1, 7, 'high');
    // Same phase, threshold and paint per slot; only pickups take the pickup palette instead.
    const plan = (slots: typeof low, pickups = new Set<number>()) => slots.map(({ kind, color, work: _work, ...slot }, i) => ({
      ...slot, color: pickups.has(i) ? null : color, truck: kind === 'semi' || kind === 'box',
    }));
    const pickups = new Set(high.flatMap((s, i) => (s.kind === 'pickup' ? [i] : [])));
    expect(pickups.size).toBeGreaterThan(0);
    expect(plan(high, pickups)).toEqual(plan(low, pickups));
  });
  it('adds hatch, pickup, van and semi on high, with semis mostly on the Connector', () => {
    const slots = slotsFor([arterial, connector], 4000, 1, 11, 'high');
    for (const k of ['sedan', 'suv', 'hatch', 'pickup', 'van', 'box', 'semi']) expect(kinds(slots)).toContain(k);
    // Work trucks are pickups with the flag, about 1 in 4, and only pickups carry it.
    const pickups = slots.filter(s => s.kind === 'pickup');
    expect(pickups.filter(s => s.work).length / pickups.length).toBeGreaterThan(.15);
    expect(pickups.filter(s => s.work).length / pickups.length).toBeLessThan(.35);
    expect(slots.filter(s => s.work).every(s => s.kind === 'pickup')).toBe(true);
    const semiFrac = (lane: TrafficCourse) => {
      const trucks = slots.filter(s => s.lane === lane && (s.kind === 'semi' || s.kind === 'box'));
      return trucks.filter(s => s.kind === 'semi').length / trucks.length;
    };
    expect(semiFrac(connector)).toBeGreaterThan(0.5);
    expect(semiFrac(arterial)).toBeLessThan(0.35);
  });
  it('draws about 1 in 4 pickups as the work trim, in pickup paints, at the F-150 length', () => {
    const picks = Array.from({ length: 20000 }, (_, i) => passengerKind((i + .5) / 20000));
    const pickups = picks.filter(p => p.kind === 'pickup');
    const work = pickups.filter(p => p.work);
    expect(work.length / pickups.length).toBeCloseTo(WORK_PICKUP_SHARE, 2);
    const palette = Object.values(PICKUP_PAINTS);
    // Every XLT paint appears; work trucks stay white, silver or grey, mostly white.
    expect(new Set(pickups.filter(p => !p.work).map(p => p.paint))).toEqual(new Set(palette));
    expect(new Set(work.map(p => p.paint))).toEqual(new Set([PICKUP_PAINTS.white, PICKUP_PAINTS.silver, PICKUP_PAINTS.grey]));
    expect(work.filter(p => p.paint === PICKUP_PAINTS.white).length / work.length).toBeGreaterThan(.5);
    // Other kinds keep the shared traffic palette (no paint override).
    expect(picks.filter(p => p.kind !== 'pickup').every(p => p.paint === undefined && !p.work)).toBe(true);
    // The pickup band itself is unchanged (0.79 to 0.92 of passengers).
    expect(pickups.length / picks.length).toBeCloseTo(.13, 2);
    expect(roadPickupLength('xlt')).toBeCloseTo(5.893, 3);
    expect(roadPickupLength('xl')).toBeCloseTo(5.794, 3);
  });
  it('builds the semi as one rigid body of its declared length, cab painted and van on its own paint kind', () => {
    const g = roadSemiGeometry();
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.max.z - b.min.z).toBeCloseTo(SEMI_LENGTH, 1);
    expect(Math.abs(b.max.z + b.min.z)).toBeLessThan(0.05); // centred on its footprint
    expect((g.index ? g.index.count : g.getAttribute('position').count) / 3).toBeLessThanOrEqual(1850);
    const kinds = g.getAttribute('aKind');
    const positions = g.getAttribute('position');
    const paintedZ = [], rearLampZ = [];
    for (let i = 0; i < kinds.count; i++) {
      if (kinds.getX(i) === 0) paintedZ.push(positions.getZ(i));
      if (kinds.getX(i) === 2) rearLampZ.push(positions.getZ(i));
    }
    expect(Math.min(...paintedZ)).toBeGreaterThan(0);
    expect(Math.min(...rearLampZ)).toBeCloseTo(b.min.z, 1);
    const kindSet = new Set(Array.from(kinds.array));
    expect(kindSet.has(5)).toBe(true); // amber markers, lit at night
    expect(kindSet.has(6)).toBe(true); // van box, white unless a slot picks a plain colour
    g.dispose();
  });
  it('keeps most semi vans white, with an occasional plain colour', () => {
    const picks = Array.from({ length: 20000 }, (_, i) => vanPaintIndex((i + .5) / 20000));
    const coloured = picks.filter(p => p > 0).length / picks.length;
    expect(coloured).toBeGreaterThan(.08);
    expect(coloured).toBeLessThan(.2);
    for (let k = 1; k <= VAN_PAINT.length; k++) expect(picks).toContain(k);
    // Lamp plus 2 × index must round-trip through the shader's mod/floor split.
    for (const lamp of [0, 1]) for (let k = 0; k <= VAN_PAINT.length; k++) {
      const v = lamp + 2 * k;
      expect(v % 2).toBe(lamp);
      expect(Math.floor(v * .5 + .25)).toBe(k);
    }
  });
});

describe('road cars under a pixel', () => {
  const hourly = { weekday: Array(24).fill(1), weekend: Array(24).fill(1) };
  const roads = [{ pts: [[0, 0], [2000, 0]] } as never];
  const city = { bounds: { minX: -10, maxX: 2010, minZ: -10, maxZ: 10 } } as never;
  const layer = (truckShare: number) => new RoadTraffic({ city, hourly, fleet: 'downtown', roadHeight: () => 0, quality: 'high' },
    [{ ...course(13, truckShare), roads }], 60, 1, 'test');
  const drawn = (t: RoadTraffic) => t.group.children.flatMap(o => {
    const m = o as InstancedMesh;
    return Array(m.count).fill(m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox!))
      .map(b => b!.max.z - b!.min.z);
  });
  const ms = Date.parse('2026-12-14T17:00:00-05:00');
  // 2315 px at 1 m: City's 22° lens in a 900 px window.
  const at = (t: RoadTraffic, height: number) => t.update(ms, 0, undefined, new Vector3(1000, height, 0), 2315);
  it('draws every car near, and only trucks past a car length per pixel', () => {
    const t = layer(0.2);
    t.update(ms, 0);
    const all = drawn(t);
    t.update(ms, 0, undefined, new Vector3(1000, 100, 0), 5000);
    expect(drawn(t)).toEqual(all);
    at(t, 19000);
    const far = drawn(t);
    expect(far.length).toBeGreaterThan(0);
    expect(far.length).toBeLessThan(all.length);
    for (const length of far) expect(Math.min(Math.abs(length - BOX_TRUCK.length), Math.abs(length - SEMI_LENGTH))).toBeLessThan(.1);
    t.update(ms, 0, undefined, new Vector3(1000, 100, 0), 5000);
    expect(drawn(t)).toEqual(all);
  });
  it('draws the XL body only when the same layer can retire a batch', () => {
    const t = layer(0.2);
    const batches = () => (t.group.children as InstancedMesh[]).filter(mesh => mesh.count > 0);
    t.update(ms, 0, undefined, new Vector3(1000, 100, 0), 5000);
    const near = batches();
    const pickups = near.find(mesh => mesh.name === 'pickup')!.count;
    expect(near.some(mesh => mesh.name === 'pickupXL')).toBe(false);
    at(t, 1500);
    const distant = batches();
    const crew = distant.find(mesh => mesh.name === 'pickup')!;
    const work = distant.find(mesh => mesh.name === 'pickupXL')!;
    expect(work.count).toBeGreaterThan(0);
    expect(crew.count + work.count).toBe(pickups);
    expect(distant.length).toBeLessThanOrEqual(near.length);
    expect(crew.geometry.index!.count / 3).toBe(994);
    expect(work.geometry.index!.count / 3).toBe(986);
    t.dispose();
  });
  it('steps no lane that could only hold hidden cars', () => {
    const t = layer(0);
    at(t, 19000);
    expect(t.visibleCars).toBe(0);
    at(t, 1500);
    expect(t.visibleCars).toBeGreaterThan(0);
  });
});

describe('electric traffic', () => {
  it('replaces sedan, SUV, hatch and van slots without changing the pickup or heavy fleet', () => {
    const bands = ['sedan', 'suv', 'hatch', 'van'] as const;
    for (const band of bands) {
      const phase = (i: number) => i * .019163;
      const variants = Array.from({ length: 20000 }, (_, i) => electricKind(band, phase(i), true));
      expect(variants.filter(v => v === 'robotaxi').length / variants.length).toBeCloseTo(.10 / .87, 2);
      expect(variants.filter(v => v === 'electricSuv').length / variants.length).toBeCloseTo(band === 'suv' ? R2_SHARE : 0, 2);
      expect(variants.filter(v => v === 'modelY').length / variants.length).toBeCloseTo(band === 'suv' ? MODEL_Y_SHARE : 0, 2);
      const outside = Array.from({ length: 20000 }, (_, i) => electricKind(band, phase(i), false));
      expect(outside.filter(v => v === 'modelY').length / outside.length).toBeCloseTo(band === 'suv' ? MODEL_Y_SHARE : 0, 2);
      expect(Array.from({ length: 1000 }, (_, i) => electricKind(band, phase(i), false))).not.toContain('robotaxi');
    }
    for (const kind of ['pickup', 'box', 'semi'] as const) expect(electricKind(kind, 0, true)).toBeUndefined();
  });

  it('uses one instance batch for both electric SUV bodies', () => {
    const lane = course(13, 0);
    const slots = slotsFor([lane], 4000, 1, 7, 'high');
    const variants = slots.map(slot => electricKind(slot.kind, slot.phase, false));
    expect(variants).toContain('electricSuv');
    expect(variants).toContain('modelY');
    const hourly = { weekday: Array(24).fill(1), weekend: Array(24).fill(1) };
    const city = { bounds: { minX: -10, maxX: 2010, minZ: -10, maxZ: 10 } } as never;
    const layer = new RoadTraffic({ city, hourly, fleet: 'downtown', roadHeight: () => 0, quality: 'high', electric: 'freeway' },
      [{ ...lane, roads: [{ pts: lane.line.pts } as never] }], 4000, 7, 'test');
    expect(layer.group.children.filter(mesh => ['electricSuv', 'modelY'].includes(mesh.name))).toHaveLength(1);
    layer.dispose();
  });

  it('adds the electric cars to Low as at most two batches, with repeatable poses', () => {
    const points: [number, number][] = [[0, -200], [2000, -200]];
    const lane = { ...course(13, 0.05), line: new Line(points), roads: [{ cls: 'primary', pts: points } as never] };
    const hourly = { weekday: Array(24).fill(1), weekend: Array(24).fill(1) };
    const city = { bounds: { minX: -10, maxX: 2010, minZ: -300, maxZ: 10 } } as never;
    const layer = (electric?: 'arterial' | 'freeway') => new RoadTraffic(
      { city, hourly, fleet: 'downtown', roadHeight: () => 0, quality: 'low', electric }, [lane], 600, 7, 'test');
    const ms = Date.parse('2026-12-14T17:00:00-05:00');
    const drawn = (t: RoadTraffic) => {
      t.update(ms, 0, undefined, new Vector3(1000, 100, 0), 5000);
      return (t.group.children as InstancedMesh[]).filter(mesh => mesh.count > 0);
    };
    // Every car's pose and brake lamp, in an order that does not depend on the batch.
    const poses = (meshes: InstancedMesh[]) => meshes.flatMap(mesh => Array.from({ length: mesh.count },
      (_, i) => [...mesh.instanceMatrix.array.slice(16 * i, 16 * i + 16),
        mesh.geometry.getAttribute('braking').getX(i)].join())).sort();

    const plain = layer(), arterial = layer('arterial'), freeway = layer('freeway');
    const before = drawn(plain), after = drawn(arterial);
    expect([...new Set(before.map(m => m.name))].sort()).toEqual(['box', 'sedan', 'suv']);
    expect(after.map(m => m.name)).toContain('robotaxi');
    expect(after.filter(m => ['electricSuv', 'modelY'].includes(m.name))).toHaveLength(1);
    expect(after.length).toBe(before.length + 2);
    const arterialPoses = poses(after);
    expect(drawn(freeway).map(m => m.name)).not.toContain('robotaxi');
    expect(drawn(freeway).filter(m => ['electricSuv', 'modelY'].includes(m.name))).toHaveLength(1);
    expect(drawn(freeway).length).toBe(before.length + 1);
    // Turning size culling off must not turn the electric cars back into generic ones.
    arterial.update(ms, 0);
    expect((arterial.group.children as InstancedMesh[]).some(m => m.name === 'robotaxi' && m.count > 0)).toBe(true);
    expect(poses(drawn(arterial))).toEqual(arterialPoses);
    for (const t of [plain, arterial, freeway]) t.dispose();
  });

  it('requires the whole surface course to stay within the illustrative area', () => {
    const points = [[0, -200], [100, -300]] as [number, number][];
    const lane = { ...course(12, .03), line: new Line(points), roads: [
      { cls: 'primary', name: null, pts: points, bridge: false, tunnel: false },
    ] };
    expect(robotaxiCourse(lane)).toBe(true);
    expect(robotaxiCourse({ ...lane, line: new Line([[0, 810], points[1]]) })).toBe(false);
    for (const [cls, sub] of [['motorway', null], ['trunk', null], ['primary', 'link']]) {
      expect(robotaxiCourse({ ...lane, roads: [{ ...lane.roads[0], cls: cls!, sub }] })).toBe(false);
    }
  });

  it('keeps Canyon Red rare on the R2 and every other paint near its share', () => {
    const picks: string[] = [];
    for (let i = 0; i < 65536; i++) if (electricKind('suv', i / 65536, false) === 'electricSuv') picks.push(electricColor('electricSuv', i / 65536, .5));
    const share = (hex: string, list: string[]) => list.filter(c => c === hex).length / list.length;
    expect(picks.length).toBeGreaterThan(500);
    for (const hex of new Set(electricPaint.electricSuv)) expect(Math.abs(share(hex, picks) - share(hex, electricPaint.electricSuv)), hex).toBeLessThan(.03);
    // Rare, but there: about 1 in 20.
    expect(share(ELECTRIC_SUV_PAINTS.red.hex, picks)).toBeGreaterThan(.02);
    expect(share(ELECTRIC_SUV_PAINTS.red.hex, picks)).toBeLessThan(.08);
    // A slot can sit just before the start of its road, or thousands of metres along it.
    for (const phase of [-0.4, -12.7, -.00001, 0, 811.3, 6893.59]) expect(electricPaint.electricSuv, `${phase}`).toContain(electricColor('electricSuv', phase, .5));
  });

  it('keeps each City variant in one compact vehicle mesh', () => {
    for (const kind of ['electricSuv', 'robotaxi'] as const) {
      const mesh = electricTrafficGeometry(kind);
      expect(mesh.index!.count / 3).toBeLessThanOrEqual(392);
      expect(mesh.groups).toHaveLength(0);
      expect(new Set(mesh.getAttribute('aKind').array)).toEqual(new Set([0, 1, 2, 3, 4]));
      mesh.dispose();
    }
  });
});
