import { describe, expect, it } from 'vitest';
import type { Pattern, Service } from '../model/types';
import { matchTurnbacks, terminalTurnbacks, TURNBACK_ID_MARKER, type Terminal, type TerminalCall } from './turnback';

const call = (id: string, time: number, visibleAt = time): TerminalCall => ({ id, time, visibleAt, pathId: 'path', s: 0 });

describe('terminal turns', () => {
  it('claims the latest available inbound once, including after midnight and at the limit', () => {
    const arrivals = [call('early', 85_800), call('late', 86_200), call('later', 89_000)];
    const departures = [call('out2', 86_700), call('impossible', 85_900), call('out1', 86_500), call('too-late', 89_901)];
    expect(matchTurnbacks(arrivals, departures, 120, TURNBACK_ID_MARKER).map(t => t.departure?.id)).toEqual(['out2', 'out1', undefined]);
  });

  it('checks the published departure against the limit and reserves time for the origin dwell', () => {
    const arrival = call('in', 1000);
    expect(matchTurnbacks([arrival], [call('out', 1700, 1050)], 120, TURNBACK_ID_MARKER)[0].departure).toBeUndefined();
    expect(matchTurnbacks([arrival], [call('out', 1901, 1200)], 120, TURNBACK_ID_MARKER)[0].departure).toBeUndefined();
    expect(matchTurnbacks([arrival], [call('out', 1900, 1200)], 120, TURNBACK_ID_MARKER)[0].departure?.visibleAt).toBe(1200);
  });

  it('pairs only terminal patterns on the same effective service day, including exceptions and projection', () => {
    const terminal: Terminal = {
      routeId: 'test:route:GREEN',
      arrival: { stop: 'east-in', bearing: 90 },
      departure: { stop: 'east-out', bearing: 270 },
      minSeconds: 120,
    };
    const pattern = (headsign: string, stops: string[], routeId = terminal.routeId): Pattern => ({
      id: headsign, routeId, pathId: headsign, stops, arr: stops.map((_, i) => 300 * i),
      dep: stops.map((_, i) => 300 * i), dist: stops.map((_, i) => 3000 * i), headsign,
    });
    const patterns = [
      { ...pattern('EASTBOUND', ['west', 'east-in']), headsign: '' },
      pattern('WESTBOUND', ['east-out', 'west']),
      pattern('EASTBOUND', ['east-out', 'east']),
      pattern('WESTBOUND', ['east', 'east-out', 'west']),
      pattern('WESTBOUND', ['east-out', 'west'], 'test:route:BLUE'),
    ];
    const regular: Service = { id: 'regular', days: 127, start: 20261201, end: 20261231, added: [], removed: [20261224] };
    const added: Service = { ...regular, id: 'exception', days: 0, removed: [], added: [20261224] };
    const projection = { agency: 'Test', feed: 'test', ended: 20261231 };
    const read = terminalTurnbacks({
      feed: 'test', tz: 'America/New_York', end: 20261231, patterns, services: [regular, added],
      trips: [[0, 0, 86000, ''], [0, 0, 86000, 'duplicate'],
        [1, 0, 86840, ''], [0, 1, 85900, ''], [1, 1, 86900, ''],
        [1, 0, 120, 'next day'], [2, 0, 86500, ''], [3, 0, 86450, ''], [4, 0, 86510, '']],
    }, terminal, {
      routeId: terminal.routeId, vehicleType: 'rail', headsign: 'East',
      lengthM: { value: 137.4, tier: 'illustrative', source: 'vehicle-types', asOf: '' },
    }, 'test-gtfs', '', projection, path => path === 'EASTBOUND' ? 90 : 270, TURNBACK_ID_MARKER);
    const at = (iso: string) => read(new Date(iso))[1];
    const holiday = at('2026-12-25T00:05:00-05:00');
    expect(holiday.turns).toHaveLength(1);
    expect(holiday.turns[0].departure?.id).toBe('test:trip:1-86900-20261224');
    const projected = at('2027-01-05T00:05:00-05:00');
    expect(projected.train.projectedFrom).toEqual(projection);
    expect(projected.turns).toHaveLength(1);
    expect(projected.turns[0].departure?.id).toBe('test:trip:1-86840-20270104');
    expect(at('2026-12-25T00:05:00-05:00')).toEqual(holiday);
  });
});
