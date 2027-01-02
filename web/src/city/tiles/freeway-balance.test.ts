import { describe, expect, it } from 'vitest';
import { runSync } from '../../core/slice';
import { bounds } from '../../square-board/sections';
import type { TerrainCity } from '../../terrain/transport-data';
import { connectorCourses, ConnectorTraffic, CONNECTOR_TRAFFIC_CAP, CONNECTOR_TRAFFIC_SEED } from '../connector-traffic';
import { connectorTrafficRoutes } from '../connector-traffic-routes';
import { slotsFor, type Slot, type TrafficCourse } from '../road-traffic';
import { balanceByCar } from './freeway-balance-reference';
import { balance, HIGHWAY_DEAL, throughFleet, type Drawn } from './freeway-traffic';

const yes = () => true, drawn: Drawn = { viaduct: yes, strip: yes, west: yes, westBoard: yes, westHeight: () => -56 };
// Cars on the road are flow over speed: 40 mph falls to 21 in the two rush hours (#1283).
const RUSH = 40 / 21;
const LEVELS = [['today', 1], ['4x with rush hour', 4 * RUSH], ['10x with rush hour', 10 * RUSH], ['20x with rush hour', 20 * RUSH]] as const;
const everything = Object.keys(bounds) as (keyof typeof bounds)[];
const SETS = [['downtown and R16', ['downtown', 'r16']], ['every board', everything], ['every board but R16', everything.filter(id => id !== 'r16')]] as [string, (keyof typeof bounds)[]][];
const routesOn = (ids: (keyof typeof bounds)[]) => {
  const [home, ...rest] = ids.map(id => ({ bounds: bounds[id] }) as TerrainCity);
  return connectorTrafficRoutes(home, rest);
};
const same = (slots: readonly Slot[], lanes: readonly TrafficCourse[]) => slots.map(({ lane, phase, threshold, kind }) => [lanes.indexOf(lane), phase, threshold, kind]);

describe.each(LEVELS)('the highway re-deal at %s', (_, times) => {
  const fleet = runSync(throughFleet(drawn, times));
  it.each(SETS)('keeps the cars the car-by-car one kept, in the same order: %s', (_, ids) => {
    const lanes = connectorCourses(routesOn(ids));
    const dealt = slotsFor(lanes, CONNECTOR_TRAFFIC_CAP.high * times, 1, CONNECTOR_TRAFFIC_SEED, 'high');
    const through = fleet.on(ids.map(id => bounds[id])), input = through.deal(dealt, lanes);
    const want = same(balanceByCar(input), lanes);
    expect(want.length).toBeGreaterThan(20 * times);
    expect(same(through.keep(dealt, lanes), lanes)).toEqual(want);

    // Handed back after every car, as a slow machine would: no one step carries the deal, and nothing changes.
    const steps = balance(input, 0);
    let yields = 0, r = steps.next();
    for (; !r.done; r = steps.next()) { expect(r.value).toBe(HIGHWAY_DEAL); yields++; }
    expect(yields).toBeGreaterThan(dealt.length);
    runSync(through.prepare(dealt, lanes));
    expect(same(through.keep(dealt, lanes), lanes)).toEqual(want);

    // Lanes by hours, not cars, are weighed for each car that goes or comes back. Car by car this is far over.
    const moved = dealt.length - want.length + 2 * r.value.back.length + 2;
    expect(r.value.weighed).toBeLessThanOrEqual(moved * 11 * lanes.length);
  }, 60_000);
});

it('works the deal out again when what was prepared is for other boards or cars', () => {
  const fleet = runSync(throughFleet(drawn)), ids: (keyof typeof bounds)[] = ['downtown', 'r16'];
  const lanes = connectorCourses(routesOn(ids)), dealt = slotsFor(lanes, CONNECTOR_TRAFFIC_CAP.high, 1, CONNECTOR_TRAFFIC_SEED, 'high');
  const through = fleet.on(ids.map(id => bounds[id])), want = same(balanceByCar(through.deal(dealt, lanes)), lanes);
  runSync(through.prepare(dealt.slice(0, 60), lanes));
  expect(same(through.keep(dealt, lanes), lanes)).toEqual(want);
  const fewer = dealt.map(slot => ({ ...slot, threshold: slot.threshold * .5 }));
  runSync(through.prepare(fewer, lanes));
  expect(same(through.keep(dealt, lanes), lanes)).toEqual(want);
});

it('hands the layer the deal City prepared, so its constructor does none of it', () => {
  const fleet = runSync(throughFleet(drawn)), ids: (keyof typeof bounds)[] = ['downtown', 'r16'];
  const board = (id: keyof typeof bounds) => ({ city: { bounds: bounds[id], roads: [], buildings: [], rail: [] } as unknown as TerrainCity, roadHeight: () => -56 });
  const hourly = { weekday: Array(24).fill(.05), weekend: Array(24).fill(.05) }, routes = routesOn(ids);
  const options = { ...board('downtown'), neighbors: [board('r16')], hourly, quality: 'high' as const, through: fleet };
  const slots = (layer: ConnectorTraffic) => (layer as unknown as { slots: Slot[] }).slots.map(({ phase, threshold, kind }) => [phase, threshold, kind]);
  const through = fleet.on(ids.map(id => bounds[id])), fresh = new ConnectorTraffic(options, routes), want = slots(fresh);
  let asked = 0;
  const deal = fleet.owns;
  const prepared = [...ConnectorTraffic.dealSteps(options, routes)];
  expect(prepared.length).toBeGreaterThan(1);
  fleet.owns = lane => { asked++; return deal(lane); };
  const joined = new ConnectorTraffic(options, routes);
  fleet.owns = deal;
  expect(slots(joined)).toEqual(want);
  // Once a lane, to leave out those the through cars have. The deal itself would ask of every car and lane.
  expect(asked).toBe(connectorCourses(routes).length);
  expect(through).toBe(fleet.on(ids.map(id => bounds[id])));
  fresh.dispose(); joined.dispose();
});
