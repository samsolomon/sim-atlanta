import type { CanvasTexture } from 'three';

/** Continue each row's filter footprint across the shared edge using the
 * neighbour's real painted pixels. Call once when both ground maps exist.
 * The original canvas stays available to restore the Station-only view.
 *
 * `blendPx` (default 0: off) also softens a colour step at the seam, for rows whose contexts paint
 * the edge differently (row 1's grass against the south band's base fill, 2026-11-30): over that
 * many rows each side, each map is shifted toward the other by the step between their edge rows,
 * a quarter of the step at the seam and not at all at the band's end. The step is the median along
 * the seam around each column, so paint on an edge row (a lane line, a dash) is not dragged across
 * the band as a streak (release 29, over I-20). A column whose two edge pixels are the same paint
 * (a road crossing the seam) is left as it is. */
export function joinGroundMaps(north: CanvasTexture, south: CanvasTexture, blendPx = 0) {
  const a = north.image as HTMLCanvasElement, b = south.image as HTMLCanvasElement;
  if (!north.flipY || !south.flipY || a.width !== b.width || a.height !== b.height) {
    throw new Error('Expected aligned north and south ground maps');
  }
  const h = a.height, w = a.width, pad = Math.min(h, 16);
  function padded(own: HTMLCanvasElement, other: HTMLCanvasElement, isNorth: boolean) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h+pad;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(own, 0, isNorth ? 0 : pad);
    ctx.drawImage(other, 0, isNorth ? 0 : h-pad, w, pad, 0, isNorth ? h : 0, w, pad);
    return canvas;
  }
  // Blend before padding, so each map's filter rows are the neighbour's blended pixels.
  const [ab, bb] = blendPx > 0 ? blendSeam(a, b, Math.min(blendPx, h)) : [a, b];
  const an = padded(ab,bb,true), bs = padded(bb,ab,false);
  function set(map: CanvasTexture, canvas: HTMLCanvasElement, yScale: number, yOffset: number) {
    // Station has already uploaded its original storage while the new row
    // may still be unrendered. Release that allocation before changing size.
    map.dispose();
    map.image = canvas;
    map.repeat.y = yScale;
    map.offset.y = yOffset;
    map.updateMatrix();
    map.needsUpdate = true;
  }
  const original = [north.repeat.y, north.offset.y, south.repeat.y, south.offset.y];
  set(north,an,original[0]*h/(h+pad),(original[1]*h+pad)/(h+pad));
  set(south,bs,original[2]*h/(h+pad),original[3]*h/(h+pad));
  return () => {
    set(north,a,original[0],original[1]);
    set(south,b,original[2],original[3]);
  };
}

/** Columns each side (about 0.49 m each) the seam step is taken over: features narrower than this drop out. */
const STEP_WINDOW = 16;
/** Edge pixels this close (levels, largest channel) are the same paint; the shift fades in up to it. */
const SAME_PAINT = 4;

/** South's edge row less north's, per column and channel: the median around each column, so only a
 * colour difference that holds along the seam counts; none where the column's own pixels match. */
function seamStep(north: Uint8ClampedArray, south: Uint8ClampedArray) {
  const w = north.length / 4, step = new Float32Array(w * 3), window: number[] = [];
  for (let c = 0; c < 3; c++) for (let x = 0; x < w; x++) {
    window.length = 0;
    for (let i = Math.max(0, x - STEP_WINDOW); i <= Math.min(w - 1, x + STEP_WINDOW); i++) window.push(south[i * 4 + c] - north[i * 4 + c]);
    window.sort((a, b) => a - b);
    step[x * 3 + c] = window[window.length >> 1];
  }
  for (let x = 0; x < w; x++) {
    let own = 0;
    for (let c = 0; c < 3; c++) own = Math.max(own, Math.abs(south[x * 4 + c] - north[x * 4 + c]));
    for (let c = 0; c < 3; c++) step[x * 3 + c] *= Math.min(1, own / SAME_PAINT);
  }
  return step;
}

/** The seam blend, on copies: north's last `band` rows and south's first. The originals stay. */
export function blendSeam(north: HTMLCanvasElement, south: HTMLCanvasElement, band: number) {
  const w = north.width, h = north.height;
  const copy = (source: HTMLCanvasElement) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(source, 0, 0);
    return { canvas, ctx };
  };
  const nc = copy(north), sc = copy(south);
  const n = nc.ctx.getImageData(0, h - band, w, band), s = sc.ctx.getImageData(0, 0, w, band);
  const step = seamStep(n.data.subarray((band - 1) * w * 4, band * w * 4), s.data.subarray(0, w * 4));
  for (let k = 0; k < band; k++) {
    // k = 0 at the seam, where each side moves a quarter of the step; none at the band's end.
    const t = 0.25 * (1 - k / band);
    const nRow = (band - 1 - k) * w * 4, sRow = k * w * 4;
    for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
      n.data[nRow + x * 4 + c] += step[x * 3 + c] * t;
      s.data[sRow + x * 4 + c] -= step[x * 3 + c] * t;
    }
  }
  nc.ctx.putImageData(n, 0, h - band);
  sc.ctx.putImageData(s, 0, 0);
  return [nc.canvas, sc.canvas];
}
