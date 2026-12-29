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
  for (const { points: [a, b, c, d] } of quads.filter(q => q.colour === RAISED_TRACK_FINISH.ballast)) {
    // Each northbound cross-section must keep west before east.
    // Matching vertex sets alone would accept a twisted strip at a seam.
    expect(b[0]).toBeGreaterThan(a[0]);
    expect(c[0]).toBeGreaterThan(d[0]);
  }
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

it('keeps the freight rails fixed when the detailed ground is unavailable', () => {
  const railCorners = (ground: () => number | null) => {
    const body = new Builder();
    const rails: number[][] = [];
    body.quad = (a, b, c, d, colour) => {
      if (colour === RAISED_TRACK_FINISH.rail) rails.push(a, b, c, d);
    };
    drawBuckheadNs(body, 'low', ground, () => true);
    return rails;
  };
  expect(railCorners(() => null)).toEqual(railCorners(() => 275 - 323.8));
});

it('checks the full skewed abutment footprint and winds every top upward', () => {
  const body = new Builder();
  const tops: number[][][] = [];
  const footprints: number[][] = [];
  body.quad = (a, b, c, d, colour) => {
    if (colour === '#a09a8e' && [b, c, d].every(p => p[1] === a[1])) tops.push([a, b, c, d]);
  };
  drawBuckheadNs(body, 'low', () => null, (...footprint) => {
    if (footprint[4] < 1) return false;
    footprints.push(footprint);
    return true;
  });
  expect(tops).toHaveLength(4);
  expect(footprints).toHaveLength(4);
  for (const [i, [a, b, c, d]] of tops.entries()) {
    expect((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])).toBeGreaterThan(0);
    const [x, z, dx, dz, halfAcross, halfAlong] = footprints[i];
    for (const [u, , v] of [a, b, c, d]) {
      expect(Math.abs((u - x) * dx + (v - z) * dz)).toBeLessThanOrEqual(halfAlong + 1e-9);
      expect(Math.abs((u - x) * dz - (v - z) * dx)).toBeLessThanOrEqual(halfAcross + 1e-9);
    }
  }
});
