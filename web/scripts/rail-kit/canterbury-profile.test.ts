import { describe, expect, it } from 'vitest';
import survey from '../../../pipeline/prototypes/canterbury/survey.json';
import profile from '../../../pipeline/prototypes/canterbury/profile.json';

const ZERO = 323.8;
/** Where the outer and centre heights match in passing. The table may run on past it. */
const MATCH = 760;
/** Half a deck plus half a car: closer than this in plan, the deck is over the train below. */
const OVERLAP = 2.3 + 1.6;
const rows = Object.fromEntries(profile.map(t => [t.track, t.rows]));
const end = (track: string) => rows[track].at(-1)![0];
const outer = ['400-east', '400-west'], centre = ['north-east', 'north-west'];

/** NAVD88 height of a track at a distance past the split. */
function at(track: string, s: number) {
  const r = rows[track];
  const i = Math.max(1, r.findIndex(p => p[0] >= s));
  const [a, b] = [r[i - 1], r[i]];
  return ZERO + a[2] + (b[2] - a[2]) * (s - a[0]) / (b[0] - a[0]);
}
const grade = (track: string, s: number, over: number) => (at(track, s + over) - at(track, s)) / over * 100;

/** Every place the west deck stands over a car on `below`, with the height between the surfaces. */
function crossing(below: string) {
  const found: { s: number; gap: number }[] = [];
  // The tracks also start side by side at the switches, so look past the climb only.
  for (const [s, x, h, z] of rows['400-west']) if (s > 300)
    for (const [, u, k, v] of rows[below]) if (Math.hypot(x - u, z - v) < OVERLAP) found.push({ s, gap: h - k });
  return found;
}

describe('Canterbury heights', () => {
  it('covers four tracks to at least 760 m and marks what is not measured', () => {
    expect(profile.map(t => [t.track, t.route, t.direction])).toEqual([
      ['400-east', 'red', 'northbound'], ['400-west', 'red', 'southbound'],
      ['north-east', 'gold', 'northbound'], ['north-west', 'gold', 'southbound'],
    ]);
    for (const t of profile) {
      expect([t.physicalRailheadM, t.directionTier]).toEqual([null, 'inferred']);
      expect(t.rows[0][0]).toBe(0);
      expect(end(t.track)).toBeGreaterThanOrEqual(MATCH);
      for (let i = 1; i < t.rows.length; i++) expect(t.rows[i][0]).toBeGreaterThan(t.rows[i - 1][0]);
    }
  });

  it.each(survey.tracks)('stays within 16 cm of the survey samples kept out of the fit, $track', t => {
    const errors: number[] = [];
    for (const [s, h, returns] of t.samples as [number, number, number, string][]) {
      if (s < 0 || s > end(t.track) || s % 8 === 0 || returns < 8) continue;
      // One sample beside the switches reads 25 cm above its neighbours on both sides.
      if (t.track === '400-west' && s === 68) continue;
      errors.push(Math.abs(at(t.track, s) - h));
    }
    expect(errors.length).toBeGreaterThan(85);
    expect(Math.max(...errors)).toBeLessThan(0.16);
    expect(errors.sort((a, b) => a - b)[errors.length >> 1]).toBeLessThan(0.05);
  });

  // 3.1% and 2.9% to one decimal, over one car length. The west outer track peaks at 3.13%.
  // Past 760 m the outer pair comes down to its bridge ends at up to 3.2%.
  it.each([...outer.map(t => [t, 3.15]), ...centre.map(t => [t, 2.95])] as [string, number][])('keeps the surveyed grade, %s', (track, limit) => {
    for (let s = 0; s <= end(track) - 24; s++) expect(Math.abs(grade(track, s, 24)), 's ' + s).toBeLessThan(s + 24 > MATCH ? 3.25 : limit);
  });

  it('starts level at the split and matches heights, in passing, at 760 m', () => {
    const spread = (s: number) => {
      const h = [...outer, ...centre].map(t => at(t, s));
      return Math.max(...h) - Math.min(...h);
    };
    expect(spread(0)).toBeLessThan(0.15);
    expect(spread(190)).toBeLessThan(0.35);
    expect(spread(MATCH)).toBeLessThan(0.5);
    // The outer pair is still coming down there and the centre pair is climbing.
    for (const t of outer) expect(grade(t, MATCH - 50, 50)).toBeLessThan(-2.5);
    for (const t of centre) expect(grade(t, MATCH - 50, 50)).toBeGreaterThan(2.5);
  });

  it('keeps the west deck at least 6.7 m above both centre tracks', () => {
    for (const track of centre) {
      const over = crossing(track);
      expect(over.length).toBeGreaterThan(20);
      expect(Math.min(...over.map(p => p.s))).toBeGreaterThan(480);
      expect(Math.max(...over.map(p => p.s))).toBeLessThan(620);
      expect(Math.min(...over.map(p => p.gap)), track).toBeGreaterThanOrEqual(6.7);
    }
  });
});
