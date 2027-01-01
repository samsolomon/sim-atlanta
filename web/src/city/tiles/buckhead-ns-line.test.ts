import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { GroundGrid } from '../../terrain/grid';
import { GroundSurface } from '../../terrain/surface';
import { norcrossNorthRails } from '../norcross-north-study';
import { datum } from './station-kit';
import { Builder } from '../../vignette/geom';
import { drawBuckheadNsLowDetail, drawBuckheadNsFar, drawBuckheadNsLine, nsFarSections, nsRoute } from './buckhead-ns-line';

it('carries the two mapped mains from R16 to the east plane at a steady grade', () => {
  expect(nsRoute.map(route => route.points[0].slice(0, 2))).toEqual([[1395.94, -6500], [1391.18, -6500]]);
  for (const { points } of nsRoute) {
    expect(points.at(-1)![0]).toBe(3500);
    for (let i = 1; i < points.length; i++) {
      const [x,z,y] = points[i - 1], [u,v,h] = points[i];
      expect(v).toBeLessThan(z);
      expect(Math.abs(h-y)/Math.hypot(u-x,v-z)).toBeLessThan(.0241);
    }
  }
});

it('meets both archived High R16 railheads within 5 mm at the south cut', () => {
  const dir = resolve(__dirname, '../../../../pipeline/prototypes/square-board/r16');
  const grid = new GroundGrid(JSON.parse(readFileSync(resolve(dir, 'ground.json'), 'utf8')),
    Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
  const surface = new GroundSurface(grid, 'high');
  const r16 = norcrossNorthRails((x, z) => surface.sampleScene(x, z), datum);
  try {
    // The R16 profiles clamp to their last ring. The rails sit 20 cm above ballast.
    for (const [side, profile] of [r16.passengerRailhead, r16.freightRailhead].entries()) {
      const bed = nsRoute[side].points[0][2];
      expect(Math.abs(bed + .20 - datum - profile(Infinity))).toBeLessThanOrEqual(.005);
    }
  } finally {
    r16.mesh.geometry.dispose();
    r16.mesh.material.dispose();
  }
});

it('fits the approved Low corridor charge and leaves both board seams open', () => {
  const body = new Builder();
  drawBuckheadNsFar(body);
  expect(body.pos.length / 9).toBe(294); // 290 for track, four for the two Lenox fascia faces
  expect(body.pos.filter((_, i) => i % 3 === 0)).toContain(3500);
  expect(nsFarSections().at(-1)![1]).toBeCloseTo(-10396.814, 4);
});

it('submits the High route inside the geometry allowance', () => {
  const body = new Builder();
  drawBuckheadNsLine(body, () => null, () => false);
  expect(body.pos.length / 9).toBeLessThanOrEqual(9000);
  expect(body.pos.every(Number.isFinite)).toBe(true);
  expect(body.pos.filter((_, i) => i % 3 === 0)).toContain(3500);
});

it('keeps the Low GA 400 deck in ballast colour above the unpainted road', () => {
  const body = new Builder(), atlas = new Builder();
  const decks: string[] = [];
  body.quad = (a, b, c, d, colour) => {
    if ([a, b, c, d].every(p => p[2] < -9800 && p[2] > -9860)) decks.push(String(colour));
  };
  drawBuckheadNsFar(body, atlas);
  expect(decks).toContain('#807a70');
  expect(atlas.pos.length).toBeGreaterThan(0);
  expect(atlas.pos.some((z, i) => i % 3 === 2 && z < -9800 && z > -9860)).toBe(false);
});

it('keeps the Lenox carriageway and both walks free of ballast, rails and sleepers', () => {
  for (const draw of [
    (sink: Builder) => drawBuckheadNsFar(sink),
    (sink: Builder) => drawBuckheadNsLowDetail(sink,[3088,-10128]),
    (sink: Builder) => drawBuckheadNsLine(sink,()=>null,()=>false,[3088,-10128]),
  ]) {
    const body=new Builder();
    draw(body);
    const edges=new Set<number>();
    for (let i=0;i<body.pos.length;i+=9) {
      const across=[i,i+3,i+6].map(j=>.933*(body.pos[j]-3088)-.36*(body.pos[j+2]+10128));
      if (body.pos[i+2]>-10000 || body.pos[i+2]<-10250) continue;
      expect(Math.max(...across)<=-13.499 || Math.min(...across)>=11.999).toBe(true);
      for (const d of across) if (Math.abs(d-(d<0?-13.5:12))<.001) edges.add(Math.sign(d));
    }
    expect(edges.size).toBe(2);
  }
});

it('joins both banks, both walks and the central Lenox span on both tiers', () => {
  const low=new Builder(), high=new Builder();
  drawBuckheadNsFar(low,undefined,true);
  drawBuckheadNsLine(high,()=>null,()=>false,undefined,true);
  expect(low.pos.length/9).toBe(396);
  expect(high.pos.length/9).toBeLessThanOrEqual(9000);
  // The 46 hood triangles precede the clipped freight in both emitters.
  const hood=low.pos.slice(0,46*9);
  expect(high.pos.slice(0,46*9)).toEqual(hood);
  const joins=new Map<string,number>();
  for (let i=0;i<hood.length;i+=3) {
    const x=hood[i]-3088, y=hood[i+1]+datum, z=hood[i+2]+10128;
    const u=.933*x-.36*z, v=.36*x+.933*z+.105*u;
    if (Math.abs(y-284.05)<.001) {
      const key=[u.toFixed(1),v.toFixed(1)].join();
      joins.set(key,(joins.get(key)??0)+1);
    }
    if (y>284.8) {
      expect(Math.abs(v)).toBeCloseTo(5.4);
      expect(u< -13.17 || u>11.53).toBe(true);
    }
  }
  for (const u of [-13.5,-4.6,4.4,12]) for (const v of [-5.4,5.4])
    expect(joins.get([u.toFixed(1),v.toFixed(1)].join())).toBeGreaterThanOrEqual(2);
});

it('carries the street stripe and footways across both hood joins', () => {
  const stripe:number[][][]=[], walks:number[][][]=[];
  drawBuckheadNsFar({quad(a,b,c,d,colour) {
    if (colour==='#d8bd79') stripe.push([a,b,c,d]);
    if (colour==='#c4beaa') walks.push([a,b,c,d]);
  }},undefined,true);
  for (const strip of [stripe,walks.filter((_,i)=>i%2===0),walks.filter((_,i)=>i%2===1)]) {
    expect(strip).toHaveLength(3);
    for (let i=1;i<3;i++) {
      expect(strip[i][0]).toEqual(strip[i-1][1]);
      expect(strip[i][3]).toEqual(strip[i-1][2]);
    }
  }
  for (const [a,,,d] of stripe)
    expect(.933*(d[0]-a[0])-.36*(d[2]-a[2])).toBeCloseTo(.4);
});

it('keeps both Low rail pairs through the first bridge without doubling them on approach', () => {
  const steel = (draw: (body: Builder) => void) => {
    const body = new Builder();
    const edges: number[][] = [];
    body.quad = (a,b,c,d,colour) => {
      if (colour === '#b0ae9f') edges.push([(a[0]+b[0])/2,(a[2]+b[2])/2,(d[0]+c[0])/2,(d[2]+c[2])/2]);
    };
    draw(body);
    return edges;
  };
  const resident = steel(body => drawBuckheadNsFar(body,undefined,true));
  const local = steel(body => drawBuckheadNsLowDetail(body,[1394,-6500]));
  expect(resident).toHaveLength(30);
  expect(resident.filter(([,z]) => z > -6501)).toHaveLength(4);
  for (const [, ,x,z] of resident) {
    expect([...resident,...local].filter(([u,v])=>Math.hypot(u-x,v-z)<1e-6)).toHaveLength(1);
  }
  expect(local.every(([,z]) => z < -6604)).toBe(true);
});
