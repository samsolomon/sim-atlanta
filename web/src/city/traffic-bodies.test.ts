import { Box3, Color, Matrix4, Vector3, type BufferAttribute, type InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { Line } from '../vignette/geom';
import { ArterialTraffic } from './arterial-traffic';
import { ConnectorTraffic } from './connector-traffic';
import { MidtownArterialTraffic } from './midtown-arterial-traffic';
import { electricTrafficGeometry, type ElectricKind } from './electric-traffic';
import { RoadTraffic, slotsFor, type TrafficCourse } from './road-traffic';
import { BODIES, bodyGeometry, bodyLength, dealLooks, fleetFor, HIGH_FLEET, LOW_FLEETS, toneOf, TONES, type BodyId, type Dealt, type FleetName, type Tone } from './traffic-bodies';

const ids = Object.keys(BODIES) as BodyId[], tones = Object.keys(TONES) as Tone[];
const names = Object.keys(LOW_FLEETS) as FleetName[];
const points: [number, number][] = [[0, -200], [2000, -200]];
const course = (truckShare = .05): TrafficCourse => ({
  line: new Line(points), roads: [{ cls: 'primary', pts: points } as never], speedMps: 13, dailyFlow: 60000, truckShare,
});
const BODIES_WITH_FLEET = new Set<BodyId>(['workVan', 'boxTruck', 'stepVan']);
type Slot = Dealt<TrafficCourse> & { color: Color };
const deal = (name: FleetName, quality: 'low' | 'high', cap: number, seed = 7) => {
  const slots = slotsFor([course(), course(), course(), course()], cap, 1, seed, quality) as unknown as Slot[];
  dealLooks(slots, fleetFor(name, quality));
  return slots;
};
const chroma = (hex: string) => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); return Math.max(...c) - Math.min(...c); };
const luma = (hex: string) => [1, 3, 5].reduce((sum, i, k) => sum + parseInt(hex.slice(i, i + 2), 16) / 255 * [.2126, .7152, .0722][k], 0);

describe('City traffic paints', () => {
  it('sorts every catalogue paint of every body into one tone that its colour bears out', () => {
    for (const id of ids) {
      const listed = tones.flatMap(tone => Object.keys(BODIES[id].tones[tone]));
      expect(listed.sort(), id).toEqual(Object.keys(BODIES[id].paints).sort());
      for (const [key, { hex }] of Object.entries(BODIES[id].paints)) {
        const tone = toneOf(id, key);
        if (tone === 'colour') expect(chroma(hex), `${id} ${key}`).toBeGreaterThanOrEqual(.045);
        else if (tone === 'light') expect(luma(hex), `${id} ${key}`).toBeGreaterThan(.39);
        else expect(luma(hex), `${id} ${key}`).toBeLessThan(.37);
      }
    }
  });

  it.each(names.flatMap(name => (['low', 'high'] as const).map(quality => [name, quality] as const)))('keeps the %s %s shares at the quietest and busiest hours', (name, quality) => {
    const slots = deal(name, quality, 400);
    for (const share of [.25, .5, 1]) {
      const on = slots.filter(slot => slot.look && !BODIES_WITH_FLEET.has(slot.look.body) && slot.threshold < share);
      expect(on.length).toBeGreaterThan(40);
      const of = (tone: Tone) => on.filter(slot => toneOf(slot.look!.body, slot.look!.paint) === tone).length / on.length;
      expect(of('colour')).toBeCloseTo(.40, 1);
      expect(of('light')).toBeCloseTo(.54, 1);
      expect(of('dark')).toBeLessThanOrEqual(.10);
    }
  });

  it('keeps the whole High street, with its own pickups and vans, near 40% coloured and at most 10% black', () => {
    const slots = deal('midtown', 'high', 4000).filter(slot => slot.kind !== 'box' && slot.kind !== 'semi');
    const hex = (slot: Slot) => slot.look?.hex ?? `#${slot.color.getHexString()}`;
    // Pickups and vans have no tone table, so theirs is measured.
    const tone = (slot: Slot): Tone | undefined => slot.look ? toneOf(slot.look.body, slot.look.paint)
      : chroma(hex(slot)) >= .05 ? 'colour' : luma(hex(slot)) < .37 ? 'dark' : 'light';
    const dark = slots.filter(slot => tone(slot) === 'dark'), coloured = slots.filter(slot => tone(slot) === 'colour');
    expect(coloured.length / slots.length).toBeGreaterThan(.35);
    expect(coloured.length / slots.length).toBeLessThan(.45);
    expect(dark.length / slots.length).toBeLessThanOrEqual(.10);
  });

  it('paints the vans and box trucks mostly white', () => {
    for (const name of names) {
      const vans = deal(name, 'high', 4000).filter(slot => slot.look && BODIES_WITH_FLEET.has(slot.look.body));
      expect(vans.length).toBeGreaterThan(200);
      const white = vans.filter(slot => slot.look!.paint === 'white').length / vans.length;
      expect(white, name).toBeGreaterThan(.75);
      if (name !== 'midtown') expect(white, name).toBeLessThan(.90);
    }
  });

  it('keeps the box truck paint shares on a road with only trucks', () => {
    const slots = slotsFor([course(1)], 100, 1, 7, 'low') as unknown as Slot[];
    dealLooks(slots, fleetFor('connector', 'low'));
    const trucks = slots.filter(slot => slot.look?.body === 'boxTruck'), of = (paint: string) => trucks.filter(slot => slot.look!.paint === paint).length / trucks.length;
    expect(trucks.length).toBeGreaterThan(40);
    for (const [paint, share] of Object.entries(BODIES.boxTruck.fleet!)) expect(Math.abs(of(paint) - share / 100), paint).toBeLessThan(.03);
  });

  it('rarely puts the same body and paint on neighbouring cars', () => {
    for (const name of names) for (const quality of ['low', 'high'] as const) {
      const slots = deal(name, quality, 400);
      let pairs = 0, same = 0;
      for (const lane of new Set(slots.map(slot => slot.lane))) {
        const row = slots.filter(slot => slot.lane === lane && slot.look && !BODIES_WITH_FLEET.has(slot.look.body)).sort((a, b) => a.phase - b.phase);
        for (let i = 1; i < row.length; i++) {
          pairs++;
          if (row[i].look!.body === row[i - 1].look!.body && row[i].look!.paint === row[i - 1].look!.paint) same++;
        }
      }
      expect(pairs).toBeGreaterThan(100);
      expect(same / pairs).toBeLessThan(.02);
    }
  });
});

