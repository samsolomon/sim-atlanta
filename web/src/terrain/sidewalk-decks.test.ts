import { describe, expect, it } from 'vitest';
import { attachSidewalks, BAND, inBand, NARROW } from './sidewalk-decks';
import { roadWidth, type TransportRun } from './transport-data';

const road: TransportRun = { kind: 'bridge', cls: 'primary', pts: [[0, 0], [200, 0]] };
const half = roadWidth(road) / 2;
const walk = (z: number, over: Partial<TransportRun> = {}): TransportRun =>
  ({ kind: 'bridge', cls: 'footway', sub: 'sidewalk', pts: [[20, z], [180, z]], ...over });

describe('sidewalks on road bridges (OSM 636114863, Spring Techwood Connector)', () => {
  it('first release: merges a sidewalk just outside a road deck as part of it, with no band; farther out, not', () => {
    expect(NARROW).toBe(true);
    // One on each side, a metre outside the edge: both taken in by the road deck.
    const a = walk(half + 1), b = walk(-(half + 1));
    const { byRoad, attached } = attachSidewalks([road, a, b], [road]);
    expect(attached.has(a)).toBe(true);
    expect(attached.has(b)).toBe(true);
    expect(byRoad.size).toBe(0);
    // 2.5 m out it would need a band (the follow-up): drawn as before.
    const out = walk(half + 2.5);
    const r = attachSidewalks([road, out], [road]);
    expect(r.attached.has(out)).toBe(false);
  });

  it('leaves a footbridge clear of any road deck, a sidewalk on the ground, and a plain path as they are', () => {
    const far = walk(half + 9), ground = walk(half + 1, { kind: 'ground' }), path = walk(half + 1, { sub: undefined });
    expect(attachSidewalks([road, far, ground, path], [road]).attached.size).toBe(0);
  });

  it('draws a sidewalk only partly beside a road as before, and lists it', () => {
    // Beside the road for 60 m, then away from it for 100 m.
    const partly: TransportRun = { kind: 'bridge', cls: 'footway', sub: 'sidewalk', pts: [[20, half + 1], [80, half + 1], [80, half + 101]] };
    const { attached, notMerged, byRoad } = attachSidewalks([road, partly], [road]);
    expect(attached.has(partly)).toBe(false);
    expect(notMerged).toEqual([partly]);
    expect(byRoad.size).toBe(0);
  });

  it('first release: a sidewalk with a tail off the bridge draws as before (tails come in a follow-up)', () => {
    expect(NARROW).toBe(true);
    // 80 m beside the road, then a 30 m tail turning away.
    const tail: TransportRun = { kind: 'bridge', cls: 'footway', sub: 'sidewalk', pts: [[20, half + 1], [100, half + 1], [100, half + 31]] };
    const { attached, remainders, notMerged } = attachSidewalks([road, tail], [road]);
    expect(attached.has(tail)).toBe(false);
    expect(remainders).toHaveLength(0);
    expect(notMerged).toEqual([tail]);
  });

  it('merges a sidewalk along one road split into joined ways (Spring Techwood), even renamed, not across two roads', () => {
    const a: TransportRun = { kind: 'bridge', cls: 'primary', name: 'X', pts: [[0, 0], [100, 0]] };
    const b: TransportRun = { kind: 'bridge', cls: 'primary', name: 'X', pts: [[100, 0], [200, 0]] };
    const w = walk(half + 1);
    const split = attachSidewalks([a, b, w], [a, b]);
    expect(split.attached.has(w)).toBe(true);
    // Renamed past the join, it's the same road; a different class, or a gap between them, isn't.
    expect(attachSidewalks([a, { ...b, name: 'Y' }, w], [a, { ...b, name: 'Y' }]).attached.has(w)).toBe(true);
    const c: TransportRun = { ...b, cls: 'secondary' };
    expect(attachSidewalks([a, c, w], [a, c]).attached.has(w)).toBe(false);
    const gap: TransportRun = { ...b, pts: [[101, 0], [200, 0]] };
    expect(attachSidewalks([a, gap, w], [a, gap]).attached.has(w)).toBe(false);
  });

  it('gives a sample to the deck whose edge is nearest: inside the road beats beside a parallel ramp', () => {
    // A ramp 2 m outside the road's edge: the sidewalk is within the road, nearer the ramp's centreline.
    const ramp: TransportRun = { kind: 'bridge', cls: 'service', pts: [[0, half + 4], [200, half + 4]] };
    const inRoad = walk(half - 0.5);
    const { attached, byRoad } = attachSidewalks([road, ramp, inRoad], [road, ramp]);
    expect(attached.has(inRoad)).toBe(true);
    expect(byRoad.has(ramp)).toBe(false);
  });

  it('takes in a sidewalk lying within the road deck itself (a measured deck), with no band', () => {
    const on = walk(half - 1);
    const { attached, byRoad, remainders } = attachSidewalks([road, on], [road]);
    expect(attached.has(on)).toBe(true);
    expect(byRoad.size).toBe(0);
    expect(remainders).toHaveLength(0);
  });

  it('first release: not a sidewalk ending near its road deck’s outer end (it meets the next deck there)', () => {
    const toEnd: TransportRun = { kind: 'bridge', cls: 'footway', sub: 'sidewalk', pts: [[20, half + 1], [195, half + 1]] };
    expect(attachSidewalks([road, toEnd], [road]).attached.has(toEnd)).toBe(false);
    // Ending 9 m short, between two 2 m samples (station 191): its own end is checked, not the last sample.
    const between: TransportRun = { kind: 'bridge', cls: 'footway', sub: 'sidewalk', pts: [[20, half + 1], [191, half + 1]] };
    expect(attachSidewalks([road, between], [road]).attached.has(between)).toBe(false);
  });

  it('never pairs a crossing walkway, nor a road deck draw() will not draw', () => {
    // At 45° to the road, within the deck and its 1.5 m edge zone all along: only the heading test can reject it.
    const across: TransportRun = { kind: 'bridge', cls: 'footway', sub: 'sidewalk', pts: [[100, half - 1.4], [102.6, half + 1.2]] };
    expect(attachSidewalks([road, across], [road]).attached.size).toBe(0);
    expect(attachSidewalks([road, walk(half + 1)], []).attached.size).toBe(0);
  });
});
