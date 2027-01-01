import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BoxGeometry, MeshBasicMaterial } from 'three';
import { expect, it } from 'vitest';
import { makeProjector } from '../core/scene-data';
import type { Build } from '../core/slice';
import { BusTimetable, type BusTimetablePack } from '../sched/buses';
import { feedEnd, serviceDays, serviceRuns, weekdayOf } from '../sched/time';
import type { BusState } from '../model/types';
import { busBodiesOverlap, CityBuses } from './buses';
import { busStreetBounds, stripBusRoads } from './tiles/ground-traffic';

const data = resolve(__dirname, '../../public/data/ga/bus-timetable.json');
const pack: BusTimetablePack | undefined = existsSync(data) ? JSON.parse(readFileSync(data, 'utf8')) : undefined;
const r92 = pack?.timetable.timetables.some(table => feedEnd(table.services) === 20270416 &&
  ([[250, 78300], [622, 57720], [678, 62100]]).every(([pi, t]) =>
    table.trips.some(([pattern, si, start]) => pattern === pi && start === t &&
      serviceRuns(table.services[si], { ymd: 20270108, weekday: 4 }))));

const origin = { lon: -84.3916, lat: 33.7539 };
const project = makeProjector(origin);
const roads = stripBusRoads();
const makeBuses = () => new CityBuses({
  runs: roads, groundAt: () => 0, deckAt: () => null, origin, bounds: busStreetBounds,
  geometry: new BoxGeometry(), material: new MeshBasicMaterial(),
});

it.skipIf(!r92)('keeps Route 23 on the signed Lenox access through the covered station', () => {
  const timetable = new BusTimetable(pack!);
  const buses = makeBuses();
  const start = Date.parse('2027-01-09T15:33:30-05:00');
  const id = 'marta:bus:trip:897-55200-20270109';
  const reportAt = (second: number) =>
    timetable.at(new Date(start + second * 1000), id).find(bus => bus.id === id)!;
  function sample(second: number, priority = true) {
    const report = reportAt(second);
    buses.update([report], second * 1000, undefined, priority ? id : undefined);
  }
  try {
    sample(90, false);
    expect(buses.positions[0]?.id).toBe(id);
    const entry = buses.positions[0].x;
    sample(145, false);
    expect(buses.positions).toHaveLength(0);
    sample(146);
    expect(buses.trackedPosition(id)?.report.id).toBe(id);
    expect(buses.followPosition(id)).toMatchObject({ hidden: 'covered', cars: [] });
    expect(buses.mesh.count).toBe(0);
    const underCover = buses.followPosition(id)!.x;
    expect(underCover).toBeGreaterThan(entry);
    sample(160);
    expect(buses.followPosition(id)?.x).toBeGreaterThan(underCover);
    expect(buses.followPosition(id)?.hidden).toBe('covered');
    sample(185, false);
    expect(buses.positions[0]?.id).toBe(id);
    expect(buses.positions[0]?.x).toBeGreaterThan(underCover);
    expect(buses.followPosition(id)?.hidden).toBeNull();

    const report = reportAt(100);
    const forward = buses.snap(report);
    expect(forward?.run.name).toBe('Lenox station bus access');
    const reversed = { ...report, bearing: { ...report.bearing!, value: report.bearing!.value + 180 } };
    expect(buses.snap(reversed)?.run).not.toBe(forward?.run);
    expect(buses.snap({ ...report, timetable: undefined })?.run).not.toBe(forward?.run);
  } finally {
    buses.dispose();
  }
});

it.skipIf(!r92)('keeps Route 17 on the separate inbound Lenox lane', () => {
  const timetable = new BusTimetable(pack!);
  const buses = makeBuses();
  const start = Date.parse('2027-01-08T05:21:29-05:00');
  const id = 'marta:bus:trip:707-17700-20270108';
  try {
    for (let second = 12; second <= 30; second++) {
      const report = timetable.at(new Date(start + second * 1000), id).find(bus => bus.id === id)!;
      const snap = buses.snap(report);
      expect(snap?.run.name, `second ${second}`).toBe('Lenox station inbound bus access');
      buses.update([report], second * 1000);
      expect(buses.positions[0]?.id).toBe(id);
    }
  } finally {
    buses.dispose();
  }
});

