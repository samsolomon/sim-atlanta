import { describe, expect, it } from 'vitest';
import type { TransportRun } from '../terrain/transport-data';
import { eastDeckRuns, seamGate, whiteDecks, type DeckAt } from './placeholder-deck-bake';

const run = (pts: [number, number][], more: Partial<TransportRun> = {}): TransportRun => ({ kind: 'bridge', cls: 'motorway', pts, ...more });
/** A straight deck along z from z0 to z1: tread over x ∈ [x0, x1], height from `y`. */
const deck = (x0: number, x1: number, z0: number, z1: number, y: (z: number) => number): DeckAt =>
  (x, z) => (x >= x0 && x <= x1 && z >= z0 && z <= z1 ? y(z) : null);
const flat = () => 0;

describe('white decks', () => {
  it('reads each stretch\'s height, width and sideways offset from the drawn tread', () => {
    // 12 m of tread, 2 m of it extra on the +x side of the centreline at x 0; a crest at z 50.
    const at = deck(-5, 7, 0, 100, z => 8 - Math.abs(z - 50) / 25);
    const [white, ...rest] = whiteDecks([run([[0, 0], [0, 100]])], at, flat);
    expect(rest).toEqual([]);
    expect(white.width).toBeCloseTo(12, 0);
    // The line moves to the tread's middle, and keeps only the points its height needs.
    expect(white.pts).toEqual([[1, 0, 6], [1, 50, 8], [1, 100, 6]]);
  });

  it('skips walkways, replaced runs, ground runs and stretches that lie on the ground', () => {
    const at = deck(-5, 5, 0, 100, () => 8), low = deck(-5, 5, 0, 100, () => 0.5), line: [number, number][] = [[0, 0], [0, 100]];
    expect(whiteDecks([run(line, { cls: 'footway' }), run(line, { replaced: true }), run(line, { kind: 'ground' })], at, flat)).toEqual([]);
    expect(whiteDecks([run(line)], low, flat)).toEqual([]);
  });

  it('breaks a run where its tread does', () => {
    const at: DeckAt = (x, z) => (Math.abs(x) <= 5 && (z <= 40 || z >= 60) ? 8 : null);
    expect(whiteDecks([run([[0, 0], [0, 100]])], at, flat).map(d => [d.pts[0][1], d.pts.at(-1)![1]])).toEqual([[0, 40], [60, 100]]);
  });
});

describe('seam gate', () => {
  const south = run([[10, 1100], [10, 1200]]), north = run([[10.2, 1000], [10.2, 1100]]);
  const row = { runs: [south], deckAt: deck(4, 16, 1100, 1200, () => 8) };
  const band = (y: number) => ({ runs: [north], deckAt: deck(4, 16, 1000, 1100, () => y) });

  it('passes decks that meet within 0.1 m', () => {
    expect(seamGate(row, band(8.09), 1100)).toMatchObject({ pairs: 1, failures: [] });
  });

  it('fails a step over 0.1 m, anywhere across the width', () => {
    expect(seamGate(row, band(8.2), 1100).failures).toHaveLength(1);
    // Level at the centreline, 0.4 m of crossfall at one edge.
    const tilted: DeckAt = (x, z) => (x >= 4 && x <= 16 && z <= 1100 ? 8 + Math.max(0, x - 10) / 15 : null);
    expect(seamGate(row, { runs: [north], deckAt: tilted }, 1100).failures).toHaveLength(1);
  });

  it('checks a wide deck to its edges', () => {
    // 24 m of tread: level in the middle, 0.4 m high only on the outer 3 m of one side.
    const wide = { runs: [south], deckAt: deck(-2, 22, 1100, 1200, () => 8) };
    const lipped: DeckAt = (x, z) => (x >= -2 && x <= 22 && z <= 1100 ? (x > 19 ? 8.4 : 8) : null);
    expect(seamGate(wide, { runs: [north], deckAt: lipped }, 1100).failures).toHaveLength(1);
  });

  it('fails a row deck with nothing north of it, and a seam no deck crosses', () => {
    expect(seamGate(row, { runs: [], deckAt: () => null }, 1100).failures).toHaveLength(1);
    expect(seamGate({ runs: [], deckAt: () => null }, band(8), 1100)).toMatchObject({ pairs: 0, failures: ['no deck crosses z 1100'] });
  });
});

describe('east rows', () => {
  const run = (name: string, pts: [number, number][], extra = {}) => ({ name, kind: 'bridge', cls: 'secondary', pts, ...extra }) as unknown as TransportRun;

  it('drop only the runs they can\'t gate or draw, not the whole row', () => {
    const runs = [
      run('inland', [[2200, 0], [2300, 0]]),
      // A footway on the west seam used to take every deck in its row with it.
      run('to the seam', [[1800, 10], [1840, 10]], { cls: 'footway' }),
      run('from the seam', [[1900, 20], [1800.2, 20]]),
      run('parkway', [[2700, 30], [2900, 30]], { slidesAtSeam: true }),
    ];
    expect(eastDeckRuns(runs, 1800).map(r => r.name)).toEqual(['inland']);
  });
});
