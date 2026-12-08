import { describe, expect, it } from 'vitest';
import { decodeEastFar, encodeEastFar } from './east-far-data';
import { farGround, farMasses, farRows, type FarView } from './east-far';
import type { PlaceholderAreaData } from './placeholder-data';

const view = (over: Partial<FarView> = {}): FarView => ({
  orbitM: 600, built: ['east-s7'], blocked: false,
  shares: new Map([['east-s5', .02], ['east-s6', .3], ['east-s7', .4], ['east-s8', .1], ['east-s9', .05]]), ...over,
});

describe('farRows', () => {
  it('holds the built row and the two neighbours most in view', () => {
    expect(farRows(view(), new Set())).toEqual(['east-s7', 'east-s6', 'east-s8']);
  });
  it('holds nothing on the full board, beside R16, or before the camera has been east', () => {
    expect(farRows(view({ orbitM: 5001 }), new Set(['east-s6']))).toEqual([]);
    expect(farRows(view({ blocked: true }), new Set(['east-s6']))).toEqual([]);
    expect(farRows(view({ built: [] }), new Set())).toEqual([]);
  });
  it('keeps a held row at a smaller share than brings one in, and through the swap between rows', () => {
    const faint = view({ shares: new Map([['east-s5', .02]]) });
    expect(farRows(faint, new Set())).toEqual(['east-s7']);
    expect(farRows(faint, new Set(['east-s5']))).toEqual(['east-s7', 'east-s5']);
    // One row has gone and the next is not built yet.
    expect(farRows(view({ built: [] }), new Set(['east-s6']))).toEqual(['east-s7', 'east-s6']);
  });
});

/** A 40 m square row with one 10 m high block on it. */
const area: PlaceholderAreaData = {
  area: { id: 'east-s6', ox: 20, oz: 20, bounds: { minX: 0, maxX: 40, minZ: 0, maxZ: 40 }, bottomY: -5,
    ground: { step: 40, cols: 2, rows: 2 }, buildings: 1, ringVerts: 4, roofTris: 2 },
  ground: Int16Array.from([10, 20, 30, 40]), ringN: Uint8Array.from([4]), y: Int16Array.from([0, 100]),
  xz: Int16Array.from([-50, -50, -50, 50, 50, 50, 50, -50]), roof: Uint8Array.from([0, 1, 2, 0, 2, 3]),
};
const colors = Uint8Array.from([200, 0, 0, 0, 0, 200]);

describe('the far form', () => {
  it('reads back the row and its colours from its file', () => {
    const file = encodeEastFar(area, colors);
    const back = decodeEastFar(file.buffer.slice(0) as ArrayBuffer);
    expect([...back.colors]).toEqual([...colors]);
    expect([back.area.area.id, ...back.area.ground]).toEqual(['east-s6', 10, 20, 30, 40]);
    expect(() => encodeEastFar(area, new Uint8Array(12))).toThrow();
  });
  it('lays the ground at the grid heights with the map north side up', () => {
    const g = farGround(area);
    expect([...g.getAttribute('position').array]).toEqual([0, 1, 0, 40, 2, 0, 0, 3, 40, 40, 4, 40]);
    expect([...g.getAttribute('uv').array]).toEqual([0, 1, 1, 1, 0, 0, 1, 0]);
    // Its faces look up.
    expect(g.getAttribute('normal').getY(0)).toBeGreaterThan(.9);
  });
  it('paints walls and roofs their own colours, walls facing out', () => {
    const g = farMasses(area, colors);
    const color = g.getAttribute('color'), normal = g.getAttribute('normal'), pos = g.getAttribute('position');
    // Four walls of four vertices, then the roof.
    expect([color.getX(0), color.getZ(0)]).toEqual([200 / 255, 0]);
    expect([color.getX(16), color.getZ(16), normal.getY(16)]).toEqual([0, 200 / 255, 1]);
    for (let v = 0; v < 16; v += 4) {
      const outward = (pos.getX(v) + pos.getX(v + 1)) * normal.getX(v) + (pos.getZ(v) + pos.getZ(v + 1)) * normal.getZ(v);
      expect(outward).toBeGreaterThan(0);
    }
  });
});