it.skipIf(!r92)('keeps departing Route 17 drawn from the station to the east edge', () => {
  const timetable = new BusTimetable(pack!);
  const buses = makeBuses();
  const start = Date.parse('2027-01-08T05:16:00-05:00');
  const id = 'marta:bus:trip:720-18960-20270108';
  try {
    for (let second = 0; second <= 128; second++) {
      const report = timetable.at(new Date(start + second * 1000), id).find(bus => bus.id === id)!;
      buses.update([report], second * 1000);
      expect(buses.positions[0]?.id, `second ${second}`).toBe(id);
    }
  } finally {
    buses.dispose();
  }
});

function serviceMidnight(ymd: string) {
  const morning = new Date(`${ymd}T05:00:00Z`);
  const [day] = serviceDays(morning, 'America/New_York');
  return +morning - day.secs * 1000;
}

it.skipIf(!r92)('keeps a live replay of the Route 23 Lenox position off public East Paces', () => {
  const buses = makeBuses();
  const trip = 'marta:bus:trip:897-55200-20270109';
  const scheduled = new BusTimetable(pack!).at(new Date('2027-01-09T15:36:34-05:00'), trip)
    .find(report => report.id === trip)!;
  const live: BusState = {
    ...scheduled, at: 1, timetable: undefined,
    position: { ...scheduled.position, tier: 'live' },
    bearing: { ...scheduled.bearing!, tier: 'live' },
  };
  try {
    expect(buses.snap(scheduled)?.run.name).toBe('Lenox station bus access');
    expect(buses.snap(live)).toBeNull();
  } finally {
    buses.dispose();
  }
});

it('keeps a followed inferred wait when a published bus pulls into or out of its bay', () => {
  const buses = makeBuses();
  const tier = { tier: 'scheduled' as const, source: 'test', asOf: '' };
  const point = (x: number, z: number) => ({
    lon: origin.lon + x / (111195 * Math.cos(origin.lat * Math.PI / 180)), lat: origin.lat - z / 111195,
  });
  const wait: BusState = {
    id: 'wait', at: null, position: { value: point(2045.94, -7740.28), ...tier },
    timetable: { inferredLayover: true, bay: { value: 'F', ...tier } },
  };
  const passing = (z: number): BusState => ({
    id: 'passing', at: null, position: { value: point(2038, z), ...tier },
    bearing: { value: 11, ...tier }, timetable: {},
  });
  try {
    for (const z of [-7736, -7747]) {
      buses.update([wait, passing(z)], 0, undefined, undefined, 250);
      expect(buses.positions.map(bus => bus.id)).toEqual(['passing']);
      buses.update([wait, passing(z)], 250, undefined, wait.id, 250);
      expect(buses.positions.map(bus => bus.id)).toEqual(['wait']);
    }
    const clear = passing(-7718);
    buses.update([wait, clear], 500, undefined, undefined, 250);
    expect(buses.positions.map(bus => bus.id)).toEqual(['wait', 'passing']);
    // A scrub sends a fresh sample without a glide. The same pose and winner
    // were used for playback even with a long elapsed simulation step.
    buses.update([wait, passing(-7736)], 1000, undefined, undefined, 0);
    expect(buses.positions.map(bus => bus.id)).toEqual(['passing']);
  } finally {
    buses.dispose();
  }
});

it('glides through an empty loop and clears a previous pose when a bay opens', () => {
  const buses = new CityBuses({
    runs: [{ kind: 'ground', cls: 'service', transitOnly: true,
      direction: 1, berths: true, singleLane: true, pts: [[-90, 0], [90, 0]] }],
    bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
    origin: { lon: 0, lat: 0 }, groundAt: () => 0, deckAt: () => null,
    geometry: new BoxGeometry(), material: new MeshBasicMaterial(),
  });
  const tier = { tier: 'scheduled' as const, source: 'test', asOf: '' };
  const report = (id: string, x: number): BusState => ({
    id, at: null, position: { value: { lon: x / 111195, lat: 0 }, ...tier },
    bearing: { value: 90, ...tier }, timetable: {},
  });
  const moving = (x: number) => report('moving', x);
  const wait = { ...report('wait', 0), timetable: { bay: { value: 'test', ...tier } } };
  try {
    buses.update([moving(-10)], 0, undefined, undefined, 250);
    buses.update([moving(-4)], 250, undefined, undefined, 250);
    buses.update(null, 375, undefined, undefined, 250, true);
    expect(buses.positions[0].x).toBeCloseTo(-7);
    buses.update([moving(20), wait], 500, undefined, undefined, 250);
    expect(buses.positions.map(bus => bus.x)).toEqual([expect.closeTo(20, 3), 0]);
  } finally {
    buses.dispose();
  }
});

