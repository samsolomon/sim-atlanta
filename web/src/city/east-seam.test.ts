import { describe, expect, it, vi } from 'vitest';
import { SEAM_REACH_M, healEastSeam, seamRoads } from './east-seam';
import { spanClip } from './square-mosaic';

const run = (xs: number[]) => ({ cls: 'service', sub: null, name: null, bridge: false, tunnel: false, pts: xs.map(x => [x, 0] as [number, number]) });

describe('seamRoads', () => {
  it('keeps the runs that reach the edge from either side and drops the rest', () => {
    const near = [run([1700, 1800]), run([1800, 1900]), run([1797, 1798])];
    const far = [run([1000, 1700]), run([1900, 2500])];
    expect(seamRoads([...near, ...far], 1800)).toEqual(near);
    expect(SEAM_REACH_M).toBeGreaterThan(0);
  });
});

describe('spanClip', () => {
  const south = { minX: -1000, maxX: 1800, minZ: -2500, maxZ: -1700 };
  const central = { minX: -1000, maxX: 1800, minZ: -3300, maxZ: -2500 };
  const east = { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1700 };

  it('opens the east row\'s parent and leaves the row above cut at x 1800', () => {
    const rects = [south, central, east];
    expect(spanClip(south, rects).maxX).toBe(3500);
    expect(spanClip(central, rects).maxX).toBe(1800);
    expect(spanClip(east, rects)).toEqual({ minX: -1000, maxX: 3500, minZ: -2500, maxZ: -1700 });
    expect(spanClip(central, rects)).toMatchObject({ minZ: -3300, maxZ: -1700 });
  });

  it('opens Midtown south for S7, which only partly sits beside it', () => {
    const band = { minX: -1000, maxX: 1800, minZ: -1700, maxZ: -1300 };
    const s7 = { minX: 1800, maxX: 3500, minZ: -1930, maxZ: -1300 };
    const rects = [south, central, band, s7];
    expect(spanClip(south, rects).maxX).toBe(3500);
    expect(spanClip(central, rects).maxX).toBe(1800);
    expect(spanClip(s7, rects)).toEqual({ minX: -1000, maxX: 3500, minZ: -1930, maxZ: -1300 });
  });

  it('closes the parent again once the east row unmounts', () => {
    expect(spanClip(south, [south, central]).maxX).toBe(1800);
  });
});

describe('healEastSeam', () => {
  it('paints only the stretch the two boards share, at its place on each map', async () => {
    const drawn: number[][] = [];
    const strips: { width: number; height: number }[] = [];
    const blank: object = new Proxy(function () { }, { get: () => blank, apply: () => blank });
    const context = (onDraw?: (args: number[]) => void) => new Proxy({}, { get: (_, key) =>
      key === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) })
        : key === 'drawImage' && onDraw ? (_image: unknown, ...args: number[]) => onDraw(args) : blank });
    class Canvas { width = 0; height = 0; getContext() { return context(); } }
    vi.stubGlobal('HTMLCanvasElement', Canvas);
    vi.stubGlobal('document', { createElement: () => { const c = new Canvas(); strips.push(c); return c; } });
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ roads: [] })));
    // One pixel per metre on both maps.
    const side = (id: string, minX: number, maxX: number, minZ: number, maxZ: number) => {
      const canvas = new Canvas();
      Object.assign(canvas, { width: maxX - minX, height: maxZ - minZ, getContext: () => context(args => drawn.push(args)) });
      return { id, area: { bounds: { minX, maxX, minZ, maxZ }, board: { material: { map: { image: canvas } } } } };
    };
    await healEastSeam('/data', side('midtown-south', -1000, 1800, -2500, -1700), side('east-s7', 1800, 3500, -1930, -1300), 'low', () => true);
    vi.unstubAllGlobals();
    // [left, top, width, height]: 230 m shared, at the south end of Midtown south and the north end of S7.
    expect(drawn.map(([, top, , height]) => [top, height])).toEqual([[570, 230], [0, 230]]);
  });

  it("reads King's and Auburn's contexts where they ship, not under square-board/", async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => { urls.push(url); return new Response(JSON.stringify({ roads: [] })); });
    const side = (id: string, minX: number, maxX: number) => ({ id, area: { bounds: { minX, maxX, minZ: 280, maxZ: 1100 }, board: { material: {} } } });
    await healEastSeam('/data', side('king', 1000, 1800), side('east-s10', 1800, 3500), 'low', () => false);
    await healEastSeam('/data', side('auburn', 1000, 1800), side('east-s9', 1800, 3500), 'low', () => false);
    vi.unstubAllGlobals();
    expect(urls.sort()).toEqual([
      '/data/scene/king-memorial/context.json', '/data/scene/square-board/east-s10/context.json',
      '/data/scene/square-board/east-s9/context.json', '/data/scene/sweet-auburn/context.json',
    ]);
  });
});
