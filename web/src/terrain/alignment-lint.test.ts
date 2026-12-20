import { describe, expect, it } from 'vitest';
import { alignmentKinks } from './alignment-lint';
import { fitHulseyApproach, hulseyGuidewayJoin, hulseyGuidewayPoint } from '../city/hulsey-guideway-join';
import fixture from '../city/fixtures/hulsey-rail.json';
import { MARTA_TRACK_OFFSET } from '../vignette/world';
import type { P2 } from '../vignette/geom';

describe('short lateral offsets', () => {
  it('reads through a named clip in either direction and applies the kind threshold', () => {
    const pts: P2[] = [[-50, 0], [0, 0], [8, 1.8], [50, 1.8]];
    const runs = [pts.slice(0, 3), pts.slice(2).reverse()];
    const scan = (kind: 'rail' | 'road', segments: P2[][]) => alignmentKinks(segments.map(pts => ({ kind, name: 'way', pts })));
    expect(scan('rail', runs)).toHaveLength(1);
    expect(scan('rail', runs).at(0)?.offsetM).toBeGreaterThan(1);
    expect(scan('road', runs)).toEqual([]);
    expect(scan('rail', [pts.slice(0, 3)])).toEqual([]);
    expect(scan('road', [pts.map(([x, z]) => [x, z * 3])])).toHaveLength(1);
  });

  it.each([1, -1])('removes the mapped King handoff jog for direction %i', sign => {
    const id = sign === 1 ? 'osm:way:905879530' : 'osm:way:905879533';
    const source = fixture['east-s10'].find(run => run.id === id)!.pts as P2[];
    const points = sign === 1 ? source : source.slice().reverse();
    const offset = sign * MARTA_TRACK_OFFSET;
    const join = hulseyGuidewayPoint(offset);
    const tangent = hulseyGuidewayJoin.skew! / hulseyGuidewayJoin.across;
    const king: P2 = [join[0] - 45, join[1] + 45 * tangent];
    const fitted = fitHulseyApproach(points, offset);
    expect(fitted[0]).toEqual(join);
    expect(fitted.at(-1)).toEqual(points.at(-1));
    const kink = (pts: P2[]) => alignmentKinks([{ kind: 'rail', pts }]);
    expect(kink([king, join, ...points])).toHaveLength(1);
    expect(kink([king, ...fitted])).toEqual([]);
    for (let i = 1; i + 1 < fitted.length; i++) {
      const [a, b, c] = fitted.slice(i - 1, i + 2);
      const ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const bc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const ca = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const twiceArea = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
      expect((2 * twiceArea) / (ab * bc * ca)).toBeLessThan(1 / 300);
    }
  });
});