it.skipIf(!r92)('keeps one Bay F owner at the actual January handoff', () => {
  const timetable = new BusTimetable(pack!);
  const buses = makeBuses();
  const end = Date.parse('2027-01-08T22:30:00-05:00');
  const arriving = 'marta:bus:trip:250-78300-20270108';
  const owners = (offset: number, priority?: string) => {
    const fixes = timetable.at(new Date(end + offset), priority, (lon, lat) =>
      buses.nearTimetableBays(...project(lon, lat)), buses.bayGeometry);
    buses.update(fixes, 0, undefined, priority);
    return buses.positions.filter(bus => Math.hypot(bus.x - 2038, bus.z + 7742) < 7).map(bus => bus.id);
  };
  try {
    const before = owners(-1);
    const boundary = owners(0);
    expect(before.length).toBeLessThanOrEqual(1);
    expect(boundary).toEqual(['marta:bus:trip:265-81000-20270108']);
    expect(owners(1)).toEqual(boundary);
    expect(owners(-1, arriving)).toEqual([arriving]);
    expect(owners(0, arriving)).toEqual(boundary);
  } finally {
    buses.dispose();
  }
});

it.skipIf(!r92)('keeps Route 39 moving on the eastbound Sidney Marcus carriageway', () => {
  const timetable = new BusTimetable(pack!);
  const buses = makeBuses();
  const start = Date.parse('2027-01-08T17:00:00-05:00');
  const id = 'marta:bus:trip:1010-61200-20270108';
  try {
    let lastX = -Infinity;
    for (let second = 133; second <= 438; second++) {
      const report = timetable.at(new Date(start + second * 1000), id).find(bus => bus.id === id)!;
      const snap = buses.snap(report);
      expect(snap, `second ${second}`).not.toBeNull();
      buses.update([report], second * 1000, undefined, id, 0, false, true);
      const drawn = buses.positions.find(bus => bus.id === id);
      if (second >= 135 && second <= 437) {
        expect(drawn?.x, `second ${second}`).toBeGreaterThanOrEqual(lastX - 0.1);
      }
      expect(drawn?.x).toBeCloseTo(snap!.x, 5);
      lastX = drawn!.x;
      if (second === 186) {
        expect(snap?.run.name).toBe('Sidney Marcus Boulevard Northeast');
        expect(snap?.z).toBeGreaterThan(-7997);
        expect(snap?.run.pts[0][0]).toBeLessThan(snap!.run.pts.at(-1)![0]);
        const westbound = buses.snap({ ...report, bearing: { ...report.bearing!, value: 270 } });
        expect(westbound?.run).not.toBe(snap?.run);
      }
    }
    expect(lastX).toBeGreaterThan(3280);
  } finally {
    buses.dispose();
  }
});

it.skipIf(!r92)('reserves Bay E even when the view filters out the departing bus', () => {
  const timetable = new BusTimetable(pack!);
  const buses = makeBuses();
  const date = new Date('2027-01-08T17:15:10-05:00');
  const wait = 'marta:bus:trip:622-57720-20270108';
  const departing = 'marta:bus:trip:678-62100-20270108';
  const bay = timetable.at(date).find(bus => bus.id === wait)!.position.value;
  const onlyBay = (lon: number, lat: number) => lon === bay.lon && lat === bay.lat;
  try {
    expect(timetable.at(date, undefined, onlyBay).map(bus => bus.id)).toContain(wait);
    const visible = timetable.at(date, undefined, undefined, buses.bayGeometry).map(bus => bus.id);
    expect(visible).toContain(departing);
    expect(visible).not.toContain(wait);
    expect(timetable.at(date, undefined, onlyBay, buses.bayGeometry).map(bus => bus.id)).not.toContain(wait);
    expect(timetable.at(date, wait, onlyBay, buses.bayGeometry).map(bus => bus.id)).toContain(wait);
  } finally {
    buses.dispose();
  }
});