describe('City traffic bodies', () => {
  it('gives each Low layer five car bodies in one draw each, a different set in each layer', () => {
    const sets = names.map(name => {
      const slots = deal(name, 'low', 400).filter(slot => slot.look && slot.kind !== 'box');
      const bodies = [...new Set(slots.map(slot => slot.look!.body))].sort();
      expect(bodies, name).toHaveLength(5);
      const t = layer('low', name, 400, 7), drawn = (t.group.children as InstancedMesh[]).filter(mesh => mesh.userData.body && mesh.name !== 'box').map(mesh => mesh.userData.body).sort();
      t.dispose();
      expect(drawn, name).toEqual(bodies);
      return bodies.join();
    });
    expect(new Set(sets).size).toBe(names.length);
  });

  it.each(['low', 'high'] as const)('makes about 1 car in 6 a crossover on %s, from the sedans and large SUVs', quality => {
    for (const name of names) {
      const slots = deal(name, quality, 4000), of = (id: BodyId) => slots.filter(slot => slot.look?.body === id).length / slots.length;
      expect(of('compactCrossover'), name).toBeGreaterThan(1 / 7);
      expect(of('compactCrossover'), name).toBeLessThan(1 / 5);
      expect(of('sedan'), name).toBeGreaterThan(of('compactCrossover'));
      if (quality === 'low') continue;
      expect(of('threeRowSuv') + of('fullSizeSuv'), name).toBeGreaterThan(.04);
      expect(slots.filter(slot => slot.kind === 'van').every(slot => slot.look?.body === (name === 'midtown' ? 'stepVan' : 'workVan'))).toBe(true);
      expect(slots.filter(slot => slot.kind === 'pickup').every(slot => !slot.look)).toBe(true);
    }
  });

  it('never parks the midsize sedan and the hatchback together in one paint, where another is free', () => {
    const slots = deal('downtown', 'low', 400), two = ['sedan', 'hatchback'];
    let pairs = 0, same = 0;
    for (const lane of new Set(slots.map(slot => slot.lane))) {
      const row = slots.filter(slot => slot.lane === lane && slot.look && slot.kind !== 'box').sort((a, b) => a.phase - b.phase);
      for (let i = 1; i < row.length; i++) {
        const [a, b] = [row[i - 1].look!, row[i].look!];
        if (a.body === b.body || !two.includes(a.body) || !two.includes(b.body)) continue;
        pairs++;
        if (a.paint === b.paint) same++;
      }
    }
    expect(pairs).toBeGreaterThan(30);
    expect(same / pairs).toBeLessThan(.03);
  });

  it('draws a crossover once, whether it stands in a sedan or an SUV slot', () => {
    for (const name of names) for (const quality of ['low', 'high'] as const) {
      const t = layer(quality, name, 400, 7);
      expect((t.group.children as InstancedMesh[]).filter(mesh => mesh.userData.body === 'compactCrossover'), `${name} ${quality}`).toHaveLength(1);
      t.dispose();
    }
  });

  it('keeps a step van in sight as far as its own length, not the plain van length', () => {
    type Inside = { slots: (Slot & { length?: number })[]; lanes: { slots: Slot[] }[] };
    const ms = Date.parse('2026-12-14T17:00:00-05:00'), perMetre = 1000, van = bodyLength('stepVan');
    let tried = 0;
    for (let seed = 1; seed <= 12 && tried < 3; seed++) {
      const t = layer('high', 'midtown', 60, seed), inside = t as unknown as Inside;
      for (const slot of inside.slots.filter(s => s.look?.body === 'stepVan')) {
        inside.lanes[0].slots = [slot];
        t.update(ms, 0);
        const car = (t.group.children as InstancedMesh[]).find(mesh => mesh.count > 0);
        if (!car) continue;
        const at = new Vector3().setFromMatrixPosition(new Matrix4().fromArray(car.instanceMatrix.array));
        // Straight up from the van, so the whole lane is as far away as the van is.
        const seen = (metres: number) => { t.update(ms, 0, undefined, new Vector3(at.x, metres, at.z), perMetre); return meshes(t).length; };
        expect(seen((van - .1) * perMetre)).toBe(1);
        expect(seen((van + .1) * perMetre)).toBe(0);
        tried++;
      }
      t.dispose();
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('draws every High body, with the electric hatch very rare', () => {
    const slots = deal('connector', 'high', 4000).filter(slot => slot.look);
    expect(new Set(slots.map(slot => slot.look!.body))).toEqual(new Set([...Object.values(HIGH_FLEET).flatMap(mix => mix!.map(([id]) => id)), 'workVan']));
    const rare = slots.filter(slot => slot.look!.body === 'electricHatch').length / slots.length;
    expect(rare).toBeGreaterThan(0);
    expect(rare).toBeLessThan(.01);
  });

  it('stays near the triangle cost of the cars it replaces on Low', () => {
    for (const name of names) for (const [id] of [...LOW_FLEETS[name].sedan, ...LOW_FLEETS[name].suv]) {
      const g = bodyGeometry(id, 'low');
      expect((g.index?.count ?? g.getAttribute('position').count) / 3, id).toBeLessThanOrEqual(392);
      g.computeBoundingBox();
      // The minivan's City form trims 7 cm of nose curve.
      expect(Math.abs(g.boundingBox!.max.z - g.boundingBox!.min.z - bodyLength(id)), id).toBeLessThan(.10);
      g.dispose();
    }
  });

  const hourly = { weekday: Array(24).fill(1), weekend: Array(24).fill(1) };
  const city = { bounds: { minX: -10, maxX: 2010, minZ: -300, maxZ: 10 }, roads: [], buildings: [], rail: [] };
  const layer = (quality: 'low' | 'high', fleet: FleetName, cap: number, seed: number, board = city) =>
    new RoadTraffic({ city: board, hourly, roadHeight: () => 0, quality, electric: 'arterial', fleet }, [course()], cap, seed, 'test');
  it.each(['low', 'high'] as const)('builds only shaped passenger and box bodies in every %s City layer', quality => {
    const lane = course(.3);
    const opts = { city, hourly, quality, roadHeight: () => 0 };
    const layers = [
      new ArterialTraffic(opts, [lane]),
      new MidtownArterialTraffic(opts, [], {
        corridors: [], heights: new Map(), bounds: city.bounds, skipped: 0, drifted: 0, hasNorth: false,
        courses: [lane],
      }),
      new ConnectorTraffic(opts, [{
        line: lane.line, roads: lane.roads, direction: 'northbound', lane: 0, share: 1,
        crossing: false, fadeStartM: 0, fadeEndM: 0,
      }]),
    ];
    const kinds = new Set(['sedan', 'suv', 'hatch', 'van', 'box']);
    const seen = new Set<string>();
    try {
      for (const layer of layers) {
        const bodies = (layer.group.children as InstancedMesh[]).filter(mesh => kinds.has(mesh.name));
        expect(bodies.length, layer.group.name).toBeGreaterThanOrEqual(3);
        for (const mesh of bodies) {
          seen.add(mesh.name);
          const id = mesh.userData.body as BodyId;
          expect(BODIES[id], `${layer.group.name}: ${mesh.name}`).toBeDefined();
          const shaped = bodyGeometry(id, quality);
          try {
            expect(mesh.geometry.getAttribute('position').array).toEqual(shaped.getAttribute('position').array);
          } finally {
            shaped.dispose();
          }
        }
      }
      expect(seen).toEqual(quality === 'high' ? kinds : new Set(['sedan', 'suv', 'box']));
    } finally {
      for (const layer of layers) layer.dispose();
    }
  });

  const meshes = (t: RoadTraffic) => (t.group.children as InstancedMesh[]).filter(mesh => mesh.count > 0);
  const electric = ['robotaxi', 'electricSuv', 'modelY'];
  const count = (t: RoadTraffic) => meshes(t).filter(mesh => electric.includes(mesh.name)).reduce((sum, mesh) => sum + mesh.count, 0);

  it.each(['low', 'high'] as const)('squeezes no electric car out of %s, near or far', quality => {
    const ms = Date.parse('2026-12-14T17:00:00-05:00');
    let after = 0;
    for (const seed of [3, 7, 11, 19]) {
      const shaped = layer(quality, 'midtown', 60, seed);
      for (const height of [100, 400, 1500]) for (let k = 0; k < 6; k++) {
        shaped.update(ms + k * 37_000, 0, undefined, new Vector3(1000, height, 0), 2315);
        after += count(shaped);
      }
      shaped.dispose();
    }
    // The former fleet, measured on these same seeded courses, drew 648 on Low and 192 on High.
    expect(after).toBeGreaterThanOrEqual(quality === 'low' ? 648 : 192);
  });

  it.each(['low', 'high'] as const)('culls an electric car on %s by its own size, not by the body it replaces', quality => {
    type Inside = { slots: (Slot & { length?: number })[]; lanes: { slots: Slot[] }[] };
    const ms = Date.parse('2026-12-14T17:00:00-05:00'), perMetre = 1000;
    const plainLength: Record<string, number> = { sedan: 4.885, suv: 4.9, hatch: 4.1, van: 5.3 };
    const tried = new Set<string>();
    const lengths = new Map<ElectricKind, number>();
    const drawnLength = (kind: ElectricKind) => {
      if (!lengths.has(kind)) {
        const box = new Box3().setFromBufferAttribute(electricTrafficGeometry(kind).getAttribute('position') as BufferAttribute);
        lengths.set(kind, box.max.z - box.min.z);
      }
      return lengths.get(kind)!;
    };
    for (let seed = 1; seed <= 30; seed++) {
      const t = layer(quality, 'midtown', 60, seed), inside = t as unknown as Inside;
      for (const slot of inside.slots.filter(s => s.look && s.variant)) {
        const { kind } = slot.variant as { kind: string }, body = slot.length!;
        const reach = Math.max(plainLength[slot.kind], drawnLength(kind as ElectricKind));
        if (reach - body < .02) continue;
        // This slot alone, first with no size limit to learn where it is.
        inside.lanes[0].slots = [slot];
        t.update(ms, 0);
        const car = (t.group.children as InstancedMesh[]).find(mesh => mesh.count > 0);
        if (!car) continue; // offstage
        const at = new Vector3().setFromMatrixPosition(new Matrix4().fromArray(car.instanceMatrix.array));
        const drawnFrom = (metres: number) => { t.update(ms, 0, undefined, new Vector3(at.x, 0, at.z + metres), perMetre); return count(t); };
        expect(drawnFrom((body + reach) / 2 * perMetre), `${kind} for ${slot.look!.body}`).toBe(1);
        expect(drawnFrom((reach + .1) * perMetre), `${kind} for ${slot.look!.body}`).toBe(0);
        tried.add(kind);
      }
      t.dispose();
    }
    expect(tried).toContain('modelY');
  });

  it('keeps a far Model Y slot on its long fallback body while an R2 has the shared mesh', () => {
    const ms = Date.parse('2026-12-14T17:00:00-05:00'), perMetre = 1000;
    let tried = 0;
    for (let seed = 1; seed <= 120 && !tried; seed++) {
      const t = layer('low', 'connector', 400, seed), inside = t as unknown as { slots: Slot[]; lanes: { slots: Slot[] }[] };
      const drawn = (slots: Slot[], eye?: Vector3) => { inside.lanes[0].slots = slots; t.update(ms, 0, undefined, eye, eye ? perMetre : 0); return meshes(t); };
      const place = (slot: Slot) => { const car = drawn([slot])[0]; return car && car.instanceMatrix.array[12]; };
      const of = (kind: string) => inside.slots.filter(slot => (slot.variant as { kind: string } | undefined)?.kind === kind);
      for (const r2 of of('electricSuv')) for (const y of of('modelY').filter(slot => slot.look?.body === 'fullSizeSuv')) {
        const a = place(r2), b = place(y);
        if (tried || a === undefined || b === undefined || Math.abs(a - b) < 600) continue;
        // The R2 is at least 600 m nearer the eye, so it stays in range at both distances.
        const from = (metres: number) => drawn([r2, y], new Vector3(b + Math.sign(a - b) * metres, 0, -200)).map(mesh => mesh.userData.body ?? mesh.name).sort();
        expect(from((4.9 + bodyLength('fullSizeSuv')) / 2 * perMetre)).toEqual(['electricSuv', 'fullSizeSuv']);
        expect(from((bodyLength('fullSizeSuv') + .1) * perMetre)).toEqual(['electricSuv']);
        tried++;
      }
      t.dispose();
    }
    expect(tried).toBe(1);
  });

  it('pays for the electric cars with any SUV body in view', () => {
    const ms = Date.parse('2026-12-14T17:00:00-05:00');
    let drawn = 0;
    // A small board, where a frame often holds an SUV but no compact one.
    const board = { bounds: { minX: 800, maxX: 1200, minZ: -300, maxZ: 10 } } as never;
    for (let seed = 1; seed <= 24; seed++) {
      const shaped = layer('high', 'midtown', 40, seed, board);
      for (let k = 0; k < 8; k++) {
        shaped.update(ms + k * 37_000, 0, undefined, new Vector3(1000, 1500, 0), 2315);
        drawn += count(shaped);
      }
      shaped.dispose();
    }
    // The former fleet drew 122 in this sample. The 3% allowance covers differences at the board edge.
    expect(drawn).toBeGreaterThanOrEqual(119);
  });

  it('folds into an SUV body the electric cars leave behind', () => {
    const ms = Date.parse('2026-12-14T17:00:00-05:00'), board = { bounds: { minX: 880, maxX: 1120, minZ: -300, maxZ: 10 } } as never;
    // Boards where the electric cars take every car of the main SUV body while another body is still drawn. They depend
    // on the electric shares: pick new ones, by breaking the fold in drawVariants, if those change.
    for (const [cap, seed, k, cars] of [[30, 93, 4, 2], [50, 22, 1, 3], [50, 6, 1, 2], [80, 42, 0, 1], [80, 46, 3, 2]]) {
      const t = layer('high', 'midtown', cap, seed, board);
      t.update(ms + k * 37_000, 0, undefined, new Vector3(1000, 1500, 0), 2315);
      expect(count(t), `${cap} ${seed}`).toBe(cars);
      t.dispose();
    }
  });

  it('keeps every slot where it was', () => {
    const plan = (t: RoadTraffic) => (t as unknown as { slots: Slot[] }).slots.map(({ kind, phase, threshold }) => ({ kind, phase, threshold }));
    for (const quality of ['low', 'high'] as const) {
      const shaped = layer(quality, 'downtown', 60, 7);
      expect(plan(shaped)).toEqual(slotsFor([course()], 60, 1, 7, quality).map(({ kind, phase, threshold }) => ({ kind, phase, threshold })));
      shaped.dispose();
    }
  });
});
