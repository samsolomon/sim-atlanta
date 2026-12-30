import { describe, expect, it } from 'vitest';
import { columnOffsets, PIER_SPAN_M, pierStations, placePierSteps, placePiers, spanFor, supportMatrices, type PierDeck } from './piers';
import type { TransportRun } from './transport-data';

const run = (pts: [number, number][], cls = 'secondary', sub?: string): TransportRun => ({ kind: 'bridge', cls, sub, pts });
const deck = (r: TransportRun, y = 10, width = 10): PierDeck => ({ run: r, deckAt: () => y, depthM: 0.95, widthM: width, span: spanFor(r) });

describe('piers and bents (road kit, primitive 2)', () => {
  it('spaces supports at most one nominal span apart and keeps clear of the deck ends', () => {
    const s = pierStations(100, 25, () => true);
    expect(s.length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < s.length; i++) expect(s[i] - (s[i - 1] ?? 0)).toBeLessThanOrEqual(25);
    expect(100 - s.at(-1)!).toBeLessThanOrEqual(25);
    expect(s.every(x => x >= 6 && x <= 94)).toBe(true);
  });
  it('slides a station off a blocked footprint, and sets none on a deck one span long', () => {
    const blocked = (s: number) => s < 20 || s > 24;
    for (const s of pierStations(60, 25, blocked)) expect(blocked(s)).toBe(true);
    expect(pierStations(25, 25, () => true)).toEqual([]);
  });
  it('requires both clear straddle feet, extends the cap and keeps the ordinary slide', () => {
    const r = run([[0, 0], [0, -140]], 'motorway');
    r.pierLayout = { straddles: [[80, -11, 9]] };
    const supports = (limit: number) => placePiers({
      decks: [deck(r, 15, 21)], ground: () => 0,
      clear: (x, z) => z >= -40 || z <= -105 || (Math.abs(x) > 5 && x < limit),
    });
    expect(supports(9).map(p => p.z)).toEqual([-40, -105]);
    const placed = supports(10);
    expect(placed.map(p => p.z)).toEqual([-40, -105, -80]);
    expect(placed[2].feet.map(f => f.x)).toEqual([-11, 9]);
    expect(placed[2].capWidth).toBeCloseTo(23.2);
  });
  it('yields inside a blocked span and resumes at the same footprint', () => {
    const decks = [deck(run([[0, 0], [0, -300]]))];
    let probes = 0;
    const steps = placePierSteps({ decks, ground: () => 0, clear: (_, z) => { probes++; return z <= -200; } });
    let step = steps.next();
    expect(probes).toBeGreaterThan(0);
    expect(probes).toBeLessThan(20);
    while (!step.done) step = steps.next();
    expect(step.value.map(p => p.z)).toEqual([-200, -225, -250, -275]);
  });
  it('retains a valid footprint if a carve changes the sampler during a yield', () => {
    let height: number | null = 0;
    const steps = placePierSteps({ decks: [deck(run([[0, 0], [0, -300]]))], ground: () => height, clear: () => true });
    let step = steps.next();
    expect(step.value).toBe('pier search');
    height = null;
    while (!step.done) step = steps.next();
    expect(step.value.length).toBeGreaterThan(0);
    expect(step.value.every(s => s?.feet[0]?.y === 0)).toBe(true);
  });
  it('uses the class spans: mainline 40 m, ramps 30 m, streets 25 m', () => {
    expect(spanFor(run([[0, 0], [1, 0]], 'motorway'))).toBe(PIER_SPAN_M.mainline);
    expect(spanFor(run([[0, 0], [1, 0]], 'motorway', 'link'))).toBe(PIER_SPAN_M.link);
    expect(spanFor(run([[0, 0], [1, 0]]))).toBe(PIER_SPAN_M.street);
  });
  it('puts one column under a narrow deck and an odd bent under a wide one', () => {
    expect(columnOffsets(10)).toEqual([0]);
    const bent = columnOffsets(30);
    expect(bent.length % 2).toBe(1);
    expect(bent[(bent.length - 1) / 2]).toBeCloseTo(0);
  });
  it('stands columns square to the deck, from the terrain to the underside, only where clear and high enough', () => {
    const r = run([[0, 0], [0, -80]]);
    const supports = placePiers({ decks: [deck(r)], ground: () => 0, clear: (x, z) => !(z < -35 && z > -45) });
    expect(supports.length).toBeGreaterThan(0);
    for (const sp of supports) {
      expect(sp.z < -35 && sp.z > -45).toBe(false);
      expect(sp.top).toBeCloseTo(10 - 0.95);
      expect(sp.heading).toBeCloseTo(Math.PI); // the deck runs toward -z
    }
    // A deck under 2.5 m above the ground gets none.
    expect(placePiers({ decks: [deck(r, 3)], ground: () => 0, clear: () => true })).toEqual([]);
    expect(supportMatrices(supports).length).toBe(16 * supports.reduce((n, s) => n + s.feet.length + (s.capWidth ? 1 : 0), 0));
  });
});
