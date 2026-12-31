import { expect, it } from 'vitest';
import type { TrainState } from '../../model/types';
import type { Bridge } from './bridge';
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
    people.emit(noon, 2138, -10586, 140 ** 2, (_, pose, y) => {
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
