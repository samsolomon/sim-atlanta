import type { CanvasTexture } from 'three';

/** Continue each row's filter footprint across the shared edge using the
 * neighbour's real painted pixels. Call once when both ground maps exist.
 * The original canvas stays available to restore the Station-only view.
 *
 * `blendPx` (default 0: off) also blends colour across the seam, for rows whose contexts paint
 * the edge differently (row 1's grass against the south band's base fill, 2026-11-30): over that
 * many rows each side, each map fades toward the mean of the two edge rows, so both sides show the
 * same colour at the seam and the difference becomes a gradient. Paint that matches (roads crossing
 * the seam) is unchanged. */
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
  const an = padded(a,b,true), bs = padded(b,a,false);
  if (blendPx > 0) blendSeam(an, bs, h, pad, Math.min(blendPx, h));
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

/** The seam blend on the padded copies: north's last `band` rows and south's first (after its pad). */
function blendSeam(north: HTMLCanvasElement, south: HTMLCanvasElement, h: number, pad: number, band: number) {
  const w = north.width;
  const nc = north.getContext('2d')!, sc = south.getContext('2d')!;
  const n = nc.getImageData(0, h - band, w, band), s = sc.getImageData(0, pad, w, band);
  // The two edge rows, before any blending: north's bottom row and south's top row.
  const nEdge = n.data.slice((band - 1) * w * 4, band * w * 4), sEdge = s.data.slice(0, w * 4);
  for (let k = 0; k < band; k++) {
    // k = 0 at the seam, where each side moves halfway to the other; none at the band's end.
    const t = 0.5 * (1 - k / band);
    const nRow = (band - 1 - k) * w * 4, sRow = k * w * 4;
    for (let i = 0; i < w * 4; i += 4) for (let c = 0; c < 3; c++) {
      const mean = (nEdge[i + c] + sEdge[i + c]) / 2;
      n.data[nRow + i + c] += (mean - n.data[nRow + i + c]) * t;
      s.data[sRow + i + c] += (mean - s.data[sRow + i + c]) * t;
    }
  }
  nc.putImageData(n, 0, h - band);
  sc.putImageData(s, 0, pad);
}
