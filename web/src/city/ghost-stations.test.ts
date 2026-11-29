import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Line } from '../vignette/geom';
import { MARTA_TRACK_OFFSET } from '../vignette/world';
import { CAR_LENGTH } from '../vignette/cq400';
import fixture from './fixtures/underground-stations.json';
import { berthShift } from './trains';
import { deriveStations, ghostProfile, hiddenSpans, ISLAND_MIN_SPACING, stationBerths, type StationLevel } from './ghost-stations';

describe('Ghost stations', () => {
  it('keeps the fixture in step with docs/underground-stations.json', () => {
    const research = JSON.parse(readFileSync(new URL('../../../docs/underground-stations.json', import.meta.url), 'utf8'));
    expect(deriveStations(research)).toEqual(fixture);
    // Five Points has a centre island and side platforms on both levels (Sam, confirmed by sources).
    expect(fixture.filter(s => s.slug === 'five-points').map(s => s.layout)).toEqual(['combined', 'combined']);
    // Its lower level has no sourced depth: one level under the upper (11.5 m), not interpolated
    // toward Peachtree Center's 36.6 m.
    expect(fixture.filter(s => s.slug === 'five-points').map(s => s.depthM)).toEqual([11.5, 17.5]);
  });

  // A straight line along x from −600 to 600 (s = x + 600); open west of x = −200 and east of x = 400.
  const line = new Line([[-600, 0], [600, 0]]);
  const al = { line, elev: (s: number) => (s < 400 || s > 1000 ? 0 : -10), openToSky: (s: number) => s < 400 || s > 1000 };
  const hidden = (s: number) => s >= 0 && s <= line.length && !al.openToSky(s);
  const project = (lon: number, lat: number): [number, number] => [lon, lat]; // fixtures in scene metres
  const station = (o: Partial<StationLevel>): StationLevel => ({ slug: 's', name: 'S', level: 'L', lines: [], layout: 'island', centre: [100, 0],
    bearing: 90, lengthM: 183, widthM: null, depthM: 25, trackSpacingM: 9, stops: [], ...o });

  it('finds its hidden spans', () => {
    expect(hiddenSpans(al, hidden)).toEqual([[400, 1000]]);
  });

  it('descends from each mouth to the platform level and stays level along the platform', () => {
    const p = ghostProfile(al, [station({})], project, hidden);
    expect(p.stations).toHaveLength(1);
    expect(p.stations[0].s).toBeCloseTo(700);
    // Held at the drawn height for a car length inside each mouth, so the portal never moves.
    for (const s of [400, 400 + CAR_LENGTH - 1, 1000 - CAR_LENGTH + 1]) expect(p.elev(s)).toBe(al.elev(s));
    expect(p.elev(700)).toBeCloseTo(-25);
    expect(p.elev(700 - 91)).toBeCloseTo(-25);
    // Gradual: each metre down the ramp a little, monotonic to the platform.
    let prev = p.elev(430);
    for (let s = 431; s <= 609; s++) { const y = p.elev(s); expect(y).toBeLessThanOrEqual(prev + 1e-9); expect(prev - y).toBeLessThan(0.2); prev = y; }
    // Out in the open, nothing changes.
    expect(p.elev(200)).toBe(0);
  });

  it('parts the tracks at an island only in tunnel, never at a mouth', () => {
    const p = ghostProfile(al, [station({ trackSpacingM: 9 })], project, hidden);
    expect(p.half(700)).toBeCloseTo(4.5);
    expect(p.half(400 + CAR_LENGTH - 0.5)).toBeCloseTo(MARTA_TRACK_OFFSET);
    expect(p.half(200)).toBe(MARTA_TRACK_OFFSET);
    // A side-platform station keeps the drawn spacing; an island never narrower than a car each side.
    expect(ghostProfile(al, [station({ layout: 'side' })], project, hidden).half(700)).toBeCloseTo(MARTA_TRACK_OFFSET);
    expect(ghostProfile(al, [station({ trackSpacingM: 5 })], project, hidden).stations[0].spacing).toBe(ISLAND_MIN_SPACING);
  });

  it('places only stations on its own line and axis, and keeps the profile where depth is unknown', () => {
    expect(ghostProfile(al, [station({ centre: [100, 40] })], project, hidden).stations).toHaveLength(0);
    expect(ghostProfile(al, [station({ bearing: 0 })], project, hidden).stations).toHaveLength(0);
    const unknown = ghostProfile(al, [station({ depthM: null })], project, hidden);
    expect(unknown.elev(700)).toBe(-10);
    // A shallower estimate never lifts the track above City's profile.
    expect(ghostProfile(al, [station({ depthM: 4 })], project, hidden).elev(700)).toBe(-10);
  });

  it('leaves a tunnel with no station of known depth exactly as drawn (and with stations off)', () => {
    // Held ends at −20 and a shallower middle: no knots may pull the middle down.
    const bowl = { line, elev: (s: number) => (s < 400 || s > 1000 ? 0 : s < 450 || s > 950 ? -20 : -10), openToSky: al.openToSky };
    for (const list of [[], [station({ depthM: null })]]) {
      const p = ghostProfile(bowl, list, project, hidden);
      for (const s of [500, 700, 900]) expect(p.elev(s)).toBe(bowl.elev(s));
    }
  });

  it('keeps a platform that reaches almost to a mouth, level clear of the held zone', () => {
    const p = ghostProfile(al, [station({ centre: [-100, 0], depthM: 20 })], project, hidden); // s 409–591, mouth at 400
    expect(p.elev(500)).toBeCloseTo(-20);
    expect(p.elev(410)).toBe(al.elev(410));
  });

  it('berths scheduled trains inside a platform the GTFS stop lies beyond', () => {
    // A path along x (s = x + 600), a stop 150 m south of a 183 m platform centred at x = 100.
    const path = { id: 'p', routeId: 'r', coords: [-600, 0, 600, 0], cum: [0, 1200] } as never;
    const berths = stationBerths({ paths: [path] }, project, [station({ stops: ['stop'] })], (_p, id) => (id === 'stop' ? [850] : []));
    expect(berths.get('p')).toEqual([{ stopS: 850, p0: expect.closeTo(608.5, 3), p1: expect.closeTo(791.5, 3) }]);
    // A 139 m berth never draws the train backward while the timetable advances.
    let prev = -Infinity;
    for (let s = 400; s <= 1300; s += 0.5) {
      const drawn = s + berthShift(s, 6 * 23.8, berths.get('p'));
      expect(drawn, `at ${s}`).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = drawn;
    }
  });
});
