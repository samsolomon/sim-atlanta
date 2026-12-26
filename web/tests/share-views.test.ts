// The Five Points share picture: its camera and time are what put a train in it (#1281).
import { expect, it } from 'vitest';
import { AT, offsetMin, viewPages } from '../../scripts/share-views.mjs';
import { VIEWS } from '../src/core/search';
import { atlanta } from '../src/testing/feed-days';
import cameras from '../src/ui/share-cameras.json';

const fivePoints = new Map<string, { name: string; cam: string; at?: string }>(viewPages(cameras)).get('view-five-points')!;

it('takes the Five Points picture from the camera and at the second that show a train', () => {
  expect([fivePoints.cam, fivePoints.at]).toEqual(['-68,-98,135,65,350', '14:05:20']);
  const feed = { at: (clock: string) => atlanta(20270104, clock).toISOString() };
  expect(offsetMin(fivePoints, feed, feed.at('14:00'))).toBeCloseTo(5 + 20 / 60, 9);
  expect(offsetMin({ ...fivePoints, at: undefined }, feed, feed.at('14:00'))).toBe(0);
});

it('opens the same camera from search, under a name that promises no train', () => {
  const view = VIEWS.find(v => v.id === 'five-points')!;
  expect(view.cam).toBe(fivePoints.cam);
  // The picture is checked to show a train; the app opens at the visitor's clock, which may not.
  expect([fivePoints.name, view.name]).toEqual(['A train near Five Points', 'The tracks near Five Points']);
});

it('accepts a view time with or without seconds, and nothing else', () => {
  for (const at of ['14:05', '14:05:20', '00:00', '23:59:59']) expect(AT.test(at), at).toBe(true);
  for (const at of ['', '24:00', '14:60', '14:05:60', '9:05', '2:05 PM', '14:05:20.5']) {
    expect(AT.test(at), at).toBe(false);
    expect(() => viewPages({ views: [{ id: 'x', name: 'X', cam: '0,0,0,0,0', at }] }), at).toThrow('not a time');
  }
});
