import { describe, expect, it } from 'vitest';
import { confidence, confidenceWords, controlRows } from './status';

const live = { realTime: true, rail: 'live' as const };

describe('confidence line', () => {
  it('reads Live only at the real present with the live feed up', () => {
    expect(confidence(live, true)).toEqual({ tier: 'live', skyModelled: true, shifted: false });
    expect(confidenceWords(confidence(live, true))).toEqual(['Live']);
  });
  it('names a bus-only outage, retains Timetable on a dual outage and returns to Live', () => {
    expect(confidenceWords(confidence(live, true), 'scheduled')).toEqual(['Live trains · timetable buses']);
    expect(confidenceWords(confidence({ realTime: true, rail: 'down' }, true), 'scheduled')).toEqual(['Timetable']);
    expect(confidenceWords(confidence(live, true))).toEqual(['Live']);
    expect(confidenceWords(confidence(live, true), 'inferred')).toEqual(['Live trains · inferred buses']);
    expect(confidenceWords(confidence(live, false), 'scheduled')).toEqual(['Live trains · timetable buses', 'illustrative sky']);
  });
  it('never reads Live on a shifted clock, even if the feed is up', () => {
    const c = confidence({ realTime: false, rail: 'live' }, true);
    expect(c.tier).toBe('timetable');
    expect(c.skyModelled).toBe(false);
    expect(c.shifted).toBe(true);
    expect(confidenceWords(c)).toEqual(['Timetable', 'illustrative sky']);
  });
  it('reads Timetable at the present while the feed connects or is down', () => {
    expect(confidence({ realTime: true, rail: 'connecting' }, true).tier).toBe('timetable');
    expect(confidence({ realTime: true, rail: 'down' }, true).tier).toBe('timetable');
  });
  it('separates live trains from an unobserved sky', () => {
    expect(confidenceWords(confidence(live, false))).toEqual(['Live', 'illustrative sky']);
    expect(confidenceWords(confidence(live, true, true))).toEqual(['Live', 'illustrative sky']);
    expect(confidence(live, false).skyModelled).toBe(false);
  });
});

describe('weather words on the card', () => {
  it('never says "reported": the modelled sky of the present adds no word', () => {
    for (const c of [confidence(live, true), confidence({ realTime: true, rail: 'down' }, true), confidence({ realTime: false, rail: 'live' }, false)])
      expect(confidenceWords(c).join(' ')).not.toMatch(/reported/);
  });
});

describe('controls list', () => {
  const rows = (v: 'map' | 'city' | 'models', touch: boolean) => controlRows(v, touch);
  const keys = (v: 'map' | 'city' | 'models') => rows(v, false).flatMap((r) => r.keys?.flat() ?? []);
  it('offers only what works in the view', () => {
    expect(keys('city')).toEqual(expect.arrayContaining(['W', '↑', 'Q', 'E', '+', '−']));
    expect(keys('map')).not.toContain('Q'); // keys don't turn the Map
    expect(keys('models')).not.toContain('W'); // nor move a model
    expect(rows('models', false).map((r) => r.action)).toEqual(['Rotate', 'Zoom']);
    expect(rows('city', false).find((r) => r.action === 'Inspect')?.how).toBe('Click a train or bus');
    // The Map's click also opens a freight line's card (main.ts: the freight-hit layer).
    expect(rows('map', false).find((r) => r.action === 'Inspect')?.how).toBe('Click a train, bus, crossing or freight line');
    expect(rows('map', true).find((r) => r.action === 'Inspect')?.how).toBe('Tap a train, bus, crossing or freight line');
  });
  it('matches the input', () => {
    for (const v of ['map', 'city', 'models'] as const) {
      expect(rows(v, true).some((r) => r.keys)).toBe(false);
      expect(rows(v, true).map((r) => r.how).join()).not.toMatch(/click|scroll|trackpad/i);
    }
  });
});



import { atlantaDate, dayDiff, placeLabel, skyLabel, sliderValue } from './status';

describe('subject card helpers', () => {
  it('names the sky plainly', () => {
    expect(skyLabel({ cloud: 0, rain: 0, fog: 0, snow: 0 }).label).toBe('Clear');
    expect(skyLabel({ cloud: 1, rain: 1, fog: .4, snow: 0 }).label).toBe('Storm');
    expect(skyLabel({ cloud: 1, rain: .75, fog: .25, snow: 0 }).label).toBe('Rain');
    expect(skyLabel({ cloud: .7, rain: 0, fog: .9, snow: 0 }).label).toBe('Fog');
  });
  it('reads Metro Atlanta past neighbourhood scale', () => {
    expect(placeLabel('Downtown', 2000)).toBe('Downtown');
    expect(placeLabel('Downtown', 20000)).toBe('Metro Atlanta');
    expect(placeLabel('Georgia', 90000)).toBe('Georgia');
    expect(placeLabel(null, 100)).toBe(null);
  });
  it('clamps the slider to ±12 h', () => {
    expect(sliderValue(0, 0)).toBe(0);
    expect(sliderValue(150 * 60_000, 0)).toBe(150);
    expect(sliderValue(-30 * 3_600_000, 0)).toBe(-720);
  });
  it('counts Atlanta calendar days, after midnight UTC included', () => {
    // 11:30 PM Eastern on Nov 20 is already Nov 21 in UTC.
    expect(atlantaDate(Date.parse('2026-11-21T04:30:00Z'))).toBe('2026-11-20');
    expect(dayDiff('2026-11-20', '2026-11-23')).toBe(3);
    expect(dayDiff('2026-11-23', '2026-11-20')).toBe(-3);
  });
});

import { sameTimeOnDate } from './status';

describe('date picker', () => {
  it('keeps the wall-clock time across DST and late-evening UTC dates', () => {
    // 11:30 PM EST Sat Mar 7 → Mon Mar 9 (EDT) at 11:30 PM.
    const t = sameTimeOnDate(Date.parse('2026-03-08T04:30:00Z'), '2026-03-09');
    expect(new Date(t).toISOString()).toBe('2026-03-10T03:30:00.000Z');
    expect(atlantaDate(t)).toBe('2026-03-09');
    // 10:00 AM EDT Oct 30 → Nov 2 (EST) still 10:00 AM.
    expect(new Date(sameTimeOnDate(Date.parse('2026-10-30T14:00:00Z'), '2026-11-02')).toISOString()).toBe('2026-11-02T15:00:00.000Z');
  });
});

describe('loading', () => {
  it('never reads Live while City builds, and says no scene word', () => {
    const c = confidence({ realTime: true, rail: 'live' }, true, false, true);
    expect(c.tier).toBe('loading');
    expect(confidenceWords(c)).toEqual([]);
  });
});
