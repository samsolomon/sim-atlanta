import { drawBuckheadBores, type GroundAt, type RailDraw } from './buckhead-bores';
import { drawNorthernRed } from './buckhead-red';
import { drawBuckheadGold, drawFarGold } from './buckhead-gold';
import { drawCanterbury } from './canterbury';
import type { Tier } from './selection';

export const farApproachTriangles = 58 + 332 + 218 + 120; // bores, split, Red, Gold
export const approachTicket = 'near/buckhead-track';

// Bits select the sections independently. Only a published terrain
// leaf can admit detail. The R16 and dual-east returns keep the ribbon.
export function approachMask(x: number, z: number, distance: number, areas: ReadonlyMap<string, unknown>) {
  if (distance > 1200 || !areas.size) return 0;
  const bores = (areas.has('0/40/30') || areas.has('0/40/29') || areas.has('0/41/29')) &&
    Math.hypot(x-2270,z+8250) <= 1200;
  const split = (areas.has('0/41/29') || areas.has('0/41/28')) &&
    Math.hypot(x-2840,z+9000) <= 1200;
  const red = (areas.has('0/41/28') || areas.has('0/41/27') || areas.has('0/40/27') ||
    areas.has('0/40/26') || areas.has('0/41/26')) && Math.hypot(x-2400,z+10300) <= 1450;
  const gold = (areas.has('0/41/28') || areas.has('0/42/28') || areas.has('0/41/27') ||
    areas.has('0/42/27') || areas.has('0/42/26')) && Math.hypot(x-3020,z+9950) <= 1200;
  return (bores ? 1 : 0) | (split ? 2 : 0) | (red ? 4 : 0) | (gold ? 8 : 0);
}

export function drawApproach(body: RailDraw, tier: Tier, mask: number, ground?: GroundAt, goldMask = 0) {
  drawBuckheadBores(body, mask & 1 ? tier : 'far', ground);
  drawCanterbury(body, mask & 2 ? tier : 'far', ground);
  drawNorthernRed(body, mask & 4 ? tier : 'far', ground);
  if (mask & 8 && ground) drawBuckheadGold(body,tier,ground,()=>true,goldMask);
  else drawFarGold(body);
}
