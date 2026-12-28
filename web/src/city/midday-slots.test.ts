import { describe, expect, it } from 'vitest';
import { ELECTRIC_HATCH_PAINTS } from '../vignette/road-electric-hatch';
import { ELECTRIC_SUV_PAINTS } from '../vignette/road-electric-suv';
import recorded from './fixtures/midday-slots.json';
import { electricColor, electricKind } from './road-traffic';
import { dealLooks, FIRST_PAINT, fleetFor, type Dealt, type FleetName } from './traffic-bodies';

type Row = [kind: string, lane: number, phase: number, threshold: number, zone: number, onRoad: number];
const times = [0, 1, 2, 3, 4, 5, 6];
const layers = ['downtown', 'midtown', 'connector'] as const;

/** The slots City really has, with the car each one gets now. */
function traffic(quality: 'low' | 'high') {
  return layers.flatMap(layer => {
    const slots = (recorded[quality][layer] as Row[]).map(([kind, lane, phase, threshold, zone, onRoad]) => {
      const electric = electricKind(kind as Parameters<typeof electricKind>[0], phase, zone === 1);
      return { kind, lane, phase, threshold, onRoad, layer: layer as FleetName, electric, variant: electric,
        hex: electric === 'electricSuv' ? electricColor(electric, phase, 0) : undefined } as Dealt<number> & {
        onRoad: number; layer: FleetName; electric: typeof electric; hex?: string };
    });
    dealLooks(slots, fleetFor(layer, quality), FIRST_PAINT[layer]);
    return slots;
  });
}
const at = (slots: { onRoad: number }[], time: number) => slots.filter(s => s.onRoad >> time & 1).length;
const mean = (slots: { onRoad: number }[]) => times.reduce((sum, t) => sum + at(slots, t), 0) / times.length;

describe('electric cars on City’s real midday slots', () => {
  for (const [quality, least, low, high] of [['low', 2, 3, 5], ['high', 4, 6, 8]] as const) it(`puts R2s on the road in every area on ${quality}`, () => {
    const r2 = traffic(quality).filter(s => s.electric === 'electricSuv');
    for (const time of times) expect(at(r2, time), `sample ${time}`).toBeGreaterThanOrEqual(least);
    expect(mean(r2)).toBeGreaterThanOrEqual(low);
    expect(mean(r2)).toBeLessThanOrEqual(high);
    for (const layer of layers) expect(mean(r2.filter(s => s.layer === layer)), layer).toBeGreaterThan(.9);
    // Canyon Red is there, and rare.
    const red = r2.filter(s => s.hex === ELECTRIC_SUV_PAINTS.red.hex);
    expect(red).toHaveLength(1);
    expect(mean(red)).toBeGreaterThan(0);
  });

  it('keeps some Model Ys, and one Canyon Red electric hatch on the Connector all through midday', () => {
    const high = traffic('high'), hatches = high.filter(s => s.look?.body === 'electricHatch' && !s.electric);
    for (const slots of [high, traffic('low')]) expect(mean(slots.filter(s => s.electric === 'modelY'))).toBeGreaterThan(0);
    for (const layer of layers) expect(hatches.filter(s => s.layer === layer), layer).toHaveLength(1);
    const red = hatches.filter(s => s.look!.hex === ELECTRIC_HATCH_PAINTS.red.hex);
    expect(red.map(s => s.layer)).toEqual(['connector']);
    for (const time of times) expect(at(red, time)).toBe(1);
  });
});
