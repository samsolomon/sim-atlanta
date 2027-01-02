import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { joinGroundMaps } from './north-seam-texture';

/** Enough of a 2D canvas for the seam join: whole-image and 1:1 region copies. */
class Canvas {
  private w = 0; private h = 0; data = new Uint8ClampedArray();
  get width() { return this.w; } set width(w: number) { this.w = w; this.data = new Uint8ClampedArray(w * this.h * 4); }
  get height() { return this.h; } set height(h: number) { this.h = h; this.data = new Uint8ClampedArray(this.w * h * 4); }
  row(y: number) { return Array.from(this.data.slice(y * this.w * 4, y * this.w * 4 + 3)); }
  getContext() {
    const put = (from: Uint8ClampedArray, fromW: number, sx: number, sy: number, w: number, h: number, dx: number, dy: number) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (dy + y >= this.h || dx + x >= this.w) continue;
        this.data.set(from.subarray(((sy + y) * fromW + sx + x) * 4, ((sy + y) * fromW + sx + x) * 4 + 4), ((dy + y) * this.w + dx + x) * 4);
      }
    };
    return {
      drawImage: (c: Canvas, ...a: number[]) => a.length === 2
        ? put(c.data, c.w, 0, 0, c.w, c.h, a[0], a[1]) : put(c.data, c.w, a[0], a[1], a[2], a[3], a[4], a[5]),
      getImageData: (x: number, y: number, w: number, h: number) => {
        const data = new Uint8ClampedArray(w * h * 4);
        for (let r = 0; r < h; r++) data.set(this.data.subarray(((y + r) * this.w + x) * 4, ((y + r) * this.w + x + w) * 4), r * w * 4);
        return { data, width: w, height: h };
      },
      putImageData: (image: { data: Uint8ClampedArray; width: number; height: number }, x: number, y: number) =>
        put(image.data, image.width, 0, 0, image.width, image.height, x, y),
    };
  }
}

afterEach(() => vi.unstubAllGlobals());

const filled = (value: number) => {
  const canvas = new Canvas();
  canvas.width = 2; canvas.height = 32;
  canvas.data.fill(value);
  return canvas;
};
const map = (canvas: Canvas) => new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);

it('blends two differently painted edges so both maps sample the same pixels across the seam', () => {
  vi.stubGlobal('document', { createElement: () => new Canvas() });
  const a = filled(200), b = filled(100), north = map(a), south = map(b);
  const restore = joinGroundMaps(north, south, 8);
  const n = north.image as unknown as Canvas, s = south.image as unknown as Canvas;
  // North: 32 own rows, then 16 filter rows of the south. South: 16 of the north, then its own.
  // Each edge row moves halfway to the two edges' mean (150), and the filter rows carry that paint.
  expect([n.row(31), s.row(16)]).toEqual([[175, 175, 175], [125, 125, 125]]);
  for (let k = -8; k < 8; k++) expect(n.row(32 + k), `row ${k} of the seam`).toEqual(s.row(16 + k));
  // The gradient ends at the band: untouched paint beyond it.
  expect(n.row(31 - 8)).toEqual([200, 200, 200]);
  expect(s.row(16 + 8)).toEqual([100, 100, 100]);
  restore();
  expect(north.image).toBe(a);
  expect(south.image).toBe(b);
  expect([a.row(31), b.row(0)]).toEqual([[200, 200, 200], [100, 100, 100]]);
});

it('does not drag paint on an edge row across the band', () => {
  vi.stubGlobal('document', { createElement: () => new Canvas() });
  const wide = (value: number) => {
    const canvas = new Canvas();
    canvas.width = 80; canvas.height = 32;
    canvas.data.fill(value);
    return canvas;
  };
  const a = wide(200), b = wide(100);
  // A lane line, white, in three columns of north's edge row only.
  for (let x = 40; x < 43; x++) a.data.fill(255, (31 * 80 + x) * 4, (31 * 80 + x) * 4 + 3);
  const north = map(a), south = map(b);
  joinGroundMaps(north, south, 8);
  const s = south.image as unknown as Canvas, n = north.image as unknown as Canvas;
  const at = (c: Canvas, x: number, y: number) => c.data[(y * c.width + x) * 4];
  // South's first rows under the line read as every other column does.
  expect([at(s, 41, 16), at(s, 41, 20)]).toEqual([at(s, 10, 16), at(s, 10, 20)]);
  // North's rows above the line too; the line itself only takes the shared shift.
  expect(at(n, 41, 27)).toBe(at(n, 10, 27));
  expect(at(n, 41, 31)).toBe(230);
});

it('leaves a road painted alike on both sides of a ground colour step', () => {
  vi.stubGlobal('document', { createElement: () => new Canvas() });
  // Ground 200 north and 100 south; a nine-column road, 100 on both sides, crosses the seam.
  const wide = (ground: number) => {
    const canvas = new Canvas();
    canvas.width = 80; canvas.height = 32;
    canvas.data.fill(ground);
    for (let y = 0; y < 32; y++) canvas.data.fill(100, (y * 80 + 36) * 4, (y * 80 + 45) * 4);
    return canvas;
  };
  const north = map(wide(200)), south = map(wide(100));
  joinGroundMaps(north, south, 8);
  const at = (m: typeof north, y: number) => (m.image as unknown as Canvas).data[(y * 80 + 40) * 4];
  expect([at(north, 31), at(south, 0)]).toEqual([100, 100]);
});

it('does not leave a stripe under paint on the south edge that differs the other way', () => {
  vi.stubGlobal('document', { createElement: () => new Canvas() });
  const wide = (value: number) => {
    const canvas = new Canvas();
    canvas.width = 80; canvas.height = 32;
    canvas.data.fill(value);
    return canvas;
  };
  const a = wide(200), b = wide(100);
  for (let x = 40; x < 43; x++) b.data.fill(255, x * 4, x * 4 + 3);
  const north = map(a), south = map(b);
  joinGroundMaps(north, south, 8);
  const at = (m: typeof north, x: number, y: number) => (m.image as unknown as Canvas).data[(y * 80 + x) * 4];
  expect([at(north, 41, 28), at(south, 41, 20)]).toEqual([at(north, 10, 28), at(south, 10, 20)]);
});

it('uses eight padding rows at half size and sixteen at full size across a mixed pair', async () => {
  const { paddedGround } = await import('./half-far-ground');
  vi.stubGlobal('document', { createElement: () => new Canvas() });
  const a = filled(200), b = filled(100);
  a.height = 64; a.data.fill(200);
  const native = (c: Canvas) => c as unknown as HTMLCanvasElement;
  const north = paddedGround(native(a), native(b), true, false, 0) as unknown as Canvas;
  const south = paddedGround(native(b), native(a), false, true, 0) as unknown as Canvas;
  expect([north.height, south.height]).toEqual([80, 40]);
  expect(north.row(64)).toEqual([100, 100, 100]);
  expect(south.row(0)).toEqual([200, 200, 200]);
});
