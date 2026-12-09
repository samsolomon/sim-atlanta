import { describe, expect, it } from 'vitest';
import s9 from '../../../pipeline/prototypes/square-board/east-s9/context.json';
import s10 from '../../../pipeline/prototypes/square-board/east-s10/context.json';
import rail from './fixtures/hulsey-rail.json';
import { hulseyServiceWay } from './hulsey-yard';
import type { VRoad } from '../vignette/world';

describe('Hulsey Yard source alignment', () => {
  it('keeps the ground texture on the same cross-row seams as both physical mains and the MARTA pair', () => {
    for (const id of [144595771, 539939093, 905879530, 905879533]) {
      const s9 = rail['east-s9'].find(r => r.id === `osm:way:${id}`)!;
      const s10 = rail['east-s10'].find(r => r.id === s9.id)!;
      const end = s9.pts.find(([, z]) => z === 280);
      expect(end).toBeDefined();
      expect(s10.pts).toContainEqual(end);
    }
    const mainEnds = rail['east-s9'].filter(r => [144595771, 539939093].some(id => r.id === `osm:way:${id}`))
      .map(r => r.pts.at(-1));
    expect(mainEnds[0]).not.toEqual(mainEnds[1]);
  });

  it('retints only the yard access lanes, including the seam cut and excluding adjacent driveways', () => {
    expect((s9.roads as VRoad[]).filter(hulseyServiceWay)).toHaveLength(4);
    expect((s10.roads as VRoad[]).filter(hulseyServiceWay)).toHaveLength(1);
  });
});
