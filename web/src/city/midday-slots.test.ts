import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { ELECTRIC_HATCH_PAINTS } from '../vignette/road-electric-hatch';
import { ELECTRIC_SUV_PAINTS } from '../vignette/road-electric-suv';
import recorded from './fixtures/midday-slots.json';
import { dressSlots, type TrafficCourse } from './road-traffic';
import type { FleetName } from './traffic-bodies';

type Row = [kind: string, lane: number, phase: number, threshold: number, zone: number, onRoad: number];
const times = [0, 1, 2, 3, 4, 5, 6];
/** The areas mounted as the page opens, and the full board. */
const boards = ['opening', 'full'] as const;
const layers = ['downtown', 'midtown', 'connector'] as const;

/** The slots City really has, each given its car and paint by City's own setup. */
function traffic(board: typeof boards[number], quality: 'low' | 'high') {
  return layers.flatMap((layer: FleetName) => {
    const rows = recorded[board][quality][layer] as Row[], lanes = new Map(rows.map(([, lane]) => [lane, {} as TrafficCourse]));
    const slots = rows.map(([kind, lane, phase, threshold, , onRoad]) => ({ kind, lane: lanes.get(lane)!, phase, threshold, onRoad, layer,
      color: new Color() } as Parameters<typeof dressSlots>[0][number] & { onRoad: number; layer: FleetName }));
    dressSlots(slots, { quality, fleet: layer, electric: layer === 'connector' ? 'freeway' : 'arterial' },
      new Set(rows.filter(([, , , , zone]) => zone).map(([, lane]) => lanes.get(lane)!)));
    return slots;
  });
}
const at = (slots: { onRoad: number }[], time: number) => slots.filter(s => s.onRoad >> time & 1).length;
const mean = (slots: { onRoad: number }[]) => times.reduce((sum, t) => sum + at(slots, t), 0) / times.length;

// These count the slots given each car, not the cars drawn. Each slot was recorded with no other traffic, so its place is
// on a road, but City leaves out a car that would overlap another (rare here). High also shows an ordinary SUV in an R2's
// slot when it cannot free a draw. docs/city-traffic-cars.md has how many are drawn.
describe.each(boards)('electric cars assigned on City’s real midday slots, %s board', board => {
  for (const [quality, least, low, high] of [['low', 2, 3, 5], ['high', 3, 5.5, 8.5]] as const) it(`assigns R2s to slots on the road in every area on ${quality}`, () => {
    const r2 = traffic(board, quality).filter(s => s.variant?.kind === 'electricSuv');
    for (const time of times) expect(at(r2, time), `sample ${time}`).toBeGreaterThanOrEqual(least);
    expect(mean(r2)).toBeGreaterThanOrEqual(low);
    expect(mean(r2)).toBeLessThanOrEqual(high);
    for (const layer of layers) expect(mean(r2.filter(s => s.layer === layer)), layer).toBeGreaterThan(.8);
    // Canyon Red is there, and rare.
    const red = r2.filter(s => s.variant!.color!.equals(new Color(ELECTRIC_SUV_PAINTS.red.hex)));
    expect(red).toHaveLength(1);
    expect(mean(red)).toBeGreaterThan(0);
  });

  it('assigns some Model Ys, and one Canyon Red electric hatch on the Connector all through midday', () => {
    const high = traffic(board, 'high'), hatches = high.filter(s => s.look?.body === 'electricHatch' && !s.variant);
    for (const slots of [high, traffic(board, 'low')]) expect(mean(slots.filter(s => s.variant?.kind === 'modelY'))).toBeGreaterThan(0);
    for (const layer of layers) expect(hatches.filter(s => s.layer === layer), layer).toHaveLength(1);
    const red = hatches.filter(s => s.look!.hex === ELECTRIC_HATCH_PAINTS.red.hex);
    expect(red.map(s => s.layer)).toEqual(['connector']);
    for (const time of times) expect(at(red, time)).toBe(1);
  });
});
