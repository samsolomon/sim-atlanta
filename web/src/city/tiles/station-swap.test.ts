import { BufferAttribute, Color, Float16BufferAttribute } from 'three';
import { afterEach, expect, it } from 'vitest';
import { dormancy, dormantColour } from '../../landscape/dormancy';
import { dusting } from '../../materials/dusting';
import { LAWN } from '../../models/landmarks/financial-center';
import { drawStation, frames, planting, sites } from './buckhead-stations';
import { collect } from './station-kit';
import { rails } from './station-rails.fixture';
import { stationLawn, stationSwap } from './station-swap';

afterEach(() => { dormancy.value = dusting.value = 0; });

const batch = () => new BufferAttribute(Uint16Array.from({ length: 60 }, (_, i) => i + 5), 1);
const from = (id: 'buckhead' | 'lenox', metres: number) => {
  const [x, y, z] = frames[id].at(0, 0, sites[id].level);
  return { x, y: y + metres, z };
};

it('hides the far form only once the near one is attached, and brings it back when it goes', () => {
  const index = batch(), whole = [...index.array], swap = stationSwap('lenox', index, 12, 24);
  const hidden = whole.map((v, i) => i >= 12 && i < 36 ? whole[12] : v), at = (m: number) => from('lenox', m);
  expect(swap.update(at(850), false)).toBe('far');
  swap.commit();                                       // too early, so ignored
  expect([...index.array]).toEqual(whole);
  expect(index.version).toBe(0);
  expect(swap.update(at(799), false)).toBe('near');    // wanted, not built yet
  swap.commit();                                       // no detail was published
  expect([...index.array]).toEqual(whole);
  expect(swap.update(at(799), true)).toBe('near');     // built, not attached yet
  expect([...index.array]).toEqual(whole);
  swap.commit();
  expect([...index.array]).toEqual(hidden);
  expect(index.updateRanges).toEqual([{ start: 12, count: 24 }]);
  expect(swap.update(at(899), true)).toBe('near');     // held between 800 and 900 m
  expect([...index.array]).toEqual(hidden);
  expect(swap.update(at(899), false)).toBe('near');    // evicted: far at once, near still wanted
  expect([...index.array]).toEqual(whole);
  swap.update(at(850), true);
  swap.commit();
  expect(swap.near).toBe(true);
  expect(swap.update(at(901), true)).toBe('far');
  expect([...index.array]).toEqual(whole);
  expect(swap.update(at(850), true)).toBe('far');
});

it('uploads only on a change, and keeps the other station and its pending upload', () => {
  const index = batch(), whole = [...index.array], a = stationSwap('buckhead', index, 0, 12), b = stationSwap('lenox', index, 12, 24);
  a.update(from('buckhead', 100), true); a.commit();
  b.update(from('lenox', 100), true); b.commit();
  expect(index.updateRanges).toEqual([{ start: 0, count: 12 }, { start: 12, count: 24 }]);
  const version = index.version;
  for (let i = 0; i < 5; i++) { a.update(from('buckhead', 100), true); a.commit(); }
  expect(index.version).toBe(version);
  a.update(from('buckhead', 100), false);
  expect([...index.array.slice(0, 12)]).toEqual(whole.slice(0, 12));
  expect(new Set(index.array.slice(12, 36)).size).toBe(1);
  expect([...index.array.slice(36)]).toEqual(whole.slice(36));
});

it('keeps the station hidden across a rail index handover and restores both index buffers', () => {
  const base = batch(), original = [...base.array];
  const swap = stationSwap('buckhead', base, 12, 24);
  swap.update(from('buckhead', 600), true);
  swap.commit();
  const collapsed = [...base.array];
  const detail = new BufferAttribute(Uint32Array.from(base.array), 1);
  swap.rebind(detail);
  expect([...base.array]).toEqual(original);
  expect([...detail.array]).toEqual(collapsed);
  swap.rebind(base);
  expect([...detail.array]).toEqual(original);
  expect([...base.array]).toEqual(collapsed);
  swap.update(from('buckhead', 850), false);
  expect([...base.array]).toEqual(original);
});

it('turns the bed over the Lenox mouth with the lawns and snow, and nothing else', () => {
  expect(planting).toBe('#' + LAWN.toString(16));
  for (const high of [false, true]) {
    const { colour, lamps } = collect(face => drawStation(face, 'lenox', rails(), 'near', high));
    const linear = new Float16BufferAttribute(3 * colour.length, 3), tint = new Color();
    colour.forEach((c, i) => { const { r, g, b } = tint.set(c); linear.setXYZ(i, r, g, b); });
    const bed = colour.flatMap((c, i) => c === planting ? [i] : []), summer = [...linear.array], turn = stationLawn(linear);
    expect(bed.length).toBe(4);
    // The night lamps repaint their own faces. None of them is planted.
    expect(lamps.some(l => bed.includes(l.first))).toBe(false);
    turn();
    expect([...linear.array]).toEqual(summer);
    for (const [day, snow] of [[1, 0], [1, 1], [0, 1]]) {
      dormancy.value = day; dusting.value = snow;
      turn();
      const now = [...linear.array], moved = new Set(now.flatMap((v, i) => v === summer[i] ? [] : [Math.floor(i / 3)]));
      expect([...moved]).toEqual(bed);
      const want = dormantColour(tint.set(planting).toArray(), day, snow);
      [linear.getX(bed[0]), linear.getY(bed[0]), linear.getZ(bed[0])].forEach((v, k) => expect(v).toBeCloseTo(want[k], 3));
    }
    const version = linear.version;
    turn();
    expect(linear.version).toBe(version);
    dormancy.value = dusting.value = 0;
    turn();
    expect([...linear.array]).toEqual(summer);
  }
});
