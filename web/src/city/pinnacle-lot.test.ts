import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { pointInRing, segDist, type P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import { groundMap } from '../terrain/ground-map';
import { COURT_PLAY, COURT_SURROUND, PAVEMENT, paintPinnacleLot, pinnacleCourts, pinnacleLot } from './pinnacle-lot';

const edge = (p: P2) => Math.min(...pinnacleLot.map((a, i) => segDist(p[0], p[1], a, pinnacleLot[(i + 1) % pinnacleLot.length])));
const inside = ([x, z]: P2) => pointInRing(x, z, pinnacleLot);

afterEach(() => vi.unstubAllGlobals());

describe('Pinnacle Lot', () => {
  it('is on the ground map, over mapped grass and under the mapped drive', () => {
    const paints: string[] = [];
    const ctx: Record<string, unknown> = new Proxy({ fillStyle: '', strokeStyle: '' } as Record<string, unknown>, {
      get: (state, name: string) => name in state ? state[name] : () => {
        if (name === 'fill' || name === 'fillRect') paints.push(`fill ${state.fillStyle}`);
        if (name === 'stroke') paints.push(`stroke ${state.strokeStyle}`);
      },
    });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
    groundMap({ bounds: { minX: -1000, maxX: 1800, minZ: -4900, maxZ: -4100 }, rail: [], buildings: [], points: {},
      ground: [{ kind: 'grass', name: null, sub: null, rings: [[[-329, -4790], [-208, -4790], [-208, -4573], [-329, -4573]]] }],
      roads: [{ cls: 'service', name: null, bridge: false, tunnel: false, pts: [[-390, -4585], [-295, -4590]] }] }, 'low').dispose();
    const grass = paints.indexOf('fill #b7c298'), asphalt = paints.indexOf(`fill ${PAVEMENT}`);
    expect(grass).toBeGreaterThanOrEqual(0);
    expect(asphalt).toBeGreaterThan(grass);
    expect(paints.filter(p => p === `fill ${COURT_PLAY}`)).toHaveLength(3);
    expect(paints.lastIndexOf(`stroke ${PAL.asphalt}`)).toBeGreaterThan(paints.lastIndexOf(`fill ${COURT_PLAY}`));
  });

  // The north kerb is read off the NAIP picture of 8 October 2023 (pipeline/prototypes/pinnacle-lot/trace.py); the
  // south end is the mapped walk the pavement runs to. Each pair straddles its edge by 3 m, so an outline that
  // moves further than that fails.
  it.each([['north', -333.3, -4595.8, 1], ['south', -343.7, -4482, -1]])('keeps its %s end within 3 m of the aerial', (_, x, z, inward) => {
    expect(inside([x, z + 3 * inward])).toBe(true);
    expect(inside([x, z - 3 * inward])).toBe(false);
  });

  it('holds the mapped drive round its west, north and east sides, which does not come from the aerial', () => {
    const drive: P2[] = [[-483, -4497], [-390, -4585], [-370, -4590], [-295, -4590], [-256, -4503], [-243, -4494]];
    for (const p of drive) {
      expect(inside(p), String(p)).toBe(true);
      expect(edge(p), String(p)).toBeLessThan(10);
    }
  });

  it('keeps three separate courts inside the asphalt', () => {
    expect(pinnacleCourts).toHaveLength(3);
    for (const { surround: [a, b, c, d], court: [e, f, g, h] } of pinnacleCourts) {
      for (const p of [[a, b], [c, b], [c, d], [a, d]] as P2[]) expect(inside(p)).toBe(true);
      expect(e > a && f > b && g < c && h < d).toBe(true);
    }
    const [first, second, third] = pinnacleCourts.map(c => c.surround);
    expect(first[2]).toBeLessThan(second[0]);
    expect(second[2]).toBeLessThan(third[0]);
  });

  it('uses court colours the winter lawn fade leaves alone', () => {
    // `veg` in landscape/dormancy.ts, on linear colour.
    for (const hex of [COURT_SURROUND, COURT_PLAY]) {
      const { r, g, b } = new THREE.Color(hex);
      expect((g - r) / g <= .02 || (g - b) / g <= .08, hex).toBe(true);
    }
  });

  it('paints only on the board that holds it', () => {
    const calls: string[] = [];
    const ctx = new Proxy({}, { get: (_, name) => () => calls.push(String(name)), set: () => true }) as CanvasRenderingContext2D;
    paintPinnacleLot(ctx, { bounds: { minX: -1000, maxX: 1800, minZ: -4100, maxZ: -3300 } });
    expect(calls).toHaveLength(0);
    paintPinnacleLot(ctx, { bounds: { minX: -1000, maxX: 1800, minZ: -4900, maxZ: -4100 } });
    expect(calls.filter(c => c === 'fillRect')).toHaveLength(6);
  });
});
