import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { SEAM_REACH_M, eastRowNormals, healEastSeam, restoreOwn, seamRoads } from './east-seam';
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

  // One pixel per metre on both rows: S1 above S2, sharing z = -5700.
  const rowPair = () => {
    const drawn: number[][] = [];
    const blank: object = new Proxy(function () { }, { get: () => blank, apply: () => blank });
    const context = (onDraw?: (args: number[]) => void) => new Proxy({}, { get: (_, key) =>
      key === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) })
        : key === 'drawImage' && onDraw ? (_image: unknown, ...args: number[]) => onDraw(args) : blank });
    class Canvas { width = 0; height = 0; getContext() { return context(); } }
    vi.stubGlobal('HTMLCanvasElement', Canvas);
    vi.stubGlobal('document', { createElement: () => new Canvas() });
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ roads: [] })));
    const side = (id: string, minZ: number, maxZ: number) => {
      const canvas = new Canvas();
      Object.assign(canvas, { width: 1700, height: maxZ - minZ, getContext: () => context(args => drawn.push(args)) });
      return { id, area: { bounds: { minX: 1800, maxX: 3500, minZ, maxZ }, board: { material: { map: { image: canvas } } } } };
    };
    return { drawn, north: side('east-s1', -6500, -5700), south: side('east-s2', -5700, -4900) };
  };

  it('paints the edge two rows share, along its whole length', async () => {
    const { drawn, north, south } = rowPair();
    expect(await healEastSeam('/data', north, south, 'low', () => true)).toBeTypeOf('function');
    vi.unstubAllGlobals();
    expect(drawn.map(([left, top, width, height]) => [left, top, width, height])).toEqual([
      [0, 800 - SEAM_REACH_M, 1700, 2 * SEAM_REACH_M], [0, -SEAM_REACH_M, 1700, 2 * SEAM_REACH_M],
    ]);
  });

  it('takes back what it painted if a row leaves between strips', async () => {
    const { drawn, north, south } = rowPair();
    let asked = 0;
    // The first board is done after three turns; the second finds the pair gone.
    expect(await healEastSeam('/data', north, south, 'low', () => ++asked <= 3)).toBeUndefined();
    vi.unstubAllGlobals();
    expect(drawn).toHaveLength(1);
  });
});

describe('eastRowNormals', () => {
  /** A one-cell row whose edge at z = 0 rises to one side, so the two sides light differently alone. */
  const row = (minZ: number, maxZ: number, far: number) => {
    const g = new THREE.BufferGeometry(), edge = minZ < 0 ? maxZ : minZ, other = minZ < 0 ? minZ : maxZ;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, edge, 10, 0, edge, 0, far, other, 10, far, other], 3));
    g.setIndex(minZ < 0 ? [2, 0, 1, 2, 1, 3] : [0, 2, 3, 0, 3, 1]);
    g.computeVertexNormals();
    return { bounds: { minX: 0, maxX: 10, minZ, maxZ }, board: { geometry: g } };
  };
  const normalAt = (r: ReturnType<typeof row>, i: number) => Array.from((r.board.geometry.getAttribute('normal').array as Float32Array).slice(3 * i, 3 * i + 3));

  it('shares the light along the edge while both rows stand, and gives it back after', () => {
    const north = row(-10, 0, 4), south = row(0, 10, 0), before = normalAt(north, 0), flat = normalAt(south, 0);
    expect(before).not.toEqual(flat);
    const sync = eastRowNormals();
    sync([north, south]);
    expect(normalAt(north, 0)).toEqual(normalAt(south, 0));
    sync([north, undefined]);
    expect(normalAt(north, 0)).toEqual(before);
    expect(normalAt(south, 0)).toEqual(flat);
  });
});

describe('eastRowNormals where one side has more points', () => {
  it('lights the extra point as the other side draws it there', () => {
    const geometry = (p: number[], index: number[]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setIndex(index);
      g.computeVertexNormals();
      return g;
    };
    // North has only the edge's two ends; south has its middle too, and falls away unevenly.
    const north = { bounds: { minX: 0, maxX: 10, minZ: -10, maxZ: 0 }, board: { geometry: geometry([0, 0, 0, 10, 0, 0, 0, 4, -10, 10, 0, -10], [2, 0, 1, 2, 1, 3]) } };
    const south = { bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 }, board: { geometry: geometry([0, 0, 0, 10, 0, 0, 5, 0, 0, 5, 3, 10], [0, 3, 2, 2, 3, 1]) } };
    const at = (g: THREE.BufferGeometry, i: number) => new THREE.Vector3().fromBufferAttribute(g.getAttribute('normal') as THREE.BufferAttribute, i);
    eastRowNormals()([north, south]);
    const between = at(north.board.geometry, 0).add(at(north.board.geometry, 1)).normalize();
    expect(at(south.board.geometry, 2).distanceTo(between)).toBeLessThan(1e-6);
  });
});

describe('restoreOwn', () => {
  it('takes back its own paint and leaves what was painted over it', () => {
    const px = (...v: number[]) => Uint8ClampedArray.from(v.flatMap(n => [n, n, n, 255]));
    // Pixels: painted and untouched since; painted then painted over; never painted but changed since.
    const now = px(2, 9, 7);
    restoreOwn(now, px(1, 1, 5), px(2, 2, 5));
    expect(now).toEqual(px(1, 9, 7));
  });
});
