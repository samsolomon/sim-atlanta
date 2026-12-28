import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { streetcarPosition } from '../city/streetcar-cars';
import { clock } from '../core/clock';
import { TrainSource } from '../core/trains';
import type { LiveMarta } from '../live/marta';
import { pendingTurnbackCard, trainCard } from '../map/card';
import { Schedule } from './engine';

vi.hoisted(() => vi.stubGlobal('location', { search: '' }));

const dir = new URL('../../public/data/ga/', import.meta.url);
const staged = ['routes.json', 'timetable.json', 'vehicle-types.json'].every(file => existsSync(new URL(file, dir)));
const read = (file: string) => JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
const at = (time: string) => new Date(`2027-01-09T${time}-05:00`);
const id = (trip: string) => `marta:trip:${trip}-20270109`;
const inferred = (trip: string) => id(trip).replace(':trip:', ':terminal:');

function setup(live = false) {
  const routes = read('routes.json');
  const schedule = new Schedule(routes, read('timetable.json'), read('vehicle-types.json'));
  const source = new TrainSource(schedule, { available: live, trains: () => [] } as unknown as LiveMarta);
  return { schedule, source, routes };
}

describe.skipIf(!staged)('public terminal timetable continuity', () => {
  it('keeps the King Memorial reference pair on one inferred crossover move and restores either trip ID', () => {
    const { source } = setup();
    const arrived = id('21-50400'), departs = id('22-51240'), connecting = inferred('21-50400');
    expect(source.update(at('14:10:00')).find(t => t.id === arrived)?.s.tier).toBe('scheduled');
    const positions = ['14:10:01', '14:12:44', '14:13:59'].map(time => {
      source.update(at(time));
      const state = source.find(departs);
      expect(state?.id).toBe(connecting);
      expect(source.find(arrived)).toBe(state);
      expect(state?.s.tier).toBe('inferred');
      expect(state?.terminalRail?.points.length).toBeGreaterThan(2);
      return state!;
    });
    expect(positions[1].lon).toBeGreaterThan(positions[0].lon + .001);
    expect(positions[1].lon).toBeGreaterThan(positions[2].lon + .001);
    source.update(at('14:14:00'));
    expect(source.find(connecting)?.id).toBe(departs);
    expect(source.find(connecting)?.s.tier).toBe('scheduled');
  });

  it('keeps the Centennial tram in the gap for rendering and road traffic with the same inferred card', () => {
    const { source, schedule } = setup();
    const time = at('14:16:00');
    const trip = inferred('0-50520');
    source.update(time);
    const held = source.find(id('1-51480'));
    expect(held?.id).toBe(trip);
    expect(held?.s.tier).toBe('inferred');
    expect(source.scheduledStreetcarsAt(time).find(t => t.id === trip)).toEqual(held);
    expect(trainCard(held!, schedule.routes.get(held!.routeId), undefined, undefined))
      .toMatch(/Waiting at Centennial Olympic Park[\s\S]*Estimated movement between timetable trips <span class="chip inferred">Inferred/);
    source.update(at('14:18:00'));
    expect(source.find(trip)?.id).toBe(id('1-51480'));
  });

  it.each([
    ['14:12:00', '21-50400', 'King Memorial'],
    ['14:16:00', '0-50520', 'Centennial Olympic Park'],
  ])('keeps the pending turn’s station when its train ages out during loading (%s)', (time, trip, station) => {
    const { source, schedule } = setup();
    source.update(at(time));
    const pending = source.turnbackFor(inferred(trip));
    expect(pending).toBeDefined();
    source.update(at('23:45:00'));
    expect(source.find(inferred(trip))).toBeUndefined();
    const card = pendingTurnbackCard(pending!, schedule.stops, 'Restoring Follow');
    expect(card).toContain(`<h2>Turning back at ${station}</h2>`);
    expect(card).toContain('<span class="chip inferred">Inferred</span>');
  });

  it('uses the published departure for Dobbs Plaza’s zero-second seam without a second tram', () => {
    const { source } = setup();
    const states = source.update(at('14:02:00'));
    expect(states.some(t => t.id === id('1-49680'))).toBe(false);
    expect(source.find(id('1-49680'))?.id).toBe(id('0-50520'));
    expect(source.find(id('1-49680'))?.s.tier).toBe('scheduled');
  });

  it('uses the mapped depot lead for the unmatched King Historic trip and never claims a departure', () => {
    const { source, routes } = setup();
    const time = at('23:01:25');
    source.update(time);
    const exit = source.find(id('2-82080'));
    expect(exit?.turnback).toBe('exit');
    expect(exit?.s.tier).toBe('inferred');
    expect(source.turnbackFor(exit!.id)?.departure).toBeUndefined();
    const drawn = streetcarPosition(routes, { lon: -84.3757, lat: 33.75 }).at(exit!);
    expect(drawn?.path.line.at(drawn.along).x).toBeLessThan(-250);
    expect(source.scheduledStreetcarsAt(time).find(t => t.id === exit!.id)).toEqual(exit);
    source.update(at('23:01:36'));
    expect(source.find(id('2-82080'))).toBeUndefined();
  });

  it('preserves streetcar estimates when actual heavy-rail reports are available', () => {
    const real = vi.spyOn(clock, 'isRealTime').mockReturnValue(true);
    try {
      const { source } = setup(true);
      const states = source.update(at('14:12:00'));
      expect(states.some(t => t.routeId === 'marta:route:GREEN')).toBe(false);
      expect(source.update(at('14:16:00')).some(t => t.id === inferred('0-50520'))).toBe(true);
    } finally {
      real.mockRestore();
    }
  });
});
