import { describe, expect, it } from 'vitest';
import { freewaySegmentDirection, freewayTrafficAt, streetTrafficProfile, trafficHourBlend } from './traffic-hours';

const directions = ['inbound', 'outbound'] as const;

describe('illustrative freeway traffic', () => {
  it.each([
    ['08:00', 39, 21, 21, 30],
    ['12:00', 15, 55, 15, 55],
    ['17:00', 27, 25, 33, 21],
    ['23:00', 6, 60, 6, 60],
  ])('matches weekday anchors at %s Atlanta time', (time, inDensity, inSpeed, outDensity, outSpeed) => {
    const now = new Date(`2027-01-04T${time}:00-05:00`);
    expect(freewayTrafficAt(now, 'inbound')).toEqual({ density: inDensity, speedMph: inSpeed });
    expect(freewayTrafficAt(now, 'outbound')).toEqual({ density: outDensity, speedMph: outSpeed });
  });

  it('stays bounded and changes by less than 0.25 veh/km/lane and 0.4 mph per minute', () => {
    const start = Date.parse('2027-01-08T00:00:00-05:00'); // Friday through Monday
    for (const direction of directions) {
      let previous = freewayTrafficAt(new Date(start), direction);
      for (let minute = 1; minute <= 4 * 1440; minute++) {
        const current = freewayTrafficAt(new Date(start + minute * 60_000), direction);
        const day = Math.floor(minute / 1440);
        const peak = day === 1 || day === 2 ? 12.5 : direction === 'inbound' ? 39 : 33;
        expect(current.density).toBeGreaterThanOrEqual(4);
        expect(current.density).toBeLessThanOrEqual(peak);
        expect(current.speedMph).toBeGreaterThanOrEqual(21);
        expect(current.speedMph).toBeLessThanOrEqual(60);
        expect(Math.abs(current.density - previous.density)).toBeLessThan(0.25);
        expect(Math.abs(current.speedMph - previous.speedMph)).toBeLessThan(0.4);
        previous = current;
      }
    }
  });

  it.each([
    ['2027-03-14T06:59:59Z', '2027-03-14T07:00:00Z', '2027-03-14T16:00:00Z'],
    ['2027-11-07T05:59:59Z', '2027-11-07T06:00:00Z', '2027-11-07T17:00:00Z'],
  ])('uses Sunday local time across the DST transition at %s', (before, after, noon) => {
    for (const direction of directions) {
      for (const instant of [before, after]) {
        expect(freewayTrafficAt(new Date(instant), direction)).toEqual({ density: 4, speedMph: 60 });
      }
      expect(freewayTrafficAt(new Date(noon), direction)).toEqual({ density: 12.5, speedMph: 55 });
    }
  });

  it('blends within an anchor interval down to sub-minute time', () => {
    expect(freewayTrafficAt(new Date('2027-01-04T09:00:00-05:00'), 'inbound'))
      .toEqual({ density: 35.25, speedMph: 26.3125 });
    expect(freewayTrafficAt(new Date('2027-01-04T09:00:00.500-05:00'), 'inbound').density)
      .toBeLessThan(35.25);
  });
});

it('clamps transition progress and smooths the blend', () => {
  expect([-1, 0, 0.25, 0.5, 0.75, 1, 2].map(trafficHourBlend))
    .toEqual([0, 0, 0.15625, 0.5, 0.84375, 1, 1]);
});

it('exports street density and queue ranges with a scaled daily profile', () => {
  expect(streetTrafficProfile.betweenSignalsVehPerKmPerLaneAt17).toEqual([15, 20]);
  expect(streetTrafficProfile.redQueueVehiclesPerLaneAt17).toEqual([4, 8]);
  expect(streetTrafficProfile.weekday).toContainEqual({ hour: 17, multiplier: 1 });
  expect(streetTrafficProfile.weekday).toContainEqual({ hour: 12, multiplier: 0.5 });
});

it('classifies each segment on an east–west road passing south of Five Points', () => {
  const west = [-1000, 600] as const;
  const closest = [0, 600] as const;
  const east = [1000, 600] as const;

  expect(freewaySegmentDirection(west, closest)).toBe('inbound');
  expect(freewaySegmentDirection(closest, east)).toBe('outbound');
  expect(freewaySegmentDirection(east, closest)).toBe('inbound');
  expect(freewaySegmentDirection(closest, west)).toBe('outbound');
  expect(freewaySegmentDirection(west, east)).toBe('outbound');
});