it.skipIf(!pack).each([['Friday', 4], ['Saturday', 5], ['Sunday', 6]] as const)(
  'clears bus footprints at Lindbergh on %s', async (day, weekday) => {
  const timetable = new BusTimetable(pack!);
  const jobs: Build<void>[] = [];
  const sliced = new BusTimetable(pack!, job => jobs.push(job));
  const buses = makeBuses();
  const end = Math.max(...pack!.timetable.timetables.map(table => feedEnd(table.services)));
  const back = (weekdayOf(end) - weekday + 7) % 7;
  const fallback = new Date(Date.UTC(Math.floor(end / 10000), Math.floor(end / 100) % 100 - 1, end % 100 - back));
  const localDate = r92 ? `2027-01-${String(weekday + 4).padStart(2, '0')}` : fallback.toISOString().slice(0, 10);
  const midnight = serviceMidnight(localDate);
  const nextDay = new Date(Date.parse(localDate) + 86_400_000).toISOString().slice(0, 10);
  const seconds = (serviceMidnight(nextDay) - midnight) / 1000;
  sliced.prepareBays(new Date(midnight), buses.bayGeometry);
  const planning = jobs.shift()!;
  while (!planning.next().done) {
    for (let n = 0; n < 150; n++) if (planning.next().done) break;
    await Promise.resolve();
  }
  const hidden = new Map<string, number>();
  const initialDelay = new Map<string, number>();
  const shownWaiting = new Set<string>();
  const intervals = new Map<string, number>();
  let reappearances = 0, stationPairs = 0, otherPairs = 0, standingSeconds = 0, slicedMismatches = 0;
  try {
    for (let second = 0; second < seconds; second++) {
      const date = new Date(midnight + second * 1000);
      const visible = (lon: number, lat: number) => buses.coversTimetablePoint(...project(lon, lat));
      const raw = timetable.at(date, undefined, visible);
      const fixes = sliced.at(date, undefined, visible, buses.bayGeometry);
      const unsliced = timetable.at(date, undefined, visible, buses.bayGeometry);
      if (fixes.length !== unsliced.length || fixes.some((bus, i) => bus.id !== unsliced[i].id)) slicedMismatches++;
      buses.update(fixes, second * 1000);
      const drawn = new Set(buses.positions.map(bus => bus.id));
      if (buses.positions.some(bus => bus.report.timetable?.bay)) standingSeconds++;
      for (const fix of raw) {
        if (drawn.has(fix.id)) {
          if (intervals.delete(fix.id) && shownWaiting.has(fix.id) && fix.timetable?.inferredLayover) reappearances++;
          if (fix.timetable?.inferredLayover) shownWaiting.add(fix.id);
        } else if (buses.nearTimetableBays(...project(fix.position.value.lon, fix.position.value.lat)) && buses.snap(fix)) {
          hidden.set(fix.id, (hidden.get(fix.id) ?? 0) + 1);
          if (fix.timetable?.inferredLayover && !shownWaiting.has(fix.id)) {
            initialDelay.set(fix.id, (initialDelay.get(fix.id) ?? 0) + 1);
          }
          intervals.set(fix.id, (intervals.get(fix.id) ?? 0) + 1);
        }
      }
      for (const [i, a] of buses.positions.entries()) {
        for (let j = i + 1; j < buses.positions.length; j++) {
          const b = buses.positions[j];
          if (!busBodiesOverlap(a, b)) continue;
          if (a.report.timetable?.bay || b.report.timetable?.bay ||
              (buses.snap(a.report)?.run.berths && buses.snap(b.report)?.run.berths)) stationPairs++;
          else otherPairs++;
        }
      }
    }
    const delays = [...initialDelay].filter(([id]) => shownWaiting.has(id)).map(([, seconds]) => seconds);
    console.info({ day, localDate, stationPairs, otherPairs, reappearances, standingSeconds, hiddenTrips: hidden.size,
      delayedWaits: delays.length, totalDelaySeconds: delays.reduce((sum, n) => sum + n, 0),
      maxDelaySeconds: Math.max(0, ...delays), neverShownWaits: initialDelay.size - delays.length,
      hiddenSeconds: [...hidden.values()].reduce((sum, n) => sum + n, 0),
      maxHiddenSecondsPerTrip: Math.max(0, ...hidden.values()) });
    expect(jobs).toHaveLength(0);
    expect(slicedMismatches).toBe(0);
    expect(standingSeconds).toBeGreaterThan(3600);
    expect(stationPairs).toBe(0);
    expect(reappearances).toBe(0);
  } finally {
    buses.dispose();
  }
}, 120_000);
