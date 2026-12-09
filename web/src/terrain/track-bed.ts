import type { BallastQuad } from './cutting';
import { Line } from '../vignette/geom';
import type { TransportRun } from './transport-data';
import type { RowRailRun } from '../model/types';

// The same cross section and sleeper period drive the downtown tread texture and the
// ground-board paint. Ground paint follows the existing terrain mesh through cuttings.
export const TRACK_BED_WIDTH = 4.2;
export const TRACK_GAUGE = 1.435;
export const TRACK_RAIL_WIDTH = .15;
export const TRACK_TIE_HALF = 1.35;
export const TRACK_TIE_PERIOD = .8;
export const TRACK_TIE_SHARE = 5 / 16;
export const TRACK_COLOURS = {
  rail: [166, 155, 140],
  sleeper: [82, 63, 51],
  ballast: [126, 115, 99],
} as const;

const css = (rgb: readonly number[]) => `rgb(${rgb.join(',')})`;

export function paintTrackBed(ctx: CanvasRenderingContext2D,
  run: Pick<TransportRun, 'cls' | 'pts'> & Partial<Pick<RowRailRun, 'mode'>>, texelM: number) {
  const cityRail = run.mode ? run.mode !== 'freight' && run.mode !== 'intercity' : run.cls === 'subway';
  const intercity = run.mode === 'intercity';
  const line = new Line(run.pts);
  if (!line.length) return;
  ctx.save();
  ctx.lineJoin = 'round';
  const stroke = (path: Line, width: number, colour: string) => {
    ctx.beginPath();
    path.pts.forEach(([x, z], i) => i ? ctx.lineTo(x, z) : ctx.moveTo(x, z));
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  // The shoulder width irregularity stops short of the ties. The weaker outer
  // stroke blends the individual aggregate banks into the surrounding ground.
  ctx.beginPath();
  for (const side of [-1, 1]) {
    for (let i = 0, n = Math.ceil(line.length / 3); i <= n; i++) {
      const s = line.length * (side < 0 ? i : n - i) / n;
      const p = line.at(s);
      const half = TRACK_BED_WIDTH / 2 + .30 * Math.sin(s * .48) + .23 * Math.cos(s * .93 + side);
      const x = p.x + side * half * p.nx, z = p.z + side * half * p.nz;
      if (side < 0 && !i) ctx.moveTo(x, z);
      else ctx.lineTo(x, z);
    }
  }
  ctx.closePath();
  const shoulder = cityRail ? '#717e85' : intercity ? '#7c7287' : '#907568';
  ctx.fillStyle = shoulder;
  ctx.fill();
  ctx.strokeStyle = shoulder + '50';
  ctx.lineWidth = 1.7;
  ctx.stroke();
  stroke(line, 2 * TRACK_TIE_HALF, cityRail ? '#596773' : css(TRACK_COLOURS.ballast));
  if (texelM < TRACK_TIE_PERIOD) {
    ctx.beginPath();
    for (let s = TRACK_TIE_PERIOD / 2; s < line.length; s += TRACK_TIE_PERIOD) {
      const p = line.at(s);
      ctx.moveTo(p.x - p.nx * TRACK_TIE_HALF, p.z - p.nz * TRACK_TIE_HALF);
      ctx.lineTo(p.x + p.nx * TRACK_TIE_HALF, p.z + p.nz * TRACK_TIE_HALF);
    }
    ctx.lineWidth = TRACK_TIE_PERIOD * TRACK_TIE_SHARE;
    ctx.strokeStyle = css(TRACK_COLOURS.sleeper);
    ctx.stroke();
  }
  // A fraction of a texel wider at the two board-map densities keeps the steel
  // visible once mipmapped. The gauge remains at the standard 1.435 metres.
  for (const side of [-1, 1]) {
    stroke(line.offset(side * TRACK_GAUGE / 2), Math.min(.8, Math.max(TRACK_RAIL_WIDTH, .60 * texelM)), css(TRACK_COLOURS.rail));
  }
  ctx.restore();
}

/** Add one raised track to an existing vertex-coloured structure batch. */
export function drawRaisedTrackBed(builder: import('../vignette/geom').Builder, line: Line,
  height: (x: number, z: number, s: number) => number, detailed: boolean, mode?: RowRailRun['mode']) {
  const deckHalf = TRACK_BED_WIDTH / 2;
  const point = (s: number, offset: number, rise: number) => {
    const p = line.at(s);
    const x = p.x - p.nx * offset, z = p.z - p.nz * offset;
    return [x, height(p.x, p.z, s) + rise, z];
  };
  const top = (a: number, b: number, left: number, right: number, y: number, colour: string): BallastQuad => {
    const quad = [point(a, left, y), point(a, right, y), point(b, right, y), point(b, left, y)] as const;
    builder.quad(...quad, colour);
    return quad;
  };
  const beds: BallastQuad[] = [];
  const steps = Math.ceil(line.length / 6);
  const stations = [...new Set([...line.cum, ...Array.from({ length: steps }, (_, i) => line.length * i / steps)])].sort((a, b) => a - b);
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1], b = stations[i];
    beds.push(top(a, b, -deckHalf, deckHalf, 0, mode === 'freight' ? '#907568' : mode === 'intercity' ? '#7c7287' : '#657887'));
    builder.quad(point(a, -deckHalf, -1.15), point(b, -deckHalf, -1.15),
      point(b, deckHalf, -1.15), point(a, deckHalf, -1.15), '#747e85');
    for (const side of [-1, 1]) {
      const v = side * deckHalf;
      const face = [point(a, v, 0), point(b, v, 0), point(b, v, -1.15), point(a, v, -1.15)];
      if (side > 0) face.reverse();
      builder.quad(face[0], face[1], face[2], face[3], '#89939a');
      const rail = side * TRACK_GAUGE / 2;
      top(a, b, rail - TRACK_RAIL_WIDTH / 2, rail + TRACK_RAIL_WIDTH / 2, .09, css(TRACK_COLOURS.rail));
    }
  }
  if (detailed) {
    for (let s = TRACK_TIE_PERIOD / 2; s < line.length; s += TRACK_TIE_PERIOD) {
      top(s - .1, Math.min(line.length, s + .1), -TRACK_TIE_HALF, TRACK_TIE_HALF, .045, '#4c5154');
    }
  }
  return beds;
}
