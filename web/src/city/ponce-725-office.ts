import { Color } from 'three';
import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import { frontage } from './ponce-frontage';

const frame = '#' + new Color(surfaces.precast().colour).lerp(new Color('#edf0ed'), .62).getHexString();
export const officeGlass = '#' + new Color(surfaces.curtainGlass({ tint: 'blue' }).colour)
  .multiplyScalar(.53).getHexString();
const steel = '#384349';
const pitch = 3.65;

export function drawOfficeFacade(body: Builder, lights: Builder, ring: P2[], index: number, top: number) {
  const edge = frontage(ring[index], ring[(index + 1) % ring.length]);
  const { length, panel, point } = edge;
  const bays = Math.max(1, Math.round(length / 6));
  const width = length / bays;
  for (let row = 0; row < 8; row++) {
    const y = top - (row + 1) * pitch;
    const recess = row >= 2 && row <= 4;
    const first = recess && index === 10 ? 1 : 0;
    const last = recess && index === 8 ? bays - 1 : bays;
    if (recess && index === 9) continue;
    panel(body, first * width, last * width, row === 7 ? top - 30 : y, y + pitch, 0, frame);
    for (let bay = first; bay < last; bay++) {
      const u = width * bay + .40, end = width * (bay + 1) - .40;
      if (end <= u) continue;
      // Pairs of occupied rooms on three office floors. Daytime glass is identical.
      const occupied = bays >= 4 && (row === 2 || row === 5 || row === 6) &&
        bay >= (row + index) % (bays - 1) && bay <= (row + index) % (bays - 1) + 1;
      panel(occupied ? lights : body, u, end, y + .16, y + pitch - .53, .07, officeGlass);
      for (let k = 1; k < 3; k++) {
        const mullion = u + (end - u) * k / 3;
        panel(body, mullion, mullion + .10, y + .16, y + pitch - .53, .12, steel);
      }
    }
  }
  if (index !== 9) return;
  const backPoint = (side: number) => {
    const adj = side === 0 ? frontage(ring[8],ring[9]) : frontage(ring[10],ring[0]);
    const bay = adj.length / Math.round(adj.length / 6);
    return adj.point(side === 0 ? adj.length - bay : bay, 0, 0);
  };
  const a = backPoint(0), b = backPoint(1);
  const back = frontage([a[0],a[2]], [b[0],b[2]]);
  const low = top - 5 * pitch, high = top - 2 * pitch;
  back.panel(body, 0, back.length, low, high, 0, officeGlass);
  for (const h of [low, high]) body.quad(point(0,h,0), point(length,h,0),
    back.point(back.length,h,0), back.point(0,h,0), frame);
  // Glazed volume hangs between the floor and roof of the open north terrace.
  const u = length * .25, end = length * .83;
  const sill = low + 2.1, lid = sill + 2 * pitch;
  panel(body, u, end, sill, lid, 2, officeGlass);
  const inset = (k: number, h: number) => back.point(k / length * back.length, h, 0);
  for (const k of [u,end]) body.quad(inset(k,sill),point(k,sill,2),
    point(k,lid,2),inset(k,lid),officeGlass);
  for (const h of [sill,lid]) {
    body.quad(inset(u,h),inset(end,h),point(end,h,2),point(u,h,2),frame);
    panel(body,u,end,h-.18,h+.18,2.03,frame);
  }
  panel(body,u,end,sill+pitch-.09,sill+pitch+.09,2.03,steel);
  for (let n = 1; n < 8; n++) {
    const x = u + (end-u)*n/8;
    panel(body,x,x+.12,sill,lid,2.03,steel);
  }
}
