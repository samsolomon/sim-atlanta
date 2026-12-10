import { Color } from 'three';
import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import { frontage } from './ponce-frontage';

// The warm sun faces the southwest elevation; the north and east grid receive blue skylight.
const concrete = new Color(surfaces.precast().colour);
const sunConcrete = concrete.clone().lerp(new Color('#c2cfe0'), .95);
const skyConcrete = concrete.clone().lerp(new Color('#e6e3d2'), .95);
const silver = new Color(surfaces.curtainGlass({ tint: 'silver' }).colour);
const charcoal = silver.clone().lerp(new Color('#636463'), .78);
const sky = silver.clone().lerp(new Color('#6e7377'), .74);

// The same six vertices already carry colours in both the body and lit-window batches.
export function officeGlass(batch: Builder, lowerLeft: number[], lowerRight: number[], upperRight: number[], upperLeft: number[]) {
  const start = batch.col.length;
  batch.quad(lowerLeft, lowerRight, upperRight, upperLeft, charcoal);
  for (const vertex of [2, 4, 5]) sky.toArray(batch.col, start + vertex * 3);
}
const steel = '#424440';
const pitch = 3.65;

export function drawOfficeFacade(body: Builder, lights: Builder, ring: P2[], index: number, top: number) {
  const edge = frontage(ring[index], ring[(index + 1) % ring.length]);
  const { length, panel, point } = edge;
  const [x,z] = ring[index], [endX,endZ] = ring[(index+1)%ring.length];
  const southwest = ((endZ-z)*.5 + (endX-x)*.85)/length;
  const frame = skyConcrete.clone().lerp(sunConcrete,Math.max(0,Math.min(1,southwest/.83))).getStyle();
  const bays = Math.max(1, Math.round(length / 6));
  const width = length / bays;
  for (let row = 0; row < 8; row++) {
    const y = top - (row + 1) * pitch;
    const recess = row >= 2 && row <= 4;
    const first = recess && index === 10 ? 1 : 0;
    const last = recess && index === 8 ? bays - 1 : bays;
    if (recess && index === 9) continue;
    const sill = y + .33, lintel = y + pitch - .76;
    // Lap the bottom fascia over the long, unsplit podium face below the last row.
    const bottom = row === 7 ? top - 30.12 : y, upper = top - row * pitch;
    for (let bay = first; bay < last; bay++) {
      const left = width * bay, right = width * (bay + 1);
      const pier = Math.min(.61, width * .21);
      const u = left + pier, end = right - pier;
      // Four mitred faces share their outer corners with adjacent bays and floors.
      // Their inner edges exactly match the returns, including the long sill in the ink pass.
      const bl = point(left,bottom,0), br = point(right,bottom,0);
      const tl = point(left,upper,0), tr = point(right,upper,0);
      const sl = point(u,sill,0), sr = point(end,sill,0);
      const ll = point(u,lintel,0), lr = point(end,lintel,0);
      body.quad(bl,br,sr,sl,frame);
      body.quad(br,tr,lr,sr,frame);
      body.quad(tr,tl,ll,lr,frame);
      body.quad(tl,bl,sl,ll,frame);
      // Cast-concrete returns bring a sky-lit sill into the shadowed north grid.
      const recessDepth = -.32;
      for (const h of [sill,lintel]) body.quad(point(u,h,0),point(end,h,0),
        point(end,h,recessDepth),point(u,h,recessDepth),frame);
      for (const x of [u,end]) body.quad(point(x,sill,0),point(x,sill,recessDepth),
        point(x,lintel,recessDepth),point(x,lintel,0),frame);
      // Pairs of occupied rooms on three office floors. Daytime glass is identical.
      const occupied = bays >= 4 && (row === 2 || row === 5 || row === 6) &&
        bay >= (row + index) % (bays - 1) && bay <= (row + index) % (bays - 1) + 1;
      officeGlass(occupied ? lights : body, point(u,sill,recessDepth), point(end,sill,recessDepth),
        point(end,lintel,recessDepth), point(u,lintel,recessDepth));
      for (let k = 1; k < 3; k++) {
        const mullion = u + (end - u) * k / 3;
        panel(body, mullion, mullion + .10, sill, lintel, recessDepth + .045, steel);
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
  officeGlass(body, back.point(0,low,0), back.point(back.length,low,0),
    back.point(back.length,high,0), back.point(0,high,0));
  for (const h of [low, high]) body.quad(point(0,h,0), point(length,h,0),
    back.point(back.length,h,0), back.point(0,h,0), frame);
  // Glazed volume hangs between the floor and roof of the open north terrace.
  const u = length * .25, end = length * .83;
  const sill = low + 2.1, lid = sill + 2 * pitch;
  officeGlass(body, point(u,sill,2), point(end,sill,2), point(end,lid,2), point(u,lid,2));
  const inset = (k: number, h: number) => back.point(k / length * back.length, h, 0);
  for (const k of [u,end]) officeGlass(body, inset(k,sill),point(k,sill,2),
    point(k,lid,2),inset(k,lid));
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
