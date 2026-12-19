import { expect, it } from 'vitest';
import type { P2 } from '../vignette/geom';
import { southSeamPaint } from './south-seam-paint';
import type { TerrainCity } from './transport-data';

it('keeps the asphalt and sidewalk caps behind the board edge on an oblique crossing', () => {
  const road = (pts: P2[]) => ({ cls: 'secondary', name: 'MLK Drive', bridge: false, tunnel: false, pts });
  const north = {
    bounds: { minX: -1000, maxX: 1000, minZ: -1300, maxZ: 700 },
    roads: [road([[741.81, 676.34], [858.7, 716.34]])],
    ground: [{ kind: 'meadow', name: 'Memorial Drive Greenway', sub: null,
      rings: [[[727, 684], [815, 711], [726, 763]]] as P2[][] }],
  };
  const shore: P2 = [810.95, 700];
  const continued = road([shore, [858.7, 716.34]]);
  const unrelated = road([[860, 700], [905, 715]]);
  const bridge = { ...continued, bridge: true };
  const south: TerrainCity = {
    bounds: { minX: -1000, maxX: 1800, minZ: 700, maxZ: 1100 }, buildings: [], rail: [],
    roads: [continued, { ...continued, pts: continued.pts.slice().reverse() }, unrelated, bridge],
  };
  const result = southSeamPaint(south, north);
  const [head, end, other, deck] = result.roads;
  expect(head.pts[0][0]).toBeCloseTo(786.11, 2);
  expect(head.pts[0][1]).toBeLessThan(692);
  expect(head.pts.slice(1)).toEqual(continued.pts);
  expect(end.pts).toEqual(head.pts.slice().reverse());
  expect(other).toBe(unrelated);
  expect(deck).toBe(bridge);
  expect(result.ground).toEqual(north.ground);
  const repainted = southSeamPaint({ ...south, ground: result.ground }, north);
  expect(repainted.ground).toBe(result.ground);
});
