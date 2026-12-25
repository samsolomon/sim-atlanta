import { describe, expect, it } from 'vitest';
import { cq400Geometry, LINE_COLORS } from '../../src/vignette/cq400';
import { CAR, sweep } from './canterbury-clearance';
import { drawCanterbury, railLine } from './canterbury-track';

/** ESTIMATED. Least height left between a car roof and anything over it. The survey is good to
 * about 10 cm, so a gap has to be well past that to count. */
const LEAST = .9;

function check(girder: number, low = true) {
  const { builder, ways } = drawCanterbury(low, { girder });
  const geometry = builder.geometry();
  return ways.map(way => {
    const rails = railLine(way);
    const length = rails.reduce((s, p, i) => i ? s + Math.hypot(...p.map((v, k) => v - rails[i - 1][k])) : 0, 0);
    // Both directions: the bogies are not centred, so the overhang differs end for end.
    const runs = ([1, -1] as const).map(d => sweep(rails, length, d, geometry));
    return { name: way.name, above: Math.min(...runs.map(r => r.above)), hits: runs.flatMap(r => r.hits) };
  });
}
const gold = (rows: ReturnType<typeof check>) => rows.filter(r => r.name.startsWith('north'));

describe('Canterbury clearance, one railway over another', () => {
  it('sweeps a box no smaller than the drawn CQ400', () => {
    for (const cab of [true, false]) {
      const car = cq400Geometry({ cab, u0: 0, u1: .25 }, LINE_COLORS.gold);
      car.computeBoundingBox();
      const { min, max } = car.boundingBox!;
      expect(max.y).toBeLessThanOrEqual(CAR.top);
      expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(CAR.half);
      expect(Math.max(-min.z, max.z)).toBeLessThanOrEqual(CAR.reach);
    }
  });

  it.each([true, false])('lets a car through on all four tracks, both ways, low=%s', low => {
    const rows = check(1.45, low);
    for (const r of rows) expect(r.hits, r.name).toEqual([]);
    for (const r of gold(rows)) {
      expect(r.above, r.name).toBeGreaterThan(LEAST);
      expect(r.above, r.name).toBeLessThan(1.4);
    }
  });

  it('fails with the deepest City girder, 2.75 m from bed to underside', () => {
    for (const r of gold(check(2.75))) expect(Math.min(r.above, r.hits.length ? -1 : Infinity), r.name).toBeLessThan(LEAST);
    expect(gold(check(2.75)).flatMap(r => r.hits).length).toBeGreaterThan(0);
  });
});
