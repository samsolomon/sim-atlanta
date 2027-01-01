import { expect, it } from 'vitest';
import { Line } from '../../vignette/geom';
import type { Traveller } from '../walkways';
import type { TrainState } from '../../model/types';
import type { Bridge } from './bridge';
import { frames, sites } from './buckhead-stations';
import { bed, cross, mains, stationZ } from './north-track';
import { mallOpen, StripPeople } from './strip-people';

const clear = { dark: 0, fog: 0, rain: 0, snow: 0 };
const noon = Date.parse('2026-11-20T13:00:00-05:00');

it('uses the centres’ respective Atlanta opening and closing hours', () => {
  expect(mallOpen('lenox', 10, false)).toBe(true);
  expect(mallOpen('phipps', 10, false)).toBe(false);
  expect(mallOpen('lenox', 18, true)).toBe(true);
  expect(mallOpen('phipps', 18, true)).toBe(false);
  expect(mallOpen('lenox', 20, false)).toBe(false);
});

it('clears platform people when rail service stops and all people when the strip unmounts', () => {
  const railAreas = new Map([['sharp', {}]]);
  const bridge = {
    ready: true, mask: [0, 0, 0, -6500], way: {},
    rows: [{ key: 'sharp', coverage: [0, -11200, 3500, -7200] }],
    runtime: { railAreas }, streetHeight: { at: () => null, revision: 1 },
  };
  const people = new StripPeople(bridge as unknown as Bridge, true, true);
  const heights = (trains: TrainState[]) => {
    const levels: number[] = [];
    people.refresh(noon, clear, trains);
    people.emit(noon, { x: 2138, y: 0, z: -10586 }, 140 ** 2, (_, pose, y) => {
      expect(pose.stride).toBe(0);
      levels.push(y);
      return true;
    });
    return levels;
  };
  const active = heights([{ routeId: 'marta:route:RED' } as TrainState]);
  const stopped = heights([]);
  expect(active.length - stopped.length).toBeGreaterThanOrEqual(2);
  expect(stopped).toEqual(heights([]));
  railAreas.clear();
  expect(heights([{ routeId: 'marta:route:RED' } as TrainState])).toEqual([]);
  railAreas.set('sharp', {});
  expect(heights([{ routeId: 'marta:route:RED' } as TrainState])).toEqual(active);
  bridge.ready = false;
  expect(heights([{ routeId: 'marta:route:RED' } as TrainState])).toEqual([]);
});

it('keeps every platform waiting position at least a metre outside the lamp posts', () => {
  const bridge = {
    ready: true, mask: [0, 0, 0, -6500], way: {},
    rows: [{ key: 'sharp', coverage: [0, -11200, 3500, -7200] }],
    runtime: { railAreas: new Map([['sharp', {}]]) },
    streetHeight: { at: () => null, revision: 1 },
  };
  // A clear spring Saturday at 13:00 admits all four waiting spots.
  const ms = Date.parse('2027-04-17T13:00:00-04:00');
  const trains = ['RED', 'GOLD'].map(route => ({ routeId: 'marta:route:' + route } as TrainState));
  const centre = mains.reduce((sum, main) => sum + cross(main.pts, stationZ) / 2, 0);
  const lindberghMasts = [0, 11].flatMap(x =>
    [49, 66, 83].map(u => [centre + .976 * x - .218 * u, stationZ + .976 * u + .218 * x]));
  const buckheadMasts = [-56, -48, -40, -32, -24, -16].map(u => {
    const [x, , z] = frames.buckhead.at(u, 0, 0);
    return [x, z];
  });
  for (const low of [true, false]) {
    const people = new StripPeople(bridge as unknown as Bridge, low, false);
    people.refresh(ms, clear, trains);
    const waitingAt = (x: number, z: number) => {
      const points: { x: number; y: number; z: number }[] = [];
      people.emit(ms, { x, y: 0, z }, 140 ** 2, (person, pose, y) => {
        if (person.speed === 0) points.push({ x: pose.x, y, z: pose.z });
        return true;
      });
      return points;
    };
    const check = (points: ReturnType<typeof waitingAt>, masts: number[][], count: number) => {
      expect(points).toHaveLength(count);
      for (const point of points) for (const [x, z] of masts)
        expect(Math.hypot(point.x - x, point.z - z)).toBeGreaterThanOrEqual(1.16);
    };
    check(waitingAt(...sites.buckhead.centre), buckheadMasts, 4);
    const lindbergh = waitingAt(centre, stationZ + 60);
    expect(lindbergh.every(point => point.y < bed(point.z) + 2)).toBe(true);
    check(lindbergh, lindberghMasts, 8);
    const lenox = waitingAt(...sites.lenox.centre);
    expect(lenox).toHaveLength(4);
    // The only drawn Lenox masts stand on the street or elevated plaza.
    expect(lenox.every(point => point.y < sites.lenox.lower - 1)).toBe(true);
  }
});

it.each([[true, 12], [false, 36]] as const)('draws the nearest accepted sidewalk walkers (Low: %s)', (low, cap) => {
  const eye = { x: 0, y: .85, z: -9000 };
  const bridge = {
    ready: true, mask: [0, 0, 0, -6500],
    streetHeight: { at: (x: number) => x === 2 ? 100 : 0, revision: 1 },
  };
  // Put the farthest first in source order, hide the nearest from the
  // renderer, and put the next-nearest on a much higher surface.
  const sidewalk: Traveller[] = Array.from({ length: cap + 3 }, (_, i) => {
    const x = cap + 3 - i;
    return {
      way: { line: new Line([[x, eye.z], [x, eye.z + 1]]), from: 0, to: 1, trail: false },
      rider: false, phase: 0, speed: 0, size: 1, look: i,
    };
  });
  const people = new StripPeople(bridge as unknown as Bridge, low, true);
  Object.assign(people, { sidewalk, groups: [] });
  people.refresh(noon, clear, []);
  const visible: number[] = [];
  people.emit(noon, eye, 140 ** 2, (_, pose) => {
    if (pose.x === 1) return false;
    visible.push(pose.x);
    return true;
  });
  expect(visible).toEqual(Array.from({ length: cap }, (_, i) => i + 3));
});
