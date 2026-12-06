import { describe, expect, it } from 'vitest';
import { SEAM_REACH_M, seamRoads } from './east-seam';
import { spanClip } from './square-mosaic';

const run = (xs: number[]) => ({ cls: 'service', sub: null, name: null, bridge: false, tunnel: false, pts: xs.map(x => [x, 0] as [number, number]) });

describe('seamRoads', () => {
  it('keeps the runs that reach the edge from either side and drops the rest', () => {
    const near = [run([1700, 1800]), run([1800, 1900]), run([1797, 1798])];
    const far = [run([1000, 1700]), run([1900, 2500])];
    expect(seamRoads([...near, ...far], 1800)).toEqual(near);
    expect(SEAM_REACH_M).toBeGreaterThan(0);
  });
});

describe('spanClip', () => {
  const south = { minX: -1000, maxX: 1800, minZ: -2500, maxZ: -1700 };
  const central = { minX: -1000, maxX: 1800, minZ: -3300, maxZ: -2500 };
  const east = { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1700 };

  it('opens the east row\'s parent and leaves the row above cut at x 1800', () => {
    const rects = [south, central, east];
    expect(spanClip(south, rects).maxX).toBe(3500);
    expect(spanClip(central, rects).maxX).toBe(1800);
    expect(spanClip(east, rects)).toEqual({ minX: -1000, maxX: 3500, minZ: -2500, maxZ: -1700 });
    expect(spanClip(central, rects)).toMatchObject({ minZ: -3300, maxZ: -1700 });
  });

  it('closes the parent again once the east row unmounts', () => {
    expect(spanClip(south, [south, central]).maxX).toBe(1800);
  });
});
