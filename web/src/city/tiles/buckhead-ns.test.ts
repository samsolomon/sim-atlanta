import { expect, it } from 'vitest';
import { Builder } from '../../vignette/geom';
import { RAISED_TRACK_FINISH, TRACK_RAIL_LIFT } from '../../terrain/track-bed';
import { trackJoinPoint } from '../../terrain/track-join';
import { buckheadNsTracks, drawBuckheadNs, nsGirderDepth } from './buckhead-ns';

it.each(['low', 'high'] as const)('joins both NS spans to four tied approaches on %s', form => {
  const quads: { points: number[][]; colour: string }[] = [];
  const builder = new Builder();
  builder.quad = (a, b, c, d, colour) => { quads.push({ points: [a, b, c, d], colour: String(colour) }); };
  drawBuckheadNs(builder, form, () => 278.5 - 323.8, () => false);
  const ties = quads.filter(q => q.colour === RAISED_TRACK_FINISH.sleeper);
  for (const { line, joins, approaches } of buckheadNsTracks()) {
    for (const [i, join] of joins.entries()) {
      const p = line.at(i === 0 ? 0 : line.length);
      expect(join.at).toEqual([p.x, p.z]);
      expect(ties.some(q => q.points.every(([, , z]) => (z - p.z) * (approaches[i].outer[1] - p.z) > 0 &&
        Math.abs(z - p.z) < 5))).toBe(true);
      for (const offset of [-.7925, -.6425, .6425, .7925]) {
        const [x, z] = trackJoinPoint(join, offset, p.dz);
        const matched = quads.filter(q => q.colour === RAISED_TRACK_FINISH.rail &&
          q.points.some(([u, y, v]) => x === u && z === v && y === join.bed + TRACK_RAIL_LIFT));
        expect(matched).toHaveLength(2);
      }
    }
  }
});

it('keeps the fitted deck underside above the crossing controls', () => {
  const soffit = buckheadNsTracks()[0].joins[0].bed + 323.8 - nsGirderDepth;
  expect(soffit - 269.38).toBeGreaterThan(4.9);
  expect(soffit - 274.5).toBeGreaterThan(.9);
});
