import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { slotPlanes } from '../terrain/openings';
import type { TransportRun } from '../terrain/transport-data';
import { Builder, type P2 } from '../vignette/geom';
import { CLEARANCE_M, COVERED_SPANS, bedAlong, coveredIntervals, drawUndercrofts, undercroftPlans, undercroftRuns, undercroftSlots, UNDERCROFTS } from './undercroft';

const vignette = new URL('../../public/data/scene/downtown/vignette.json', import.meta.url);
const staged = existsSync(vignette);
const scene = staged ? JSON.parse(readFileSync(vignette, 'utf8')) as {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  terrainTransport: { rail: TransportRun[] };
} : null;
const drawn = () => scene!.terrainTransport.rail.filter(r => r.cls === 'standard_gauge');
const flat = () => -10;
const near = (a: P2, b: P2, d: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;

/**
 * Every rail end that meets neither another run nor a board edge. Ported from #663's
 * rail-portals test: with the covered spans drawn, only real ends of track should remain.
 */
function looseEnds(rail: readonly TransportRun[], bounds: { minX: number; maxX: number; minZ: number; maxZ: number }) {
  const edge = ([x, z]: P2) => x < bounds.minX + 6 || x > bounds.maxX - 6 || z < bounds.minZ + 6 || z > bounds.maxZ - 6;
  const out: P2[] = [];
  rail.forEach((r, i) => {
    for (const at of [r.pts[0], r.pts[r.pts.length - 1]]) {
      if (edge(at)) continue;
      if (rail.some((s, k) => k !== i && s.pts.some(q => near(q, at, 2.5)))) continue;
      out.push(at);
    }
  });
  return out;
}

/** Real ends of track on the downtown board (OSM, read 2026-11-27). */
const TERMINI: { at: P2; why: string }[] = [
  { at: [-370.73, -619.97], why: 'yard track 973262179 runs on as a disused track (1051329138), which City hides' },
  { at: [-624.08, -1275.41], why: 'spur 874501025 ends 40 m past its switch onto 874501026, drawn on the north band' },
];

describe('undercroft fixture', () => {
  it('names every covered span once, under one deck each', () => {
    const used = UNDERCROFTS.flatMap(u => u.spans);
    expect(used).toHaveLength(COVERED_SPANS.length);
    for (const span of COVERED_SPANS) expect(used.filter(p => near(p, span.pts[0], 1))).toHaveLength(1);
  });

  it.skipIf(!staged)('meets the drawn freight runs at both ends of every span, to the centimetre', () => {
    const ends = drawn().flatMap(r => [r.pts[0], r.pts[r.pts.length - 1]]);
    for (const span of COVERED_SPANS)
      for (const p of [span.pts[0], span.pts[span.pts.length - 1]])
        expect(Math.min(...ends.map(q => Math.hypot(q[0] - p[0], q[1] - p[1])))).toBeLessThan(0.01);
  });
});

describe('undercroft runs', () => {
  // The fixture fillets source corners (undercroft_rail.py), so a span can run up to ~0.2 m
  // shorter than the gap measured on the raw axis; the train's distance scales over it.
  it.skipIf(!staged)('fill the CSX freight gaps, so the train runs on under the decks', () => {
    const runs = undercroftRuns(undercroftPlans(flat), drawn());
    const csx = runs.filter(r => r.freightS);
    expect(csx).toHaveLength(4);
    for (const r of csx) {
      let len = 0;
      for (let i = 1; i < r.pts.length; i++) len += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]);
      expect(Math.abs(Math.abs(r.freightS![1] - r.freightS![0]) - len)).toBeLessThan(0.2);
    }
    // Norfolk Southern has no illustrative train yet: its covered spans carry no distances.
    expect(runs.filter(r => r.name?.startsWith('Norfolk')).every(r => !r.freightS)).toBe(true);
  });

  it('ride a straight grade between the two mouths', () => {
    const plans = undercroftPlans((x) => x / 100);
    for (const plan of plans) for (const t of plan.tracks) {
      expect(bedAlong(t, 0)).toBeCloseTo(t.span.pts[0][0] / 100, 6);
      expect(bedAlong(t, t.line.length)).toBeCloseTo(t.span.pts[t.span.pts.length - 1][0] / 100, 6);
      const run = undercroftRuns([plan], [])[plan.tracks.indexOf(t)];
      const mid = t.line.at(t.line.length / 2);
      expect(run.bedAt!(mid.x, mid.z)).toBeCloseTo(bedAlong(t, t.line.length / 2), 3);
    }
  });

  it.skipIf(!staged)('leave no rail end in the middle of the board but the real ends of track', () => {
    const rail = [...drawn(), ...undercroftRuns(undercroftPlans(flat), drawn())];
    const loose = looseEnds(rail, scene!.bounds);
    expect(loose.filter(p => !TERMINI.some(t => near(t.at, p, 1)))).toEqual([]);
    // With the fix reverted (no covered runs) the deck mouths are loose again.
    expect(looseEnds(drawn(), scene!.bounds).length).toBeGreaterThan(TERMINI.length + 8);
  });
});

