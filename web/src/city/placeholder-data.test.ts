import { describe, expect, it } from 'vitest';
import { decodePlaceholder, encodePlaceholder, type PlaceholderAreaData } from './placeholder-data';

const area = (id: string, decks = 0): PlaceholderAreaData => ({
  area: { id, ox: 0, oz: 0, bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 }, bottomY: -90,
    ground: { step: 40, cols: 2, rows: 2 }, buildings: 1, ringVerts: 3, roofTris: 1,
    ...(decks ? { decks, deckVerts: 3 } : {}) },
  ground: Int16Array.from([1, 2, 3, 4]), ringN: Uint8Array.from([3]), y: Int16Array.from([0, 100]),
  xz: Int16Array.from([0, 0, 10, 0, 0, 10]), roof: Uint8Array.from([0, 1, 2]),
  ...(decks ? { deckN: Uint8Array.from([3]), deckWD: Int16Array.from([120, 15]), deckP: Int16Array.from([0, 0, 50, 100, 0, 80, 200, 0, 120]) } : {}),
});
const view = (b: Uint8Array) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
const header = (b: Uint8Array) => JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + new DataView(b.buffer, b.byteOffset).getUint32(4, true))));

describe('placeholder file', () => {
  it('stays version 1 without decks, and reads back the same', () => {
    const bytes = encodePlaceholder([area('a')]);
    expect(header(bytes).version).toBe(1);
    const [a] = decodePlaceholder(view(bytes));
    expect(Array.from(a.xz)).toEqual([0, 0, 10, 0, 0, 10]);
    expect(a.deckN).toBeUndefined();
  });
  it('writes version 2 when an area has decks, and round-trips them beside an area without', () => {
    const bytes = encodePlaceholder([area('a'), area('row', 1)]);
    expect(header(bytes).version).toBe(2);
    const [a, row] = decodePlaceholder(view(bytes));
    expect(a.deckN!.length).toBe(0);
    expect(Array.from(row.deckN!)).toEqual([3]);
    expect(Array.from(row.deckWD!)).toEqual([120, 15]);
    expect(Array.from(row.deckP!)).toEqual([0, 0, 50, 100, 0, 80, 200, 0, 120]);
    expect(Array.from(row.roof)).toEqual([0, 1, 2]);
  });
});
