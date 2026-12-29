import type { TerrainCity } from '../terrain/transport-data';
import type { P2 } from '../vignette/geom';
import data from './fixtures/pinnacle-lot.json';

/** Atlantic Station's Pinnacle Lot, north of the deck (inferred from the aerial; see the fixture). */
export const pinnacleLot = data.lot as P2[];
export const pinnacleCourts = data.courts;

/** Midtown's parking lots, `landColors.parking`. */
const ASPHALT = '#76787c';
const STALL = '#8b8d91';
/**
 * Court surround and playing area. Both are teal enough that winter's lawn fade (landscape/dormancy.ts) takes
 * them for paint, not turf.
 */
export const COURT_SURROUND = '#64908c';
export const COURT_PLAY = '#4d7fa3';
/** North ends of the rows of 5.4 m stalls, between the courts and the south kerb. */
const STALL_ROWS = [-4517, -4511.6, -4494];

/** Paint only: it goes on after the mapped land covers, so the mapped drive and walks draw over it. */
export function paintPinnacleLot(ctx: CanvasRenderingContext2D, { bounds }: Pick<TerrainCity, 'bounds'>, stallLine: number) {
  if (bounds.minX !== -1000 || bounds.minZ !== -4900) return;
  ctx.save();
  ctx.beginPath();
  pinnacleLot.forEach(([x, z], i) => i === 0 ? ctx.moveTo(x, z) : ctx.lineTo(x, z));
  ctx.closePath();
  ctx.fillStyle = ASPHALT;
  ctx.fill();
  ctx.clip();
  ctx.beginPath();
  for (const z of STALL_ROWS) for (let x = -470; x <= -245; x += 2.6) {
    ctx.moveTo(x, z);
    ctx.lineTo(x, z + 5.4);
  }
  ctx.lineWidth = stallLine;
  ctx.strokeStyle = STALL;
  ctx.stroke();
  for (const { surround: [a, b, c, d], court: [e, f, g, h] } of pinnacleCourts) {
    ctx.fillStyle = COURT_SURROUND;
    ctx.fillRect(a, b, c - a, d - b);
    ctx.fillStyle = COURT_PLAY;
    ctx.fillRect(e, f, g - e, h - f);
  }
  ctx.restore();
}
