import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { P2 } from '../vignette/geom';
import { GroundGrid } from './grid';
import { deckOutline, drawRailDeck, railDeck, railStructures, type RailStructure } from './rail-structures';
import type { TransportRun } from './transport-data';

const root = new URL('../../public/data/scene/', import.meta.url);
const boards = existsSync(root) ? readdirSync(root).filter(b => existsSync(new URL(`${b}/vignette.json`, root)) && existsSync(new URL(`${b}/ground.i16`, root))) : [];
const downtown = boards.includes('downtown');

function load(board: string) {
  const dir = new URL(`${board}/`, root);
  const v = JSON.parse(readFileSync(new URL('vignette.json', dir), 'utf8')) as { terrainTransport?: { rail: TransportRun[] } };
  const m = JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8'));
  const grid = new GroundGrid(m, Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
  const zero = m.vertical.sceneZeroNavd88M as number;
  const end = (p: P2) => { const y = grid.sample(...p); return y !== null && Number.isFinite(y) ? y - zero : null; };
  return { rail: v.terrainTransport?.rail ?? [], end };
}

function inside(ring: readonly P2[], x: number, z: number) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

describe('rail viaducts as structures', () => {
  it.skipIf(!downtown)('groups the six tracks over the Connector into one structure', () => {
    const st = railStructures(load('downtown').rail);
    const big = st.find(s => s.runs.length === 6)!;
    expect(Math.hypot(big.ox - 772, big.oz - 531)).toBeLessThan(10);
    expect(big.s1 - big.s0).toBeGreaterThan(120);
  });

  it.skipIf(!downtown)('levels the Connector viaduct at the shelf either side of the cut, not on its slope', () => {
    const { rail, end } = load('downtown');
    const big = railStructures(rail).find(s => s.runs.length === 6)!;
    const deck = railDeck(big, rail, (x, z) => end([x, z]))!;
    // The ground 10-40 m beyond either end is level at -9.7 to -9.8 (DEM, 2026-11-29).
    for (const level of deck.levels) expect(Math.abs(level + 9.75)).toBeLessThan(0.3);
    expect(deck.fills.length).toBeGreaterThan(0);
  });

  // The sweep: every rail viaduct on every staged board.
  for (const board of boards) it(`${board}: every viaduct deck is level across, clears what it spans, and meets its approaches`, () => {
    const { rail, end } = load(board);
    for (const st of railStructures(rail)) {
      const deck = railDeck(st, rail, (x, z) => end([x, z]))!;
      const filled = (x: number, z: number) => {
        const f = deck.fills.find(f => inside(f.ring, x, z));
        return f ? f.level : end([x, z]);
      };
      for (const row of deckOutline(st)) {
        const at = (c: number) => [st.ox + st.dx * row.s - st.dz * c, st.oz + st.dz * row.s + st.dx * c] as P2;
        expect(Math.abs(deck.surface(...at(row.lo)) - deck.surface(...at(row.hi)))).toBeLessThan(0.01);
      }
      // Track ends inside the outline ride the slab; past each end of the deck the approach is
      // filled to the deck's level (or already stands there) under every track's approach.
      for (const [row, beyond] of [[deck.rows[0], -2], [deck.rows[deck.rows.length - 1], 2]] as const)
        for (let c = row.lo + 1; c <= row.hi - 1; c += 1) {
          const p: P2 = [st.ox + st.dx * (row.s + beyond) - st.dz * c, st.oz + st.dz * (row.s + beyond) + st.dx * c];
          const y = filled(...p);
          expect(y === null || y > deck.surface(...p) - 0.35, `${board} beyond ${p}: ground ${y} deck ${deck.surface(...p)}`).toBe(true);
        }
      // Rail viaducts here span streets and the Connector: the slab's underside (0.93 m under the
      // tread) clears the ground under its middle third by a road's 5 m or more.
      if (st.s1 - st.s0 > 60) for (let s = st.s0 + (st.s1 - st.s0) / 3; s < st.s1 - (st.s1 - st.s0) / 3; s += 2) {
        const p: P2 = [st.ox + st.dx * s, st.oz + st.dz * s];
        expect(deck.surface(...p) - 0.93 - end(p)!).toBeGreaterThan(5);
      }
    }
  });

  it('draws one closed, upward-facing deck with parapets over a split', () => {
    const runs = [
      { kind: 'bridge', cls: 'standard_gauge', pts: [[0, 0], [60, 0]] as P2[] },
      { kind: 'bridge', cls: 'standard_gauge', pts: [[0, 0], [30, 2], [60, 8]] as P2[] },
    ];
    const [st] = railStructures(runs) as RailStructure[];
    const rows = deckOutline(st);
    // The outline widens through the split, one row to the next, without a step.
    const widths = rows.map(r => r.hi - r.lo);
    expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(6);
    for (let i = 1; i < widths.length; i++) if (rows[i].s > st.s0 + 5 && rows[i].s < st.s1 - 5) expect(Math.abs(widths[i] - widths[i - 1])).toBeLessThan(0.6);
    const quads: number[][][] = [];
    const n = drawRailDeck((a, b, c, d) => quads.push([a, b, c, d]), st, { rows, fills: [], surface: () => 5 }, 'top', 'side');
    expect(quads).toHaveLength(n);
    expect(quads.flat(2).every(Number.isFinite)).toBe(true);
    const tops = quads.filter(q => q.every(v => Math.abs(v[1] - 5.08) < 1e-9));
    for (const [a, b, c] of tops) {
      const u = [b[0] - a[0], b[2] - a[2]], v = [c[0] - a[0], c[2] - a[2]];
      expect(u[1] * v[0] - u[0] * v[1]).toBeGreaterThan(0); // normal y > 0
    }
  });

  it('keeps two bridges end to end apart (an at-grade stretch between them)', () => {
    const runs = [
      { kind: 'bridge', cls: 'standard_gauge', pts: [[0, 0], [30, 0]] as P2[] },
      { kind: 'ground', cls: 'standard_gauge', pts: [[30, 0], [38, 0]] as P2[] },
      { kind: 'bridge', cls: 'standard_gauge', pts: [[38, 0], [68, 0]] as P2[] },
    ];
    expect(railStructures(runs)).toEqual([]);
  });

  it('leaves a single bridge track to its own deck', () => {
    expect(railStructures([{ kind: 'bridge', cls: 'standard_gauge', pts: [[0, 0], [50, 0]] }])).toEqual([]);
  });
});
