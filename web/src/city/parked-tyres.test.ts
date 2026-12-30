import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { outlineOf } from './parked-forms';
import { lightShapes, parkedMatrix, settle, standIn } from './parked-cars';
import { lotGround, TYRE_OFF_M, tyreOff } from './parked-tyres';

type Ground = (x: number, z: number) => number;
/** Flat ground that falls away past a line: `away` degrees round from the car's right, `from` metres out, `fall` metres down per metre. */
const bank = (away: number, from: number, fall: number): Ground => (x, z) => {
  const a = away * Math.PI / 180;
  return -fall * Math.max(0, x * Math.cos(a) + z * Math.sin(a) - from);
};
const stood = (ground: Ground, body: ReturnType<typeof lightShapes>[number] = 'pickup') =>
  standIn(settle({ x: 0, y: 0, z: 0, dx: 0, dz: 1, depth: 5.5 }, ground)!, 3, 1000, body);
/** The probe before this one: one point a tyre, on the middle of its track at the far end of the car. */
const onePoint = (c: ReturnType<typeof stood>, ground: Ground) => {
  const { wheel } = outlineOf(c.body)!, stands = parkedMatrix(c);
  return Math.max(...[wheel.front + wheel.r / 2, wheel.rear - wheel.r / 2].flatMap(z => [-wheel.x, wheel.x].map(x => {
    const p = new Vector3(x, 0, z).applyMatrix4(stands);
    return Math.abs(p.y - ground(p.x, p.z));
  })));
};

describe('tyres on the ground', () => {
  it.each([[15, 1.4, 1], [165, 1.2, 1], [165, 1.1, .7], [0, .9, .7]])('catches an F-150 whose tyre hangs over a bank (%s°, %s m, fall %s)', (...edge) => {
    const ground = bank(...edge), car = stood(ground);
    expect(onePoint(car, ground)).toBeLessThan(TYRE_OFF_M);
    expect(tyreOff(car, ground).off).toBeGreaterThan(.14);
  });
  it('finds the worst point of a patch wherever the bank starts', () => {
    const { wheel, width } = outlineOf('pickup')!, half = width + .012 - wheel.x;
    for (let away = 0; away < 180; away += 30) for (let from = -2; from <= 2; from += .25) {
      const ground = bank(away, from, .3);
      if (!settle({ x: 0, y: 0, z: 0, dx: 0, dz: 1, depth: 5.5 }, ground)) continue;
      const car = stood(ground), stands = parkedMatrix(car);
      let worst = 0;
      for (const side of [-1, 1]) for (const axle of [wheel.front, wheel.rear]) for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
        const p = new Vector3(side * (wheel.x + i / 10 * half), 0, axle + j / 10 * wheel.r / 2).applyMatrix4(stands);
        worst = Math.max(worst, Math.abs(p.y - ground(p.x, p.z)));
      }
      expect(Math.abs(tyreOff(car, ground).off)).toBeGreaterThan(worst - .005);
    }
  });
  it('reads a plain slope as no gap, and a raised or sunk car by its height, for every body', () => {
    const slope: Ground = (x, z) => .04 * x - .06 * z;
    for (const id of lightShapes()) {
      const car = stood(slope, id);
      expect(Math.abs(tyreOff(car, slope).off)).toBeLessThan(.005);
      expect(tyreOff({ ...car, y: car.y + .1 }, slope).off).toBeCloseTo(.1, 2);
      expect(tyreOff({ ...car, y: car.y - .1 }, slope).off).toBeCloseTo(-.1, 2);
    }
  });
  it('refuses a car 9 cm above the drawn ground, on the ground the layout script checks with', () => {
    // The ground's frame stands 100 m east of the cars', as the mall's stands apart from City's.
    const drawn: Ground = x => .02 * (x - 100), { placed, off, stands } = lotGround(drawn, (x, z) => ({ x: x + 100, z }));
    const stall = settle({ x: 100, y: 0, z: 0, dx: 0, dz: 1, depth: 5.5 }, placed)!, car = standIn({ ...stall, x: 0 }, 3, 1000, 'pickup');
    // Placed, it already floats by the 2 cm lift. Another 7 makes 9, which read from the placed ground would pass as 7.
    expect(stands({ ...car, y: car.y + .07 })).toBe(false);
    expect(stands({ ...car, y: car.y + .05 })).toBe(true);
    expect(off(car)).toBeCloseTo(.02, 2);
  });
});
