import { describe, expect, it } from 'vitest';
import { allStopsHTML, trainCard } from './card';
import { followStatusHTML } from './follow-line';
import type { LiveBus, Projection, TrainState } from '../model/types';

const train = (tier: 'live' | 'scheduled' | 'inferred', extra: Partial<TrainState> = {}) => ({
  id: 't1', pathId: 'test-track', routeId: 'marta:route:RED', headsign: 'RED NORTHBOUND TO NORTH SPRINGS STATION',
  s: { tier }, observedAt: Date.now() - 20_000, ...extra,
}) as unknown as TrainState;
const projectedFrom = { agency: 'MARTA', ended: 20261201 } as unknown as Projection;

/** The chip in the card's Position row. */
const rowChip = (t: TrainState) =>
  trainCard(t, undefined, undefined, undefined, true).match(/<dt>Position<\/dt><dd>.*?(<span class="chip [^<]*<\/span>)<\/dd>/)![1];

const following = (t: TrainState, matched = false) =>
  ({ active: true, matched, tier: t.s.tier, vehicle: { kind: 'train', id: t.id } });
const finding = (t?: TrainState) => ({ train: () => t, bus: () => undefined });

describe('follow line position tier', () => {
  const cases: [string, TrainState, string][] = [
    ['live, placed between reports', train('live'), 'inferred">Inferred'],
    ['live, raw location', train('live', { pathId: '' }), 'live">Live'],
    ['live, raw and undated', train('live', { pathId: '', observedAt: undefined }), 'reported">Reported'],
    ['expired timetable', train('inferred', { projectedFrom }), 'inferred">Inferred'],
    ['timetable (shifted clock)', train('scheduled'), 'scheduled">Scheduled'],
  ];
  // The tunnel, cover and out-of-view notes change the text only.
  const notes = ['Following train', 'Underground · mapped tunnel · following its alignment above ground',
    'Under cover · following the route above ground', 'Train out of view · following its position above ground'];
  it.each(cases)('%s shows the Position row’s own chip', (_, t, chipText) => {
    expect(rowChip(t)).toBe(`<span class="chip ${chipText}</span>`);
    for (const note of notes)
      for (const matched of [false, true]) {
        const line = followStatusHTML(note, following(t, matched), finding(t));
        expect(line.split(' · position ')).toEqual([expect.any(String), rowChip(t)]);
        if (t.s.tier === 'live' && t.pathId) expect(line).not.toContain('chip live');
      }
  });
  it('claims no position tier without a train or after the follow ends', () => {
    const t = train('live');
    expect(followStatusHTML('Following train', following(t), finding())).toBe('Following train');
    expect(followStatusHTML('Follow ended · trip unavailable', { ...following(t), active: false }, finding(t)))
      .toBe('Follow ended · trip unavailable');
    expect(followStatusHTML('', following(t), finding(t))).toBe('');
  });
  it('gives a bus its card’s chip and freight illustrative', () => {
    const bus = { position: { tier: 'reported' } } as unknown as LiveBus;
    const follow = (kind: string) => ({ active: true, matched: false, tier: 'live', vehicle: { kind, id: 'x' } });
    const find = { train: () => undefined, bus: () => bus };
    expect(followStatusHTML('Following bus', follow('bus'), find)).toContain('chip reported');
    expect(followStatusHTML('Following train', follow('freight'), find)).toContain('chip illustrative');
  });
});

describe('matched line', () => {
  it.each([['live', 'live feed'], ['scheduled', 'timetable'], ['inferred', 'timetable']] as const)(
    'names where a %s match came from, without calling its position that', (tier, from) => {
      const t = train(tier);
      const line = followStatusHTML('Following train', following(t, true), finding(t));
      expect(line).toContain(`matched to the nearest train in the ${from} <span class="chip inferred">`);
      expect(line).not.toContain('live train');
    });
});

describe('All stops note', () => {
  const stops = [{ name: 'Five & Points', inSec: 30 }, { name: 'Garnett', inSec: 120 }];
  const nextChip = (t: TrainState) =>
    trainCard({ ...t, nextStopName: 'Garnett' }, undefined, undefined, undefined).match(/<dt>Next stop<\/dt><dd>.*?(<span class="chip [^<]*<\/span>)/)![1];
  it.each([train('scheduled'), train('inferred', { projectedFrom }), train('inferred')])(
    'chips timed stops as the Next stop row does', (t) => {
      const html = allStopsHTML(t, stops);
      expect(html).toContain(`<p class="a2-stops-note">${nextChip(t)} `);
      expect(html).toContain(t.s.tier === 'inferred' ? 'repeat the last published' : 'from the published timetable');
      expect(html).toContain('<span>Five &amp; Points</span><span>arriving</span>');
    });
  it('claims no tier for a live train’s untimed stops', () => {
    const html = allStopsHTML(train('live'), [{ name: 'Garnett', inSec: null }]);
    expect(html).not.toContain('chip');
    expect(html).toContain('without times');
  });
});
