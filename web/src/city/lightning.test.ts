import { describe, expect, it } from 'vitest';
import { createLightning, MIN_GAP_S } from './lightning';

/** A seeded generator, so a failure repeats. */
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Times (s) at which a pulse starts, over `seconds` of storm at `fps`. */
function pulses(seconds: number, fps: number, seed: number, storm = (_t: number) => true) {
  const step = createLightning(seeded(seed));
  const at: number[] = [];
  let last = 0;
  for (let i = 0; i < seconds * fps; i++) {
    const t = i / fps, { level } = step(1 / fps, storm(t));
    if (level > last + 0.2) at.push(t);
    last = level;
  }
  return at;
}

const mostInOneSecond = (at: number[]) => Math.max(...at.map((t) => at.filter((u) => u >= t && u < t + 1).length));

describe('lightning', () => {
  it('never pulses more than twice in any second, over hours of storm', () => {
    for (const [fps, seed] of [[60, 1], [30, 7], [120, 99]]) {
      const at = pulses(3600, fps, seed);
      expect(at.length).toBeGreaterThan(200);
      expect(mostInOneSecond(at)).toBe(2);
    }
  });
  it('keeps flashes 8 to 20 s apart', () => {
    const at = pulses(3600, 60, 3);
    const flashes = at.filter((t, i) => i === 0 || t - at[i - 1] > 1);
    const gaps = flashes.slice(1).map((t, i) => t - flashes[i]);
    expect(Math.min(...gaps)).toBeGreaterThan(MIN_GAP_S - 0.1);
    expect(Math.max(...gaps)).toBeLessThan(20.1);
  });
  it('cannot be hurried by switching the storm off and on', () => {
    const at = pulses(600, 60, 5, (t) => Math.floor(t * 2) % 2 === 0);
    const flashes = at.filter((t, i) => i === 0 || t - at[i - 1] > 1);
    expect(Math.min(...flashes.slice(1).map((t, i) => t - flashes[i]))).toBeGreaterThan(MIN_GAP_S);
  });
  it('is dark without a storm, and takes a long frame as a short one', () => {
    const step = createLightning(seeded(2));
    for (let i = 0; i < 100; i++) expect(step(1, false).level).toBe(0);
    let flashed = 0;
    for (let i = 0; i < 20; i++) flashed = Math.max(flashed, step(60, true).strike);
    expect(flashed).toBeLessThanOrEqual(1);
  });
});
