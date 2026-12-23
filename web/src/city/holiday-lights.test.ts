import { afterEach, describe, expect, it } from 'vitest';
import { seasonChoice } from '../landscape/season';
import { farHolidayLights } from '../materials/facade';
import { Builder } from '../vignette/geom';
import { holiday, holidayHouses, inHolidayWindow, inOakland, obstacles, pineSpiral, roofLights, setHoliday, showHoliday } from './holiday-lights';

afterEach(() => { seasonChoice.value = null; showHoliday(false); });

describe('holiday window', () => {
  const on = (month: number, day: number) => inHolidayWindow({ month, day });
  it('runs from 27 November to 6 January, over the new year', () => {
    expect([on(11, 26), on(11, 27), on(12, 14), on(12, 31), on(1, 1), on(1, 6), on(1, 7), on(7, 14)])
      .toEqual([false, true, true, true, true, true, false, false]);
  });
  it('follows the date in Auto and a picked Winter, and is off for other seasons', () => {
    for (const [pick, month, want] of [[null, 12, true], [null, 7, false], ['winter', 12, true], ['winter', 7, false], ['spring', 12, false], ['summer', 12, false], ['autumn', 12, false]] as const) {
      seasonChoice.value = pick;
      setHoliday({ month, day: 14 });
      expect(holiday.on, `${pick} in month ${month}`).toBe(want);
      expect(farHolidayLights.value).toBe(Number(want));
    }
  });
});

it('adds a roof point without adding near decorations or lighting Oakland', () => {
  setHoliday({ month: 12, day: 22 });
  type Site = Parameters<typeof holidayHouses>[1];
  const buildings = [{ id: 'h3' }, { id: 'h0' }] as Site['buildings'];
  const finish = { wall: '#ddd', roof: '#444' };
  // h3 has a seeded draw between the near and far shares. A roof needs no mapped street frontage.
  const planFor = (id: string) => ({
    id, style: 'craftsman', front: null, centre: id === 'h3' ? [6, 4] : [1800, 600],
  }) as Parameters<typeof roofLights>[0];
  const homes = { finishFor: () => finish, planFor, isHouse: () => true };
  const festive = holidayHouses(homes, { buildings, roads: [], ground: () => 0, trees: () => [] });
  expect(festive.finish(buildings[0])).toBe(finish);
  expect(festive.farFinish(buildings[0], finish)?.farHolidayPoint).toBe(true);
  expect(festive.farFinish(buildings[1], finish)).toBe(finish);
});

describe('where yard items stand', () => {
  const road = (cls: string, z: number, name: string | null = null) => ({ cls, name, bridge: false, tunnel: false, pts: [[0, z], [100, z]] as [number, number][] });
  const site = {
    buildings: [{ id: 'a', rings: [[[10, 10], [20, 10], [20, 20], [10, 20]]] }],
    roads: [road('residential', 60), road('footway', 80), road('cycleway', 130, 'BeltLine Eastside Trail')],
    trees: () => [{ x: 50, y: 0, z: 30, s: 1, c: .5 }],
  } as unknown as Parameters<typeof obstacles>[0];
  const keep = obstacles(site);
  it('keeps off buildings, streets, walks, trunks and the trail strip', () => {
    expect(keep.clear(40, 40, 1)).toBe(true);
    expect(keep.clear(15, 15, 1)).toBe(false);
    expect(keep.clear(40, 57, 1)).toBe(false);
    expect(keep.clear(40, 80.5, 1)).toBe(false);
    expect(keep.clear(50, 31, 1)).toBe(false);
    // 14 m from the trail's centre line: inside the strip that stays clear.
    expect(keep.clear(40, 116, 1)).toBe(false);
    // A trunk outside the strip can still put the first coil inside it.
    expect(keep.spiralClear({ x: 40, z: 114, s: 1 })).toBe(false);
    expect(keep.spiralClear({ x: 40, z: 113, s: 1 })).toBe(true);
  });
  it('sees a big tree in the next grid cell', () => {
    // 5.6 m from a scale 4.5 tree whose crown reaches 6.75 m, across a 24 m cell edge.
    const big = obstacles({ ...site, trees: () => [{ x: 24.1, y: 0, z: 30, s: 4.5, c: .5 }] } as unknown as Parameters<typeof obstacles>[0]);
    expect(big.clear(18.5, 30, 1)).toBe(false);
  });
  it('never decorates Oakland Cemetery', () => {
    expect(inOakland(1800, 600)).toBe(true);
    expect(keep.clear(1800, 600, 1)).toBe(false);
  });
});

