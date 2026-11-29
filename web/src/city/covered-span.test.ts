import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { slotPlanes } from '../terrain/openings';
import type { TransportRun } from '../terrain/transport-data';
import { Builder, type P2 } from '../vignette/geom';
import { CLEARANCE_M, COVERED, COVERED_SPANS, PLAZA_NAME, RECESS_M, bedAlong, buildingCover, coveredPlans, coveredRuns, coveredSlots, coveredSpanData, drawCoveredSpans, drawPlazaEdges, fitRecesses, plazaFor, plazaYields } from './covered-span';

const vignette = new URL('../../public/data/scene/downtown/vignette.json', import.meta.url);
const staged = existsSync(vignette);
const scene = staged ? JSON.parse(readFileSync(vignette, 'utf8')) as {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  terrainTransport: { rail: TransportRun[] };
} : null;
const drawn = () => scene!.terrainTransport.rail.filter(r => r.cls === 'standard_gauge');
const flat = () => -10;
const near = (a: P2, b: P2, d: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;

/** Every rail end that meets neither another run nor a board edge (ported from #663). */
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
const TERMINI: P2[] = [[-370.73, -619.97], [-624.08, -1275.41]];

describe('covered-span fixture', () => {
  it('names every covered span once, under one lid each', () => {
    const used = COVERED.flatMap(u => u.spans);
    expect(used).toHaveLength(COVERED_SPANS.length);
    for (const span of COVERED_SPANS) expect(used.filter(p => near(p, span.pts[0], 1))).toHaveLength(1);
  });

  it.skipIf(!staged)('meets the drawn freight runs at both ends of every span, to the centimetre', () => {
    const ends = drawn().flatMap(r => [r.pts[0], r.pts[r.pts.length - 1]]);
    for (const span of COVERED_SPANS)
      for (const p of [span.pts[0], span.pts[span.pts.length - 1]])
        expect(Math.min(...ends.map(q => Math.hypot(q[0] - p[0], q[1] - p[1])))).toBeLessThan(0.01);
  });

  it('keeps every span at a radius long freight cars can take', () => {
    // A 23.4 m well car on 19.2 m truck centres swings L²/8R off its envelope: 0.35 m at 131 m.
    for (const span of COVERED_SPANS) expect(span.minRadius === null || span.minRadius >= 130).toBe(true);
  });
});

describe('covered runs', () => {
  // The fixture fillets source corners, so a span can run ~0.2 m shorter than its raw gap.
  it.skipIf(!staged)('fill the CSX freight gaps, so the train stays continuous under the lids', () => {
    const runs = coveredRuns(coveredPlans(flat, drawn()), drawn());
    const csx = runs.filter(r => r.freightS);
    expect(csx).toHaveLength(4);
    for (const r of csx) {
      let len = 0;
      for (let i = 1; i < r.pts.length; i++) len += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]);
      expect(Math.abs(Math.abs(r.freightS![1] - r.freightS![0]) - len)).toBeLessThan(0.2);
    }
    expect(runs.filter(r => r.name?.startsWith('Norfolk')).every(r => !r.freightS)).toBe(true);
  });

  it.skipIf(!staged)('draw track only into a portal recess, and none under a lid carried past the mouths', () => {
    const runs = coveredRuns(coveredPlans(flat, drawn()), drawn());
    expect(runs.filter(r => r.freightS).every(r => r.drawEnds === RECESS_M)).toBe(true);
    expect(runs.filter(r => r.name?.startsWith('Norfolk')).every(r => r.drawEnds === 0)).toBe(true);
  });

  it('ride a straight grade between the two mouths', () => {
    const plans = coveredPlans((x) => x / 100);
    for (const plan of plans) for (const t of plan.tracks) {
      const run = coveredRuns([plan], [])[plan.tracks.indexOf(t)];
      const mid = t.line.at(t.line.length / 2);
      expect(run.bedAt!(mid.x, mid.z)).toBeCloseTo(bedAlong(t, t.line.length / 2), 3);
    }
  });

  it.skipIf(!staged)('leave no rail end in the middle of the board but the real ends of track', () => {
    const rail = [...drawn(), ...coveredRuns(coveredPlans(flat, drawn()), drawn())];
    expect(looseEnds(rail, scene!.bounds).filter(p => !TERMINI.some(t => near(t, p, 1)))).toEqual([]);
    expect(looseEnds(drawn(), scene!.bounds).length).toBeGreaterThan(TERMINI.length + 8);
  });

  it.skipIf(!staged)('leave every CSX mouth on the heading of the drawn freight track', () => {
    const freight = drawn().filter(r => r.freightS);
    for (const r of coveredRuns(coveredPlans(flat, drawn()), drawn()).filter(r => r.freightS)) {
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

describe('covered-span lids and portals', () => {
  it.skipIf(!staged)('carry the NS lid to the extents Sam marked, a portal at each end', () => {
    const ns = coveredPlans(flat, drawn()).find(p => p.spec.id === 'ns-gwcc-plaza')!;
    const zs = ns.portals.map(p => p.z).sort((a, b) => a - b);
    expect(zs[0]).toBeCloseTo(-792, -1);
    // South: short of the Centennial Olympic Park Dr bridge and its footbridges (z -193 to -227).
    expect(zs[1]).toBeLessThan(-228);
    expect(zs[1]).toBeGreaterThan(-245);
    // Each portal heads into its lid.
    const mid = ns.axis.at(ns.axis.length / 2);
    for (const p of ns.portals) expect((mid.x - p.x) * p.dx + (mid.z - p.z) * p.dz).toBeGreaterThan(0);
  });

  it('cuts one valid slot per portal, up to the opening top', () => {
    const plans = coveredPlans(flat);
    const slots = coveredSlots(plans);
    expect(slots).toHaveLength(plans.length * 2);
    for (const s of slots) {
      expect(() => slotPlanes(s)).not.toThrow();
      expect(s.cutHeightM).toBeCloseTo(CLEARANCE_M + 0.4, 6);
    }
  });

  it('draws finite lids and portals, a lid only where nothing covers the track', () => {
    const plans = coveredPlans(flat);
    const open = drawCoveredSpans(new Builder(), plans, () => -14, () => false, false);
    expect(open.portals).toBe(10);
    expect(open.lidM).toBeGreaterThan(500);
    // Ground already over the deck, or a building over the whole span: portals only.
    const buried = drawCoveredSpans(new Builder(), plans, () => 5, () => false, false);
    expect(buried.lidM).toBe(0);
    const roofed = drawCoveredSpans(new Builder(), plans, () => -14, () => true, false);
    expect(roofed.lidM).toBe(0);
    const b = new Builder();
    const low = drawCoveredSpans(b, plans, () => -14, () => false, true);
    expect(b.pos.every(Number.isFinite)).toBe(true);
    // Low thins the lid stations.
    expect(low.triangles).toBeLessThan(open.triangles);
  });

  it('cuts no recess slot into a building footprint (its foundation would fall through)', () => {
    const plans = coveredPlans(flat);
    const p = plans[0].portals[0];
    const box: P2[] = [[p.x - 4, p.z - 4], [p.x + 4, p.z - 4], [p.x + 4, p.z + 4], [p.x - 4, p.z + 4]];
    expect(coveredSlots(plans, [{ rings: [box] }])).toHaveLength(plans.length * 2 - 1);
    expect(plans[0].portals[0].depth).toBeLessThan(2);
    // A footprint at the far end of a recess shortens its slot instead of dropping it.
    const far = [p.x + p.dx * 9, p.z + p.dz * 9];
    const back: P2[] = [[far[0] - 1, far[1] - 1], [far[0] + 1, far[1] - 1], [far[0] + 1, far[1] + 1], [far[0] - 1, far[1] + 1]];
    const slots = coveredSlots(plans, [{ rings: [back] }]);
    expect(slots).toHaveLength(plans.length * 2);
    const first = slots[0], len = Math.hypot(first.end[0] - first.start[0], first.end[2] - first.start[2]) - 1;
    expect(len).toBeGreaterThanOrEqual(2);
    expect(len).toBeLessThan(RECESS_M);
    // The recess (back wall, track and treads) ends where its slot does.
    expect(plans[0].portals[0].depth + 0.5).toBeCloseTo(len, 6);
    // A CSX span's track and treads stop at its shallower recess.
    const csx = plans[1], q = csx.portals[0], c = [q.x + q.dx * 7, q.z + q.dz * 7];
    fitRecesses([csx], [{ rings: [[[c[0] - 1, c[1] - 1], [c[0] + 1, c[1] - 1], [c[0] + 1, c[1] + 1], [c[0] - 1, c[1] + 1]]] }]);
    expect(q.depth).toBeLessThan(RECESS_M);
    expect(coveredRuns([csx], [])[0].drawEnds).toBeCloseTo(q.depth, 6);
  });

  it('reads a building cover from outer rings', () => {
    const covers = buildingCover([{ rings: [[[0, 0], [10, 0], [10, 10], [0, 10]]] }]);
    expect(covers(5, 5)).toBe(true);
    expect(covers(15, 5)).toBe(false);
  });

  it('hands the ghosts each lid and its portals', () => {
    const data = coveredSpanData(coveredPlans(flat));
    expect(data).toHaveLength(COVERED.length);
    for (const d of data) {
      expect(d.portals).toHaveLength(2);
      expect(d.axis.length).toBeGreaterThan(1);
      expect(d.halfWidth).toBeGreaterThan(3);
    }
  });
});

describe('Georgia International Plaza raised over the NS span', () => {
  it('takes the mapped plaza polygon and stands at the NS deck over its centre', () => {
    const plans = coveredPlans(flat);
    const ring: P2[] = [[-680, -430], [-550, -430], [-550, -330], [-680, -330]];
    const plaza = plazaFor(plans, [{ name: 'Other', rings: [[[0, 0], [1, 0], [1, 1]]] }, { name: PLAZA_NAME, rings: [ring] }])!;
    // Carried north over Andrew Young International Blvd (z ≈ -451).
    expect(Math.min(...plaza.ring.map(p => p[1]))).toBeLessThanOrEqual(-464);
    expect(Math.max(...plaza.ring.map(p => p[1]))).toBe(-330);
    // flat beds at -10: deck = bed + clearance + 1.2 m.
    expect(plaza.top).toBeCloseTo(-10 + CLEARANCE_M + 1.2, 6);
    const [deck, ramp] = plazaYields(plaza);
    expect(deck.grade && ramp.grade).toBe(true);
    // Deck height inside, the ground at its edge (a bank, no spike), full height on the road.
    expect(deck.floor(-615, -400, -15)).toBeCloseTo(plaza.top, 6);
    expect(deck.floor(-680, -400, -15)).toBeCloseTo(-15, 6);
    expect(ramp.floor(-550, -451, -15)).toBeCloseTo(plaza.top, 3);
    expect(ramp.floor(-481, -451, -15)).toBeCloseTo(-15, 0);
    // No bank where the plaza meets its ramp.
    expect(deck.floor(-550, -451, -15)).toBeCloseTo(plaza.top, 6);
    // Without a mapped polygon it falls back to the OSM park's outline.
    expect(plazaFor(plans)!.ring.length).toBe(4);
  });

  it('leaves the lid to the plaza where they overlap', () => {
    const plans = coveredPlans(flat);
    const plaza = plazaFor(plans)!;
    const onPlaza = buildingCover([{ rings: [plaza.ring] }]);
    const without = drawCoveredSpans(new Builder(), plans, () => -14, () => false, false);
    const withPlaza = drawCoveredSpans(new Builder(), plans, () => -14, onPlaza, false);
    expect(withPlaza.lidM).toBeLessThan(without.lidM - 80);
  });

  it('draws retaining edges down to lower ground, with an open west edge, and none where ground is level', () => {
    const plaza = plazaFor(coveredPlans(flat))!;
    const b = new Builder();
    expect(drawPlazaEdges(b, plaza, () => -14)).toBeGreaterThan(50);
    expect(b.pos.every(Number.isFinite)).toBe(true);
    expect(drawPlazaEdges(new Builder(), plaza, () => plaza.top)).toBe(0);
  });
});
