import { Box3, Color, Matrix4, Vector3, type BufferAttribute, type InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { Line } from '../vignette/geom';
import { LENGTH } from '../vignette/vehicles';
import { electricTrafficGeometry, type ElectricKind } from './electric-traffic';
import { RoadTraffic, slotsFor, type TrafficCourse } from './road-traffic';
import { BODIES, bodyGeometry, bodyLength, dealLooks, fleetFor, HIGH_FLEET, LOW_FLEETS, toneOf, TONES, type BodyId, type Dealt, type FleetName, type Tone } from './traffic-bodies';

const ids = Object.keys(BODIES) as BodyId[], tones = Object.keys(TONES) as Tone[];
const names = Object.keys(LOW_FLEETS) as FleetName[];
const points: [number, number][] = [[0, -200], [2000, -200]];
const course = (truckShare = .05): TrafficCourse => ({
  line: new Line(points), roads: [{ cls: 'primary', pts: points } as never], speedMps: 13, dailyFlow: 60000, truckShare,
});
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
        else if (tone === 'light') expect(luma(hex), `${id} ${key}`).toBeGreaterThan(.40);
        else expect(luma(hex), `${id} ${key}`).toBeLessThan(.37);
      }
    }
  });

  it.each(names.flatMap(name => (['low', 'high'] as const).map(quality => [name, quality] as const)))('keeps the %s %s shares at the quietest and busiest hours', (name, quality) => {
    const slots = deal(name, quality, 400);
    for (const share of [.25, .5, 1]) {
      const on = slots.filter(slot => slot.look && slot.threshold < share);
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

  it('rarely puts the same body and paint on neighbouring cars', () => {
    for (const name of names) for (const quality of ['low', 'high'] as const) {
      const slots = deal(name, quality, 400);
      let pairs = 0, same = 0;
      for (const lane of new Set(slots.map(slot => slot.lane))) {
        const row = slots.filter(slot => slot.lane === lane && slot.look).sort((a, b) => a.phase - b.phase);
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
  it('gives each Low layer two sedan and two SUV bodies, a different pair in each layer', () => {
    const pairs = names.map(name => {
      const slots = deal(name, 'low', 400).filter(slot => slot.look);
      const of = (kind: string) => [...new Set(slots.filter(slot => slot.kind === kind).map(slot => slot.look!.body))].sort();
      expect(of('sedan')).toHaveLength(2);
      expect(of('suv')).toHaveLength(2);
      return [of('sedan').join(), of('suv').join()];
    });
    expect(new Set(pairs.map(p => p[0])).size).toBe(names.length);
    expect(new Set(pairs.map(p => p[1])).size).toBe(names.length);
  });

  it('draws every High body, with the electric hatch very rare', () => {
    const slots = deal('connector', 'high', 4000).filter(slot => slot.look);
    expect(new Set(slots.map(slot => slot.look!.body))).toEqual(new Set(Object.values(HIGH_FLEET).flatMap(mix => mix!.map(([id]) => id))));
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
  const city = { bounds: { minX: -10, maxX: 2010, minZ: -300, maxZ: 10 } } as never;
  const layer = (quality: 'low' | 'high', fleet: FleetName | undefined, cap: number, seed: number, board = city) =>
    new RoadTraffic({ city: board, hourly, roadHeight: () => 0, quality, electric: 'arterial', fleet }, [course()], cap, seed, 'test');
  const meshes = (t: RoadTraffic) => (t.group.children as InstancedMesh[]).filter(mesh => mesh.count > 0);
  const electric = ['robotaxi', 'electricSuv', 'modelY'];
  const count = (t: RoadTraffic) => meshes(t).filter(mesh => electric.includes(mesh.name)).reduce((sum, mesh) => sum + mesh.count, 0);

  it.each(['low', 'high'] as const)('squeezes no electric car out of %s, near or far', quality => {
    const ms = Date.parse('2026-12-14T17:00:00-05:00');
    let before = 0, after = 0;
    for (const seed of [3, 7, 11, 19]) {
      const plain = layer(quality, undefined, 60, seed), shaped = layer(quality, 'midtown', 60, seed);
      for (const height of [100, 400, 1500]) for (let k = 0; k < 6; k++) {
        for (const t of [plain, shaped]) t.update(ms + k * 37_000, 0, undefined, new Vector3(1000, height, 0), 2315);
        before += count(plain);
        after += count(shaped);
      }
      plain.dispose();
      shaped.dispose();
    }
    expect(before).toBeGreaterThan(20);
    expect(after).toBeGreaterThanOrEqual(before * .97); // a longer body can hide a car at a lane end
  });

  it.each(['low', 'high'] as const)('culls an electric car on %s by its own size, not by the body it replaces', quality => {
    type Inside = { slots: (Slot & { length?: number })[]; lanes: { slots: Slot[] }[] };
    const ms = Date.parse('2026-12-14T17:00:00-05:00'), perMetre = 1000;
    const plainLength: Record<string, number> = { sedan: LENGTH.sedan, suv: LENGTH.suv, hatch: LENGTH.hatch };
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
        expect(from((LENGTH.suv + bodyLength('fullSizeSuv')) / 2 * perMetre)).toEqual(['electricSuv', 'fullSizeSuv']);
        expect(from((bodyLength('fullSizeSuv') + .1) * perMetre)).toEqual(['electricSuv']);
        tried++;
      }
      t.dispose();
    }
    expect(tried).toBe(1);
  });

  it('pays for the electric cars with any SUV body in view', () => {
    const ms = Date.parse('2026-12-14T17:00:00-05:00');
    let lost = 0, before = 0;
    // A small board, where a frame often holds an SUV but no compact one.
    const board = { bounds: { minX: 800, maxX: 1200, minZ: -300, maxZ: 10 } } as never;
    for (let seed = 1; seed <= 24; seed++) {
      const plain = layer('high', undefined, 40, seed, board), shaped = layer('high', 'midtown', 40, seed, board);
      for (let k = 0; k < 8; k++) {
        for (const t of [plain, shaped]) t.update(ms + k * 37_000, 0, undefined, new Vector3(1000, 1500, 0), 2315);
        before += count(plain);
        lost += Math.max(0, count(plain) - count(shaped));
      }
      plain.dispose();
      shaped.dispose();
    }
    expect(before).toBeGreaterThan(50);
    expect(lost / before).toBeLessThanOrEqual(.03);
  });

  it('folds into an SUV body the electric cars leave behind', () => {
    const ms = Date.parse('2026-12-14T17:00:00-05:00'), board = { bounds: { minX: 880, maxX: 1120, minZ: -300, maxZ: 10 } } as never;
    // Boards where R2 takes every car of the main SUV body while another body is still drawn.
    for (const [cap, seed, k, cars] of [[30, 93, 4, 2], [50, 89, 0, 2], [80, 37, 9, 2], [80, 42, 0, 1], [80, 46, 3, 2]]) {
      const t = layer('high', 'midtown', cap, seed, board);
      t.update(ms + k * 37_000, 0, undefined, new Vector3(1000, 1500, 0), 2315);
      expect(count(t), `${cap} ${seed}`).toBe(cars);
      t.dispose();
    }
  });

  it('keeps every slot where it was', () => {
    const plan = (t: RoadTraffic) => (t as unknown as { slots: Slot[] }).slots.map(({ kind, phase, threshold }) => ({ kind, phase, threshold }));
    for (const quality of ['low', 'high'] as const) {
      const plain = layer(quality, undefined, 60, 7), shaped = layer(quality, 'downtown', 60, 7);
      expect(plan(shaped)).toEqual(plan(plain));
      plain.dispose();
      shaped.dispose();
    }
  });
});
