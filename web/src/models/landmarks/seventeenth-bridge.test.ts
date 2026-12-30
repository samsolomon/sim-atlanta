import { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { paintedSection, ribbons } from '../../terrain/connector-corridor';
import { segDist } from '../../vignette/geom';
import survey from '../../city/fixtures/seventeenth-street.json';
import { createLandmarkScene } from '../landmark-scene';
import { Builder } from '../../vignette/geom';
import { BRIDGE_ZERO, bridgeGround, CITY_PIER_TRIANGLES, cityBridge, deckPoint, drawBridgePiers, pierFeet, SHAFT_FOOT_RADIUS } from './seventeenth-bridge';

describe('17th Street Bridge pier study', () => {
  it("takes exactly City's piers off the front of City's own buffers", () => {
    const { pos } = cityBridge();
    // Pier triangles reach the ground; nothing after them in the deck loop's first span does.
    const depth = (t: number) => Math.min(...[0, 1, 2].map(k => pos[9 * t + 3 * k + 1] - bridgeGround(pos[9 * t + 3 * k], pos[9 * t + 3 * k + 2])));
    for (let row = 0; row < 5; row++) expect(Math.abs(depth(row * 90))).toBeLessThan(.3);
    for (let t = CITY_PIER_TRIANGLES; t < CITY_PIER_TRIANGLES + 20; t++) expect(depth(t)).toBeGreaterThan(5);
  });

  it.each([true, false])('keeps one draw and leaves everything but the piers unchanged (low=%s)', low => {
    const after = createLandmarkScene('seventeenth-bridge', low), before = createLandmarkScene('seventeenth-bridge-before', low);
    expect(after.draws).toBe(1);
    expect(before.draws).toBe(1);
    const piers = new Builder();
    drawBridgePiers(piers, bridgeGround, low);
    const positions = (m: typeof after) => (m.group.children[0] as Mesh).geometry.getAttribute('position').array;
    expect(positions(after).slice(piers.pos.length)).toEqual(positions(before).slice(CITY_PIER_TRIANGLES * 9));
    expect(after.triangles - before.triangles).toBeLessThanOrEqual(low ? 200 : 900);
    after.dispose();
    before.dispose();
  });

  it('meets the deck at 276.25 m on the east end row', () => {
    for (const f of [0, 1]) expect(deckPoint(survey.rows.length - 1, f, 0)[1] + BRIDGE_ZERO).toBeCloseTo(276.25, 3);
  });

  it("stands every shaft clear of City's drawn Connector and ramp lanes", () => {
    const lanes = ribbons.filter(r => r.kind !== 'bridge').flatMap(r => r.rows.map(paintedSection));
    for (const { point: [x, , z] } of pierFeet()) {
      // Each drawn row is a line across a carriageway; rows are at most a few metres apart.
      const gap = Math.min(...lanes.map(row => segDist(x, z, row.inner, row.outer)));
      expect(gap - SHAFT_FOOT_RADIUS, `shaft at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeGreaterThan(3);
    }
  });
});
