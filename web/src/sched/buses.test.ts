import { expect, it } from 'vitest';
import { runSync, type Build } from '../core/slice';
import { BusTimetable, type BusTimetablePack } from './buses';
import { busCard } from '../map/card';

const pack: BusTimetablePack = {
  routes: {
    routes: [{ id: 'marta-bus:route:23', shortName: '23', longName: 'Peachtree', mode: 'bus',
      operator: 'MARTA', color: '#888888', vehicleType: 'marta:vt:bus', source: 'marta-gtfs' }],
    stops: [{ id: 'marta-bus:stop:500281', name: 'Lindbergh Center Station - Bay F', lon: -84.36947, lat: 33.82351 }],
    paths: [{ id: 'a', routeId: 'marta-bus:route:23', coords: [-84.37, 33.82, -84.369, 33.824], cum: [0, 456] }],
  },
  calls: [{ stops: ['start', 'marta-bus:stop:500281'], dist: [0, 456] }],
  timetable: {
    sourceAsOf: { 'marta-bus-gtfs': '2026-12-01' },
    timetables: [{ feed: 'marta-bus', timezone: 'America/New_York',
      patterns: [{ id: 'p', pathId: 'a', routeId: 'marta-bus:route:23', headsign: 'Lindbergh Center',
        calls: 0, arr: [0, 120], dep: [0, 180] }],
      services: [{ id: 'daily', days: 127, start: 20261201, end: 20261231, added: [], removed: [] }],
      trips: [[0, 0, 25 * 3600, '']] }],
  },
};

it('uses published after-midnight service and the terminal dwell, with bay provenance kept off the card', () => {
  const table = new BusTimetable(pack);
  const [bus] = table.at(new Date('2027-01-01T01:02:30-05:00'));
  expect(bus.position.tier).toBe('scheduled');
  expect(bus.position.value).toEqual({ lon: -84.36947, lat: 33.82351 });
  expect(bus.timetable?.bay?.value).toBe('marta-bus:stop:500281');
  expect(busCard(bus, 0)).toContain('>Timetable<');
  expect(busCard(bus, 0)).not.toMatch(/Bay F|>Live</);
  expect(table.at(new Date('2027-01-01T01:03:01-05:00'))).toEqual([]);
  const [inferred] = table.at(new Date('2027-01-02T01:02:30-05:00'));
  expect(inferred.position.tier).toBe('inferred');
  const outageCard = busCard(inferred, 0, undefined, true);
  expect(outageCard).toContain('ended Dec 31');
  expect(outageCard).toContain('>Inferred<');
  expect(outageCard).not.toContain('>Timetable<');
});

it('marks a block-derived layover inferred without relabeling the published route', () => {
  const nominated = structuredClone(pack);
  nominated.timetable.timetables[0].patterns[0].layoverFrom = 140;
  const [bus] = new BusTimetable(nominated).at(new Date('2027-01-01T01:02:30-05:00'));
  expect(bus.position.tier).toBe('inferred');
  expect(bus.routeId?.tier).toBe('scheduled');
  expect(busCard(bus, 0)).toContain('Estimated layover between trips in the published block');
  expect(busCard(bus, 0, undefined, true)).toMatch(/>Timetable<.*>Inferred</s);
  const [expiredLayover] = new BusTimetable(nominated).at(new Date('2027-01-02T01:02:30-05:00'));
  expect(expiredLayover.timetable?.inferredLayover).toBe(true);
  const expiredCard = busCard(expiredLayover, 0, undefined, true);
  expect(expiredCard).toContain('>Inferred<');
  expect(expiredCard).not.toContain('>Timetable<');
});

