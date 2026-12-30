import { describe, expect, it } from 'vitest';
import { sweep } from '../../../scripts/rail-kit/canterbury-clearance';
import { Builder } from '../../vignette/geom';
import { CANTERBURY_START, drawBuckheadBores, GOLD_JOIN, NORTH_GRADE_TIE, NORTH_PORTALS, NORTH_PORTAL_BACKS, NORTH_PORTAL_BACKDROP, RED_JOIN, SOUTH_HOOD_BACK, trackRing, trackRings } from './buckhead-bores';
import { railSection, type Branch } from './buckhead-track';
import { drawCanterbury } from './canterbury';

const groundAt = () => -64;

function railLine(branch: Branch, side: 0 | 1, south: number, north: number) {
  const points = trackRings(branch, side, south, north).map(({x, z, head}): [number, number, number] => [x, head, z]);
  const length = points.slice(1).reduce((sum, p, i) => sum + Math.hypot(...p.map((v, k) => v - points[i][k])), 0);
  return { points, length };
}

describe('Buckhead bores and Canterbury track', () => {
  it('keeps the revised bore grade on both tracks and at the existing south hood backs', () => {
    for (const side of [0, 1] as const) {
      expect(trackRing('GOLD', side, -8040).bed + 323.8).toBeCloseTo(262.59, 8);
      expect(trackRing('GOLD', side, SOUTH_HOOD_BACK).bed + 323.8).toBeCloseTo(259.867, 8);
      expect(trackRing('GOLD', side, NORTH_GRADE_TIE).bed + 323.8).toBeCloseTo(264.69, 8);
    }
  });

  for (const detail of ['far', 'low', 'high'] as const) {
    it(`uses the shared ${detail} rings at all four ends without closing the cut`, () => {
      const b = new Builder();
      drawCanterbury(b, detail, groundAt);
      const at = (point: number[]) => {
        for (let i = 0; i < b.pos.length; i += 3) {
          if (Math.abs(b.pos[i] - point[0]) < 1e-8 && Math.abs(b.pos[i+1] - point[1]) < 1e-8 && b.pos[i+2] === point[2]) return true;
        }
        return false;
      };
      for (const branch of ['GOLD', 'RED'] as const) {
        const join = branch === 'GOLD' ? GOLD_JOIN : RED_JOIN;
        const { left, right } = railSection(branch, join);
        for (const p of [left, right]) {
          const edges = [[-1.6, 0], [1.6, 0]];
          if (detail !== 'far') for (const offset of [-.7625, -.6725, .6725, .7625]) edges.push([offset, .07]);
          for (const [u, y] of edges) expect(at([p.x + u / Math.abs(p.dz), p.bed + y, join])).toBe(true);
          if (branch === 'RED' && detail !== 'far') {
            const limits = p === left ? [-3, 2.85] : [-2.85, 3];
            for (const u of limits) expect(at([p.x + u / Math.abs(p.dz), p.bed - 1.45, join])).toBe(true);
          }
        }
      }
      for (let i = 0; i < b.pos.length; i += 9)
        expect([2, 5, 8].every(k => b.pos[i+k] === GOLD_JOIN)).toBe(false);
    });
  }

  it('keeps both far ribbons on the surveyed bed from each mouth to the switch', () => {
    const spans: number[][][] = [];
    drawBuckheadBores({ quad(a, b, c, d) { spans.push([a, b, c, d]); } }, 'far');
    expect(spans.length * 2).toBe(58);
    for (const side of [0, 1] as const) {
      let z: number = NORTH_PORTALS[side];
      while (z > CANTERBURY_START) {
        // sweepRails orders each face north to south, with the west edge first.
        const centre = trackRing('GOLD', side, z).x;
        const [a, b, c, d] = spans.find(face => face[1][2] === z && Math.abs((face[1][0] + face[2][0]) / 2 - centre) < .001)!;
        expect(a[2]).toBeLessThan(z);
        // Original survey spans can already exceed 70 m. Only merged chords are capped.
        const rings = trackRings('GOLD', side, z, a[2]);
        if (rings.length > 2) expect(z - a[2]).toBeLessThanOrEqual(70);
        for (const ring of rings) {
          const t = (ring.z - z) / (a[2] - z);
          const half = 1.6 / Math.abs(ring.dz);
          expect(Math.abs(b[0] + t * (a[0] - b[0]) - (ring.x - half))).toBeLessThanOrEqual(.22);
          expect(Math.abs(c[0] + t * (d[0] - c[0]) - (ring.x + half))).toBeLessThanOrEqual(.22);
          expect(Math.abs(b[1] + t * (a[1] - b[1]) - ring.bed)).toBeLessThanOrEqual(.12);
        }
        z = a[2];
      }
      expect(z).toBe(CANTERBURY_START);
    }
  });

  it('places only the two visual tunnel backs on the solid-to-outline planes', () => {
    const screens: number[][][] = [];
    drawBuckheadBores({ quad(a, b, c, d, colour) {
      if (colour === NORTH_PORTAL_BACKDROP) screens.push([a, b, c, d]);
    }}, 'low');
    expect(screens).toHaveLength(2);
    for (const side of [0, 1] as const) {
      expect(NORTH_PORTAL_BACKS[side]).toBe(NORTH_PORTALS[side] + 1);
      expect(screens[side].every(p => p[2] === NORTH_PORTAL_BACKS[side])).toBe(true);
    }
  });

  it('uses the shared ballast colours and one-metre High sleepers across the open approach', () => {
    const sleepers = new Set<number>();
    const colours = new Set<unknown>();
    drawBuckheadBores({ quad(a, b, c, d, colour) {
      const zs = [a, b, c, d].map(p => p[2]);
      const lo = Math.min(...zs), hi = Math.max(...zs);
      if (lo > -8130 || hi < -8138) return;
      colours.add(colour);
      if (colour === '#65594f' && lo >= -8138 && hi <= -8130) {
        expect(hi - lo).toBeCloseTo(.22);
        sleepers.add(Math.floor(lo));
      }
    }}, 'high');
    expect([...sleepers].sort((a, b) => a - b)).toEqual([-8138, -8137, -8136, -8135, -8134, -8133, -8132, -8131]);
    expect(colours).toEqual(new Set(['#898375', '#d4cebf', '#65594f']));
  });

  it.each(['low', 'high'] as const)('seats every exposed switch ballast edge on %s', detail => {
    const terrain = (x: number, z: number) => -52 + (x - 2600) * .01 + (z + 8640) * .008;
    const ballast: number[][][] = [], returns = new Map<string, number[][]>();
    const key = (a: number[], b: number[]) => JSON.stringify([a, b].sort((p, q) => p[2] - q[2]));
    drawCanterbury({ quad(a, b, c, d, colour) {
      if ([a, b, c, d].some(p => p[2] > -8640 || p[2] < -8750)) return;
      if (colour === '#786d5e' || colour === '#898375') ballast.push([a, b, c, d]);
      if (colour === '#968c77') returns.set(key(a, b), [d, c]);
    }}, detail, terrain);
    expect(ballast.length).toBeGreaterThan(0);
    expect(returns.size).toBe(2 * ballast.length);
    for (const [a, b, c, d] of ballast) for (const [start, end] of [[a, b], [c, d]]) {
      const feet = returns.get(key(start, end));
      expect(feet).toBeDefined();
      for (const [x, y, z] of feet!) expect(y).toBeCloseTo(terrain(x, z) - .08);
    }
    for (const seam of [-8640, -8750]) {
      expect(ballast.some(quad => quad.some(p => p[2] === seam))).toBe(true);
    }
  });

  it('follows a terrain dip between switch formation vertices without moving the ballast', () => {
    const ground = (_x: number, z: number) => -52 - Math.max(0, 1 - Math.abs(z + 8641.7) / .9);
    let nearDip = 0;
    drawCanterbury({ quad(a, b, c, d, colour) {
      if (colour !== '#968c77' || Math.min(a[2], b[2]) > -8641.7 || Math.max(a[2], b[2]) < -8641.7) return;
      nearDip++;
      for (let i = 0; i <= 100; i++) {
        const t = i / 100, z = d[2] + t * (c[2] - d[2]);
        const y = d[1] + t * (c[1] - d[1]);
        expect(y).toBeLessThanOrEqual(ground(0, z));
      }
    }}, 'low', ground);
    expect(nearDip).toBe(4);
  });

  it.each(['low', 'high'] as const)('keeps CQ400 envelopes clear in both directions on %s', detail => {
    const b = new Builder();
    // Physical clearance excludes the inset where the solid mesh changes to an outline.
    drawBuckheadBores({ quad(a, c, d, e, colour) {
      if (colour !== NORTH_PORTAL_BACKDROP) b.quad(a, c, d, e, colour);
    }}, detail, groundAt);
    drawCanterbury(b, detail, groundAt);
    const geometry = b.geometry();
    try {
      for (const branch of ['GOLD', 'RED'] as const) for (const side of [0, 1] as const) {
        for (const [south, north] of [[-8050, -8160], [-8870, -9220]]) {
          const { points, length } = railLine(branch, side, south, north);
          for (const direction of [-1, 1] as const) {
            const result = sweep(points, length, direction, geometry, 1);
            expect(result.hits.slice(0, 3), `${branch}/${side}/${south}/${direction}`).toEqual([]);
            expect(result.above).toBeGreaterThanOrEqual(.9);
          }
        }
      }
    } finally {
      geometry.dispose();
    }
  });
});