describe('thinned strings', () => {
  it('keeps the compact Low yard and lights every standing fir with chips', () => {
    setHoliday({ month: 12, day: 14 });
    const outer: [number, number][] = [[0, 0], [12, 0], [12, 8], [0, 8]];
    // h0 is seeded to get roof lights and a yard tree.
    const plan = {
      id: 'h0', shape: 'hipped', style: 'craftsman', concave: false, overhang: .4, rise: 2,
      half: 4, long: 6, centre: [6, 4], u: [1, 0], front: outer.slice(0, 2), wind: 1, doors: [0], doorS: 0,
    } as Parameters<typeof roofLights>[0];
    type Site = Parameters<typeof holidayHouses>[1];
    const building = { id: plan.id, rings: [outer] } as Site['buildings'][number];
    const homes = { finishFor: () => ({ wall: '#ddd', roof: '#444', dressRoof() {} }), planFor: () => plan, isHouse: () => true };
    const pine = { x: 18, y: 0, z: 7, s: 1, c: .1 };
    const site = { buildings: [building], roads: [], ground: () => 0 };
    const festive = holidayHouses(homes, { ...site, thin: true, trees: () => [] });
    const finish = festive.farFinish(building, homes.finishFor());
    expect(finish?.farHolidayPoint).toBe(true);
    expect(festive.nearLights(6, 4)).toBe(true);
    expect(festive.nearLights(100, 4)).toBe(false);
    const draw = (thin: boolean, trees: Site['trees'], housePlan = plan) => {
      const glow = new Builder(), solid = new Builder();
      const festive = holidayHouses({ ...homes, planFor: () => housePlan }, { ...site, thin, trees });
      const finish = (thin ? festive.tileFinish() : festive.finish)(building)!;
      finish.drawSigns!(glow, outer, 6);
      finish.dressRoof!(solid, outer, 6, new Builder(), new Builder());
      return { glow, solid };
    };
    const roof = new Builder();
    roofLights(plan, roof, outer, 6, true);
    const second = { ...pine, x: -6 };
    const low = draw(true, () => [pine, second]), lowWithoutFir = draw(true, () => []);
    expect(low.solid.pos.length).toBeGreaterThan(0);
    expect(low.glow.pos.slice(0, lowWithoutFir.glow.pos.length)).toEqual(lowWithoutFir.glow.pos);
    const firstChipSpiral = new Builder(), secondChipSpiral = new Builder();
    pineSpiral(pine, firstChipSpiral, true);
    pineSpiral(second, secondChipSpiral, true);
    expect(firstChipSpiral.pos.length / 9).toBeGreaterThan(12);
    expect(low.glow.pos.slice(lowWithoutFir.glow.pos.length)).toEqual([...firstChipSpiral.pos, ...secondChipSpiral.pos]);
    expect(lowWithoutFir.glow.pos.length + low.solid.pos.length).toBeLessThanOrEqual(roof.pos.length);

    const firOnly = draw(true, () => [pine], { ...plan, front: null });
    const sparseRoof = new Builder();
    roofLights(plan, sparseRoof, outer, 6, true, true);
    expect(firOnly.solid.pos).toHaveLength(0);
    expect(firOnly.glow.pos).toEqual([...sparseRoof.pos, ...firstChipSpiral.pos]);

    const high = draw(false, () => [pine]), highWithoutFir = draw(false, () => []);
    const fir = new Builder();
    pineSpiral(pine, fir);
    expect(firstChipSpiral.pos.length * 2).toBe(fir.pos.length);
    expect(high.solid.pos.length).toBeGreaterThan(0);
    expect(high.glow.pos.slice(highWithoutFir.glow.pos.length)).toEqual(fir.pos);
  });

  it('take under half the vertices of the full ones', () => {
    const p = { id: 'h', shape: 'hipped', concave: false, overhang: .4, rise: 2, half: 4, long: 6, centre: [6, 4], u: [1, 0] } as unknown as Parameters<typeof roofLights>[0];
    const outer: [number, number][] = [[0, 0], [12, 0], [12, 8], [0, 8]];
    for (let i = 0; i < 20; i++) {
      const full = new Builder(), thin = new Builder(), house = { ...p, id: `h${i}` };
      roofLights(house, full, outer, 6);
      roofLights(house, thin, outer, 6, true);
      expect(thin.pos.length).toBeGreaterThan(0);
      expect(thin.pos.length).toBeLessThan(full.pos.length * .65);
    }
  });
});

describe('fir lights', () => {
  it('lie just outside the cone tiers and never on the trunk', () => {
    const t = { x: 0, y: 0, z: 0, s: 1, c: .1 }, lit = new Builder();
    pineSpiral(t, lit);
    expect(lit.pos.length).toBeGreaterThan(0);
    for (let i = 0; i < lit.pos.length; i += 3) {
      expect(lit.pos[i + 1]).toBeGreaterThan(2.3);
      expect(Math.hypot(lit.pos[i], lit.pos[i + 2])).toBeLessThan(2);
      // Outside the crown too: the four tiers of this 1 m scale pine, less a bulb's own size.
      const cone = Math.max(0, ...[0, 1, 2, 3].map(k => {
        const y = 2.6 + k * 1.05, h = 1.6 * (1.5 - k / 3 * .4), at = lit.pos[i + 1];
        return at >= y && at <= y + h ? (1.55 - k / 3 * 1.05) * (1 - (at - y) / h) : 0;
      }));
      expect(Math.hypot(lit.pos[i], lit.pos[i + 2])).toBeGreaterThan(cone - .2);
    }
  });
});