describe('undercroft curvature', () => {
  it('keeps every covered span at a radius long freight cars can take', () => {
    // A 23.4 m well car on 19.2 m truck centres swings L²/8R off its envelope: 0.35 m at 131 m.
    for (const span of COVERED_SPANS) {
      const p = span.pts;
      for (let k = 1; k < p.length - 1; k++) {
        expect(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1])).toBeGreaterThan(0.01);
      }
      expect(span.minRadius === null || span.minRadius! >= 130).toBe(true);
    }
  });
});

describe('undercroft joins', () => {
  it.skipIf(!staged)('leave every CSX mouth on the heading of the drawn freight track', () => {
    // A kink at the join swings a long car off the rails even when both sides are smooth.
    const freight = drawn().filter(r => r.freightS);
    for (const r of undercroftRuns(undercroftPlans(flat), drawn()).filter(r => r.freightS)) {
      for (const [p0, p1] of [[r.pts[0], r.pts[1]], [r.pts[r.pts.length - 1], r.pts[r.pts.length - 2]]]) {
        const run = freight.find(f => near(f.pts[0], p0, 0.01) || near(f.pts[f.pts.length - 1], p0, 0.01))!;
        const [a, b] = near(run.pts[0], p0, 0.01) ? [run.pts[0], run.pts[1]] : [run.pts[run.pts.length - 1], run.pts[run.pts.length - 2]];
        const u = [a[0] - b[0], a[1] - b[1]], v = [p1[0] - p0[0], p1[1] - p0[1]];
        const deg = Math.acos((u[0] * v[0] + u[1] * v[1]) / Math.hypot(u[0], u[1]) / Math.hypot(v[0], v[1])) * 180 / Math.PI;
        expect(deg, `join at ${p0}`).toBeLessThan(2);
      }
    }
  });
});

describe('undercroft structure', () => {
  it('cuts valid terrain slots that stop at the soffit', () => {
    const slots = undercroftSlots(undercroftPlans(flat));
    expect(slots.length).toBeGreaterThan(100);
    for (const s of slots) {
      expect(() => slotPlanes(s)).not.toThrow();
      expect(s.cutHeightM).toBeCloseTo(CLEARANCE_M + 0.35, 6);
    }
  });

  it('covers a terrain deck only where the ground stands a clearance over the bed', () => {
    const plan = undercroftPlans(flat).find(p => p.spec.id === 'csx-ctr')!;
    expect(coveredIntervals(plan, () => -10 + CLEARANCE_M + 1)).toEqual([[0, plan.axis.line.length]]);
    expect(coveredIntervals(plan, () => -10 + 2)).toEqual([]);
  });

  it('draws finite geometry with columns clear of every track', () => {
    const plans = undercroftPlans(flat);
    const b = new Builder();
    const rail = undercroftRuns(plans, []);
    const ground = { sample: () => 313.8, manifest: { vertical: { sceneZeroNavd88M: 323.8 } } };
    const garage = { id: 'g', h: 9, rings: [[[-260, -300], [-190, -300], [-190, -190], [-260, -190]] as P2[]] };
    const stats = drawUndercrofts(b, plans, [garage], () => -14, rail, ground, false);
    expect(b.pos.every(Number.isFinite)).toBe(true);
    expect(stats.columns).toBeGreaterThan(60);
    // Every column stands clear of every track centreline (a 3.2 m car plus margin).
    const clear = (x: number, z: number) => Math.min(...rail.flatMap(r => r.pts.slice(1).map((q, i) => {
      const a = r.pts[i], dx = q[0] - a[0], dz = q[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(a[0] + t * dx - x, a[1] + t * dz - z);
    })));
    expect(stats.columnsAt).toHaveLength(stats.columns);
    expect(Math.min(...stats.columnsAt.map(([x, z]) => clear(x, z)))).toBeGreaterThanOrEqual(2.9);
    // Low thins the column bays.
    const low = drawUndercrofts(new Builder(), plans, [garage], () => -14, rail, ground, true);
    expect(low.columns).toBeLessThan(stats.columns);
  });

  it('holds a garage soffit a full clearance over the track bed, not the lowest ground', () => {
    // Ground at -18 under the garage, the bed at -10: the soffit must stand at -3, not -11.
    const plans = undercroftPlans(flat);
    const b = new Builder();
    const ground = { sample: () => 305.8, manifest: { vertical: { sceneZeroNavd88M: 323.8 } } };
    const ring: P2[] = [[-260, -300], [-190, -300], [-190, -190], [-260, -190]];
    drawUndercrofts(b, plans, [{ id: 'g', h: 9, rings: [ring] }], () => -18, undercroftRuns(plans, []), ground, false);
    const inside = (x: number, z: number) => x >= -260 && x <= -190 && z >= -300 && z <= -190;
    // Soffit vertices, by the soffit colour as the builder stores it.
    const ref = new Builder();
    ref.tri([0, 0, 0], [1, 0, 0], [0, 0, 1], '#8b867c');
    let low = 0, soffits = 0;
    for (let i = 0; i < b.pos.length; i += 3) {
      const [x, y, z] = [b.pos[i], b.pos[i + 1], b.pos[i + 2]];
      if (!inside(x, z) || [0, 1, 2].some(k => Math.abs(b.col[i + k] - ref.col[k]) > 1e-6)) continue;
      soffits++;
      if (y < -10 + CLEARANCE_M - 1e-6) low++;
    }
    expect(soffits).toBeGreaterThan(0);
    expect(low).toBe(0);
  });
});
