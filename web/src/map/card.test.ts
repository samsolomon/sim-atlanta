import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Schedule } from '../sched/engine';
import { stationCard, busCard, cityFreightCard, crossingCard, destination, freightCard, trainCard } from './card';
import type { CrossingProps, LiveBus, Route, RoutesFile, TimetableFile, TrackArcProps, TrainState, VehicleType } from '../model/types';

const route = { id: 'marta:route:RED', mode: 'heavy_rail', shortName: 'RED', longName: 'Red Line', operator: 'MARTA', color: 'd22030' } as unknown as Route;
const train = (tier: 'live' | 'scheduled') => ({
  id: 't1', pathId: 'test-track', routeId: 'marta:route:RED', headsign: 'RED NORTHBOUND TO NORTH SPRINGS STATION', nextStopName: 'PEACHTREE CENTER STATION', nextInSec: 120,
  s: { tier }, observedAt: Date.now() - 20_000,
}) as unknown as TrainState;

describe('A2c train card', () => {
  it('names the direction and destination', () => {
    expect(destination('RED NORTHBOUND TO NORTH SPRINGS STATION')).toBe('Northbound to North Springs');
    expect(destination('Lakewood-Ft Mcpherson Station')).toBe('To Lakewood-Ft Mcpherson');
  });
  it('falls back to the last stop when a headsign lacks a destination', () => {
    expect(destination('', 'King Memorial Station')).toBe('To King Memorial');
    expect(destination('   ', 'Vine City Station')).toBe('To Vine City');
    expect(destination('Green Eastbound To', 'King Memorial Station')).toBe('Eastbound to King Memorial');
    expect(destination('GREEN EASTBOUND', 'King Memorial Station')).toBe('Eastbound to King Memorial');
    expect(destination('To')).toBe('Destination unavailable');
  });
  it('retains report age for raw positions and marks an undated fix Reported', () => {
    const raw = { ...train('live'), pathId: '' };
    expect(trainCard(raw, route, undefined, undefined)).toMatch(/Last reported location.*reported.*chip live">Live/);
    expect(trainCard({ ...raw, observedAt: undefined }, route, undefined, undefined)).toMatch(/Last reported location.*report time unknown.*chip reported">Reported/);
  });
  it('tiers each fact: next stop by source, cars always illustrative', () => {
    const vt = { id: 'v', name: 'car', lengthM: 23, typicalUnits: 6, art: 'x' };
    const live = trainCard(train('live'), route, undefined, vt, true);
    expect(live).toMatch(/Next arrival.*Peachtree Center · 2 min.*chip live">Live/s);
    expect(live).toMatch(/Position.*chip inferred">Inferred/s);
    expect(live).toContain('Placed between reports, about 40 s behind the latest');
    expect(live).toMatch(/Cars<\/dt><dd>6 <span class="chip illustrative"/);
    const sched = trainCard(train('scheduled'), route, undefined, vt, true);
    expect(sched).not.toMatch(/chip live/);
    expect(sched).toMatch(/chip scheduled">Scheduled/);
  });
});

const data = new URL('../../public/data/ga/', import.meta.url);
const staged = ['routes.json', 'timetable.json', 'vehicle-types.json'].every(f => existsSync(new URL(f, data)));
const read = <T>(f: string): T => JSON.parse(readFileSync(new URL(f, data), 'utf8')) as T;

it.skipIf(!staged)('combines station platforms and lists each scheduled line only once', () => {
  const { stops, routes } = read<RoutesFile>('routes.json');
  const timetable = read<TimetableFile>('timetable.json');
  for (const [name, lines] of [
    ['Five Points', 'Blue · Gold · Green · Red'], ['Buckhead', 'Red'], ['Lenox', 'Gold'],
  ]) {
    const stop = stops.find(s => s.name.toUpperCase() === name.toUpperCase() + ' STATION')!;
    const html = stationCard({ ...stop, name }, stops, routes, timetable);
    expect(html).toContain(`<h2>${name}</h2>`);
    expect(html).toContain(`>${lines}</`);
    expect(html).not.toMatch(/Follow|arrival|live/i);
  }
});

it.skipIf(!staged)('renders a destination title for every staged timetable trip', () => {
  const routes = read<RoutesFile>('routes.json');
  const timetable = read<TimetableFile>('timetable.json');
  const schedule = new Schedule(routes, timetable, read<VehicleType[]>('vehicle-types.json'));
  const missing: string[] = [];
  for (const table of timetable.timetables) {
    for (const [pattern, , start] of table.trips) {
      const p = table.patterns[pattern];
      // Only the feed and pattern identify a trip’s last stop. No active date is needed.
      const id = `${table.feed}:trip:${pattern}-${start}-20000101`;
      const t = { ...train('scheduled'), id, headsign: p.headsign, routeId: p.routeId };
      const title = /<h2>(.*?)<\/h2>/.exec(trainCard(t, schedule.routes.get(p.routeId), undefined, undefined,
        false, {}, schedule.lastStopName(id)))?.[1].trim();
      if (!title || /\bto$/i.test(title) || title === 'Destination unavailable') missing.push(id);
    }
  }
  expect(missing).toEqual([]);
});

const trip = (routeId: string) => ({
  id: 't', routeId, pathId: 'p', heading: 45, lon: -84.39, lat: 33.8, headsign: 'New York', vehicleType: 'vt',
  s: { value: 0, tier: 'scheduled', source: 'gtfs', asOf: '20261120' },
  lengthM: { value: 200, tier: 'illustrative', source: 'vehicle-types', asOf: '' },
}) as unknown as TrainState;

// Tier words live on the cards; the scene carries no ambient tier notes (#231).
describe('Brookwood and North Line tiers on cards', () => {
  it('names the inferred berth only where City drew the car', () => {
    const crescent = trainCard(trip('amtrak:route:Crescent'), undefined, undefined, undefined, true, { inferredBerth: true });
    expect(crescent).toMatch(/chip inferred">inferred berth/);
    // Under Position, and worded as City's drawing: it doesn't dispute the timetabled position.
    expect(crescent).toMatch(/<dt>Position<\/dt>[\s\S]*<dt>Drawn berth<\/dt>/);
    expect(crescent).toMatch(/chip illustrative/);
    expect(trainCard(trip('amtrak:route:Crescent'), undefined, undefined, undefined, true)).not.toContain('inferred berth');
    expect(trainCard(trip('amtrak:route:Crescent'), undefined, undefined, undefined, false, { inferredBerth: true })).not.toContain('inferred berth');
  });
  it.each(['GOLD', 'RED'])('describes the inferred %s alignment without assuming a track form', shortName => {
    const line = { ...route, id: `marta:route:${shortName}`, shortName };
    const car = trip(line.id);
    const card = trainCard(car, line, undefined, undefined, true, { inferredTrack: true });
    expect(card).toContain('<dt>Drawn track</dt><dd>Estimated alignment <span class="chip inferred">inferred track</span></dd>');
    expect(trainCard(car, line, undefined, undefined, true)).not.toContain('Drawn track');
    expect(trainCard(car, line, undefined, undefined, false, { inferredTrack: true })).not.toContain('Drawn track');
  });
  it('labels the Norcross freight illustrative', () => {
    expect(cityFreightCard({ line: 'NS Norcross District' })).toMatch(/NS Norcross District[\s\S]*Simulated on the mapped track <span class="chip illustrative">/);
  });
  it('describes the passage from its record, never from the line name', () => {
    const card = cityFreightCard({ line: 'NS Norcross District', railroad: 'ns', consist: 'Intermodal · 14 cars · 2 locomotives', lead: 'sd70ace' });
    expect(card).toMatch(/Intermodal · 14 cars · 2 locomotives\. EMD SD70ACe lead in an NS-like scheme\. Modelled for this passage <span class="chip illustrative">/);
    expect(card).toContain('sd70ace');
    // A CSX line whose name mentions Norfolk still takes its scheme from the record.
    expect(cityFreightCard({ line: 'Norfolk Street spur', railroad: 'csx', lead: 'gp382' })).toContain('CSX-like scheme');
  });
});

describe('a trip inferred from an expired timetable', () => {
  const projectedFrom = { feed: 'marta', agency: 'MARTA', ended: 20261211 };
  for (const r of [route, { ...route, id: 'marta:route:STREETCAR', mode: 'streetcar', longName: 'Atlanta Streetcar' } as unknown as Route]) {
    it(`names its source on the ${r.mode} card and never says Scheduled`, () => {
      const html = trainCard({ ...train('scheduled'), s: { tier: 'inferred' }, nextInSec: undefined, projectedFrom } as unknown as TrainState, r, undefined, undefined, true);
      expect(html).toContain('Inferred from MARTA’s last published timetable (ended Dec 11) <span class="chip inferred">Inferred</span>');
      expect(html).not.toMatch(/Scheduled|chip scheduled|Timetable;/);
    });
  }
});

describe('crossing, freight and bus cards', () => {
  // Deliberately mixed tiers: each chip must follow its own field, not the card or a view default.
  const chips = (html: string) => Object.fromEntries(
    [...html.matchAll(/<dt[^>]*>(.*?)<\/dt><dd[^>]*>(.*?)<\/dd>/g)].map(([, k, v]) => [k, v!.match(/chip (\w+)">(\w+)</)?.slice(1).join(' ') ?? null]));

  it('tiers each crossing fact from its data', () => {
    const p = { id: 'fra:crossing:1', railroad: 'NS', street: 'A ST', city: 'ATLANTA', position: 'At Grade', dayTrains: 3, nightTrains: 2,
      passengerTrains: 1, trainsTier: 'reported', passengerTier: 'illustrative', maxSpeedMph: 40, maxSpeedTier: 'inferred', railroadTier: 'scheduled' } as unknown as CrossingProps;
    expect(chips(crossingCard(p))).toEqual({ 'Trains / day': 'reported Reported', 'Day · night': 'reported Reported', Passenger: 'illustrative Illustrative',
      'Track speed': 'inferred Inferred', Railroad: 'scheduled Scheduled', 'FRA ID': null });
    // No count on file: from the deep link (null) and from a map click (MapLibre drops the keys).
    for (const none of [null, undefined]) {
      const html = crossingCard({ ...p, dayTrains: none, nightTrains: none, trainsTier: none } as unknown as CrossingProps);
      expect(html).toContain('<dt>Trains / day</dt><dd>Not reported</dd>');
      expect(html).not.toMatch(/~0|Day · night|reported daily average/);
    }
  });
  it('tiers each freight fact from its data', () => {
    const p = { owner: 'NS', rights: ['CSXT'], net: 'M', tpd: 12, tpdTier: 'inferred', tracks: 2, tracksTier: 'reported', rightsTier: 'illustrative' } as unknown as TrackArcProps;
    expect(chips(freightCard(p))).toEqual({ 'Trains / day': 'inferred Inferred', Tracks: 'reported Reported', 'Also runs here': 'illustrative Illustrative' });
    expect(chips(freightCard({ ...p, tpd: null, tpdTier: null }))['Trains / day']).toBeNull();
  });
  it('tiers a bus route from the route, and leaves an unavailable one bare', () => {
    const bus = { id: 'marta:bus:1', at: 0, position: { tier: 'live' }, routeId: { value: 'marta:route:1', tier: 'inferred' } } as unknown as LiveBus;
    expect(busCard(bus, 1000)).toMatch(/class="sub">Route 1 <span class="chip inferred">Inferred</);
    expect(chips(busCard(bus, 1000))).toEqual({ Position: 'live Live' });
    expect(busCard({ ...bus, routeId: undefined }, 1000)).toContain('class="sub">Route unavailable</p>');
  });
});
