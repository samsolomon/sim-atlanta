import { describe, expect, it } from 'vitest';
import type { Service } from '../model/types';
import { inHolidayWindow } from '../city/holiday-lights';
import { FRIDAY, atlanta, feedStart, ordinaryDay } from './feed-days';

/** MARTA's rail calendar as published twice in December 2026: the same week, holidays and end, a later start. */
const calendar = (start: number): Service[] => [
  { id: '3', days: 0b0100000, start, end: 20270416, added: [], removed: [] },
  { id: '4', days: 0b1000000, start, end: 20270416, added: [], removed: [] },
  { id: '5', days: 0b0011111, start, end: 20270416, added: [], removed: [20261224, 20261225, 20261231, 20270101, 20270118] },
  ...[20261224, 20261225, 20261231, 20270101, 20270118].map((d) => ({ id: 'holiday' + d, days: 0, start, end: 20270416, added: [d], removed: [] })),
];

describe('dates from the feed itself', () => {
  it('takes the first ordinary weekday and passes over holidays', () => {
    expect(ordinaryDay(calendar(20261212))).toBe(20261218);
    // Christmas is before this feed's first day and New Year's Day is a holiday, so the third Friday.
    expect(ordinaryDay(calendar(20261226), FRIDAY)).toBe(20270108);
    expect(ordinaryDay(calendar(20261226), 0)).toBe(20261228);
    expect(ordinaryDay(calendar(20270116), 0)).toBe(20270125); // not Martin Luther King Jr. Day
    expect(feedStart(calendar(20261226))).toBe(20261226);
  });
  it('passes over the dates a caller rules out', () => {
    // Christmas decor is up from 27 November to 31 December.
    expect(ordinaryDay(calendar(20261212), 0, inHolidayWindow)).toBe(20270104);
    expect(ordinaryDay(calendar(20261226), 0, inHolidayWindow)).toBe(20270104);
  });
  it('fails when the feed has no such day, and never falls back to a holiday', () => {
    const short = calendar(20261226).map((s) => ({ ...s, end: 20270102, added: s.added.filter((d) => d <= 20270102) }));
    expect(() => ordinaryDay(short)).toThrow(/No ordinary weekday 4/);
  });
  it('reads Atlanta wall-clock times in winter and summer', () => {
    expect(atlanta(20270108, '14:02').toISOString()).toBe('2027-01-08T19:02:00.000Z');
    expect(atlanta(20270409, '17:41:20').toISOString()).toBe('2027-04-09T21:41:20.000Z');
    expect(atlanta(20270108, '00:30').toISOString()).toBe('2027-01-08T05:30:00.000Z');
  });
});
