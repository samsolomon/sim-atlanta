import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish } from '../vignette/world';
import { edge, frame } from './krog-frame';

const citizenId = 'osm:way:1396654875';
const connectingRetailId = 'osm:way:1396654874';

const brick = surfaces.brick({ colour: 'brown' }).colour;
const concrete = surfaces.concrete().colour;
const siding = '#727980', rail = '#565f62', glass = '#697c82';
const paving = '#d2b696', canopy = '#817264';
type Ground = (x: number, z: number) => number | null;

// Trail-side seating pockets stop before the mapped access lanes and steps.
const patios = [
  { x: 2397.1, z: -76.2, length: 11.0, depth: 3.4 },
  { x: 2399.4, z: -95.0, length: 12.4, depth: 4.5 },
  { x: 2404.4, z: -123.1, length: 10.8, depth: 4.2 },
];
const span = (x: number, z: number) => frame(x, z, Math.PI / 2 - .15);

function paintPolygon(ctx: CanvasRenderingContext2D, points: P2[], colour: string) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

export function paintCitizenPatios(ctx: CanvasRenderingContext2D) {
  for (const { x, z, length, depth } of patios) {
    const { plan } = span(x, z);
    const u = length / 2, v = depth / 2;
    paintPolygon(ctx, [plan(-u,-v), plan(u,-v), plan(u,v), plan(-u,v)], paving);
    paintPolygon(ctx, [plan(-u,v-.8), plan(-u+2.7,v-.8), plan(-u+2.7,v), plan(-u,v)], '#748065');
  }
}

function dressPatios(b: Builder, lights: Builder, ground: Ground) {
  for (const { x, z, length, depth } of patios) {
    const patio = span(x, z);
    for (const u of [-3.20, 0, 3.20]) {
      const y = ground(...patio.plan(u, .15));
      if (y === null) continue;
      patio.box(b,u,.15,1.24,.84,y+.65,y+.77,'#8f784e');
      patio.box(b,u,.15,.11,.11,y-.05,y+2.3,'#505252');
      patio.box(lights,u,1.34,.33,.32,y+2.02,y+2.27,'#fff1d2');
      const peak = patio.plan(u,.15);
      const rim: P2[] = [patio.plan(u-1.31,-1.05), patio.plan(u+1.31,-1.05),
        patio.plan(u+1.31,1.35), patio.plan(u-1.31,1.35)];
      for (let i = 0; i < rim.length; i++) {
        const p = rim[i], q = rim[(i+1)%rim.length];
        b.tri([peak[0],y+2.48,peak[1]], [q[0],y+2.10,q[1]], [p[0],y+2.10,p[1]], u < 0 ? '#e0ab5e' : '#c27959');
      }
    }
    const y = ground(...patio.plan(-length/2 + 1.35, depth/2 - .4));
    if (y !== null) {
      patio.box(b,-length/2+1.35,depth/2-.4,2.7,.8,y-.13,y+.4,'#887e6c');
      patio.box(b,-length/2+1.35,depth/2-.4,2.5,.65,y+.32,y+.63,'#6b7a54');
    }
  }
}

function citizen(high: boolean, ground: Ground, retailWing: boolean): BuildingFinish {
  return {
    wall: siding, roof: '#b9b7ad', parapet: .34, fallbackHeight: 4.7,
    drawRing(b, ring, hole, base, top, lamps, warmWash = lamps) {
      if (high && !retailWing && !hole) dressPatios(b, warmWash, ground);
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], c = ring[(i+1)%ring.length], face = edge(a, c);
        const mid = face.length / 2;
        const trail = !hole && a[1] - c[1] > Math.abs(c[0] - a[0]) * .5 && Math.min(a[0], c[0]) > 2390;
        const storefront = trail && face.length > 3.5;
        const trimTop = retailWing ? top : base + 4.4;
        const wall = !retailWing && (i === 7 || i === 28) ? brick : siding;
        const recess = storefront && high ? -.62 : 0;
        if (!retailWing) face.pane(b,mid,0,face.length,trimTop,top,wall);
        face.pane(b,mid,recess,face.length,base-.5,trimTop,storefront ? concrete : wall);
        if (recess) {
          face.topFace(b,mid,recess/2,face.length,-recess,trimTop,concrete);
          for (const u of [.11, face.length-.11]) {
            face.box(b,u,recess/2,.22,-recess,base-.35,trimTop,concrete);
          }
        }
        const bayCount = Math.max(1,Math.round(face.length / (high ? 3.8 : 5.1)));
        const bayWidth = face.length / bayCount;
        if (storefront) {
          for (let j=0; j<bayCount; j++) {
            const u = (j+.5)*bayWidth;
            const [x,z] = face.plan(u,.3);
            const sill = Math.max(base,ground(x,z) ?? base) + .11;
            face.pane(b,u,recess+.04,bayWidth*.89,sill,trimTop-.22,rail);
            for (const offset of [-.21,.21]) {
              face.pane(warmWash,u+offset*bayWidth,recess+.10,bayWidth*.43,sill+.09,trimTop-.31,'#e4bc91');
            }
            if (high && (j+i)%3!==1) {
              face.box(b,u,.63,bayWidth*.84,1.8,trimTop-.2,trimTop-.03,i%2 ? '#4b5d60' : canopy);
            }
          }
        }
        if (retailWing || face.length < 2.5) continue;
        const floor = (top - trimTop) / 6;
        for (let level=0; level<6; level++) {
          const y = trimTop + level * floor;
          for (let j=0; j<bayCount; j++) {
            const u = (j+.5)*bayWidth;
            const occupied = (j*7+i*5+level*11)%23<7;
            const windowWidth = bayWidth * (trail ? .57 : .47);
            face.pane(b,u,.045,bayWidth*.96,y+.07,y+floor-.13,(i+j*3)%7<3 ? concrete : level<2 ? '#9c8b7c' : '#7e8589');
            face.pane(occupied ? lamps : b,u,.095,windowWidth,y+.63,y+floor-.54,occupied ? '#a29381' : glass);
            if (high && trail && face.length > 6 && (j+i)%3===0) {
              face.box(b,u,.66,windowWidth+.67,1.56,y+.33,y+.55,concrete);
              face.pane(b,u,1.42,windowWidth+.56,y+.55,y+1.37,rail);
            }
          }
        }
      }
    },
  };
}

export function citizenFinishes(high: boolean, ground: Ground) {
  const main = citizen(high, ground, false), link = citizen(high, ground, true);
  return (id: string) => id === citizenId ? main : id === connectingRetailId ? link : undefined;
}