it('hands off the inferred terminal layover at an exclusive end', () => {
  const overlap = structuredClone(pack);
  const service = overlap.timetable.timetables[0];
  const [arrival] = service.patterns;
  arrival.layoverFrom = 140;
  overlap.calls.push({ ...overlap.calls[0], stops: [...overlap.calls[0].stops].reverse() });
  service.patterns.push({ ...arrival, id: 'out', calls: 1, layoverFrom: undefined });
  service.trips.push([1, 0, 25 * 3600 + 180, '']);
  const table = new BusTimetable(overlap);
  const end = Date.parse('2027-01-01T01:03:00-05:00');
  const first = 'marta:bus:trip:0-90000-20261231';
  const second = 'marta:bus:trip:1-90180-20261231';
  const geometry = {
    pose: (_lon: number, _lat: number, _heading: number, standing: boolean) =>
      standing ? { x: 0, z: 0, a: 0 } : null,
    overlaps: () => true,
  };
  const owners = (ms: number) => table.at(new Date(ms), undefined, undefined, geometry).map(bus => bus.id);
  expect(owners(end - 40_001)).toEqual([first]);
  expect(owners(end - 39_999)).toEqual([first]);
  expect(owners(end - 1)).toEqual([first]);
  expect(owners(end)).toEqual([second]);
  expect(owners(end + 1)).toEqual([second]);
  // Priority bypasses the display window. The expired trip itself must be gone.
  expect(table.at(new Date(end), first, undefined, geometry).map(bus => bus.id)).toEqual([second]);
});

it('keeps published buses visible while the requested service day is prepared', () => {
  const fixture = structuredClone(pack);
  const service = fixture.timetable.timetables[0];
  service.patterns[0].layoverFrom = 140;
  service.trips.push([0, 0, 25 * 3600 + 60, '']);
  const work: Build<void>[] = [];
  const table = new BusTimetable(fixture, job => work.push(job));
  const geometry = {
    pose: (_lon: number, _lat: number, _heading: number, standing: boolean) =>
      standing ? { x: 0, z: 0, a: 0 } : null,
    overlaps: () => true,
  };
  const owners = (day: string, priority?: string) =>
    table.at(new Date(`2027-01-${day}T01:02:30-05:00`), priority, undefined, geometry).map(bus => bus.id);
  const first = 'marta:bus:trip:0-90000-20261231';
  const published = 'marta:bus:trip:0-90060-20261231';
  table.prepareBays(new Date('2027-01-01T01:02:00-05:00'), geometry);
  expect(work).toHaveLength(1);
  expect(owners('01', first)).toEqual([published]);
  expect(owners('01')).toEqual([published]);
  expect(work).toHaveLength(1);
  runSync(work.shift()!);
  expect(owners('01')).toEqual([first, published]);

  // Start a new service day, then scrub back before publishing its plan.
  expect(owners('02')).toEqual(['marta:bus:trip:0-90000-20270101', 'marta:bus:trip:0-90060-20270101']);
  const obsolete = work.shift()!;
  expect(obsolete.next().done).toBe(false);
  expect(owners('01')).toEqual([first, published]);
  runSync(obsolete);
  expect(owners('01')).toEqual([first, published]);
  expect(work).toHaveLength(0);
});

it('discards unfinished bay work when the strip is disposed', () => {
  const fixture = structuredClone(pack);
  fixture.timetable.timetables[0].patterns[0].layoverFrom = 140;
  const jobs: Build<void>[] = [];
  const table = new BusTimetable(fixture, job => jobs.push(job));
  const clock = new Date('2027-01-01T01:02:30-05:00');
  const geometry = {
    pose: (_lon: number, _lat: number, _heading: number, standing: boolean) =>
      standing ? { x: 0, z: 0, a: 0 } : null,
    overlaps: () => true,
  };
  const leaving = new AbortController();
  table.prepareBays(clock, geometry, leaving.signal);
  const job = jobs.shift()!;
  expect(job.next().done).toBe(false);
  leaving.abort();
  expect(job.next().done).toBe(true);
  expect(table.at(clock, undefined, undefined, geometry, leaving.signal)).toEqual([]);

  const returning = new AbortController();
  expect(table.at(clock, undefined, undefined, geometry, returning.signal)).toEqual([]);
  runSync(jobs.shift()!);
  expect(table.at(clock, undefined, undefined, geometry, returning.signal)).toHaveLength(1);
});

it('filters before building bus reports using the drawn bay and the priority trip', () => {
  const table = new BusTimetable(pack);
  const date = new Date('2027-01-01T01:02:30-05:00');
  const id = 'marta:bus:trip:0-90000-20261231';
  const seen: Array<[number, number, boolean]> = [];
  const visible = (lon: number, lat: number, priority: boolean) => {
    seen.push([lon, lat, priority]);
    return priority;
  };
  expect(table.at(date, undefined, visible)).toEqual([]);
  expect(table.at(date, id, visible).map(bus => bus.id)).toEqual([id]);
  expect(seen).toEqual([[-84.36947, 33.82351, false], [-84.36947, 33.82351, true]]);
});
