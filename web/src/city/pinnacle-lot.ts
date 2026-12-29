import type { TerrainCity } from '../terrain/transport-data';
import type { P2 } from '../vignette/geom';
import data from './fixtures/pinnacle-lot.json';

/** Atlantic Station's Pinnacle Lot, north of the deck (inferred from the aerial; see the fixture). */
export const pinnacleLot = data.lot as P2[];
export const pinnacleCourts = data.courts;

/** Old, pale pavement: a shade lighter than the mapped parking lots. The aerial shows no stall marks. */
export const PAVEMENT = '#8d8e8d';
/**
 * Court surround and playing area. Both are teal enough that winter's lawn fade (landscape/dormancy.ts) takes
 * them for paint, not turf.
 */
export const COURT_SURROUND = '#6b8a85';
export const COURT_PLAY = '#5f7d93';

/** Paint only: it goes on after the mapped land covers, so the mapped drive and walks draw over it. */
export function paintPinnacleLot(ctx: CanvasRenderingContext2D, { bounds }: Pick<TerrainCity, 'bounds'>) {
  if (bounds.minX !== -1000 || bounds.minZ !== -4900) return;
  ctx.save();
  ctx.beginPath();
  pinnacleLot.forEach(([x, z], i) => i === 0 ? ctx.moveTo(x, z) : ctx.lineTo(x, z));
  ctx.closePath();
  ctx.fillStyle = PAVEMENT;
  ctx.fill();
  for (const { surround: [a, b, c, d], court: [e, f, g, h] } of pinnacleCourts) {
    ctx.fillStyle = COURT_SURROUND;
    ctx.fillRect(a, b, c - a, d - b);
    ctx.fillStyle = COURT_PLAY;
    ctx.fillRect(e, f, g - e, h - f);
  }
  ctx.restore();
}
