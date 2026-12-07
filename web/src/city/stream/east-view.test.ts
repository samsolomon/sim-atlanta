import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { eastRowSeen, screenShares, type Seen } from './east-view';

const rows = ['a', 'b'], rivals = ['r16'];
const seen = (shares: Record<string, number>, orbitM = 1000): Seen => ({ shares: new Map(Object.entries(shares)), orbitM });
const pick = (s: Seen, resident: string | null = null, loading: string | null = null, under: string | null = null) => eastRowSeen(s, rows, rivals, resident, under, loading);

describe('eastRowSeen', () => {
  it('loads the row the view holds most of, once it covers enough', () => {
    expect(pick(seen({ a: .3, b: .1 }))).toBe('a');
    expect(pick(seen({ a: .05 }))).toBeNull();
    expect(pick(seen({}))).toBeNull();
  });
  it('keeps the mounted row until another covers clearly more', () => {
    expect(pick(seen({ a: .3, b: .4 }), 'a')).toBe('a');
    expect(pick(seen({ a: .3, b: .5 }), 'a')).toBe('b');
    expect(pick(seen({ a: .05 }), 'a')).toBe('a');
    expect(pick(seen({ a: .02, b: .2 }), 'a')).toBe('b');
  });
  it('prefers the row under the target to one that covers only a little more', () => {
    expect(pick(seen({ a: .4, b: .5 }), null, null, 'a')).toBe('a');
    expect(pick(seen({ a: .2, b: .5 }), null, null, 'a')).toBe('b');
  });
  it('holds a row still loading only while it would still load', () => {
    expect(pick(seen({ a: .2, b: .25 }), null, 'a')).toBe('a');
    expect(pick(seen({ a: .05 }), null, 'a')).toBeNull();
  });
  it('starts nothing past 5 km, and keeps a mounted row on screen', () => {
    expect(pick(seen({ a: .3 }, 6000))).toBeNull();
    expect(pick(seen({ a: .01, b: .3 }, 6000), 'a')).toBe('a');
    expect(pick(seen({ b: .3 }, 6000), 'a')).toBeNull();
  });
  it('loads no row from a view that holds more of a board it would push out', () => {
    expect(pick(seen({ a: .12, r16: .2 }), null, 'a')).toBeNull();
    expect(pick(seen({ a: .12, r16: .2 }), null, null, 'a')).toBeNull();
    expect(pick(seen({ a: .2, r16: .5 }))).toBeNull();
    expect(pick(seen({ a: .5, r16: .2 }))).toBe('a');
  });
});

it('measures the screen share of each box the camera looks down on', () => {
  const camera = new THREE.PerspectiveCamera(40, 1.6, 1, 20000);
  camera.position.set(0, 1000, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  const west = { id: 'west', bounds: { minX: -5000, maxX: 0, minZ: -5000, maxZ: 5000 } };
  const away = { id: 'away', bounds: { minX: 4000, maxX: 5000, minZ: -5000, maxZ: 5000 } };
  const shares = screenShares(camera, 0, [west, away], 3000);
  expect(shares.get('west')).toBeCloseTo(.5);
  expect(shares.has('away')).toBe(false);
  // Out of range counts for nothing.
  expect(screenShares(camera, 0, [west], 500).size).toBe(0);
});
