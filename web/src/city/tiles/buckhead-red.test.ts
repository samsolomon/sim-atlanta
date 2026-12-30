import { expect, it } from 'vitest';
import { Builder } from '../../vignette/geom';
import { RED_JOIN, ringPoint, trackRing, trackColours } from './buckhead-bores';
import { drawNorthernRed } from './buckhead-red';
import { drawCanterbury } from './canterbury';
import { approachMask, approachTicket } from './north-detail';
import { northWay } from './north-way';
import { cost, limits, Selection } from './selection';

it.each(['far','low','high'] as const)('continues the actual %s Canterbury section to the north plane',form=>{
  const north = new Builder(), south = new Builder();
  drawNorthernRed(north,form,()=>-65);
  drawCanterbury(south,form,()=>-65);
  const at = (body:Builder,z:number) => {
    const out = new Set<string>();
    for(let i=0;i<body.pos.length;i+=3) {
      if (body.pos[i+2]===z && body.pos[i]>2900) out.add(body.pos.slice(i,i+3).map(Math.fround).join());
    }
    return out;
  };
  expect(at(north,RED_JOIN)).toEqual(at(south,RED_JOIN));
  expect(north.pos.every(Number.isFinite)).toBe(true);
  const edges = new Set<string>();
  for(let i=0;i<north.pos.length;i+=3) {
    const z = north.pos[i+2];
    if(z===-11300) edges.add(north.pos.slice(i,i+3).map(Math.fround).join());
    if(z < -11300 || z > RED_JOIN) throw Error('Red outside cut');
  }
  for(const side of [0,1] as const) {
    const p = trackRing('RED',side,-11300);
    for(const u of [-1.6,1.6]) expect(edges.has(ringPoint(p,u,0).map(Math.fround).join())).toBe(true);
    if(form!=='far') for(const u of [-.7625,-.6725,.6725,.7625])
      expect(edges.has(ringPoint(p,u,.07).map(Math.fround).join())).toBe(true);
  }
  if(form==='far') expect(north.pos.length/9).toBe(218);
  console.log(form,'Red triangles',north.pos.length/9);
});

it('keeps the two inside parapets apart along every overlapping pair of deck chords',()=>{
  const rows: number[][][] = [[],[]];
  drawNorthernRed({quad(a,b,c,d,colour){
    if(colour!=='#d8d2bf' || a[2]<=-9475.72) return;
    // The inside faces are 0.6 and 0.5 m high. Use height to
    // distinguish the sides even if a regression crosses the centreline.
    for (const side of [0,1] as const) {
      const p = trackRing('RED',side,a[2]);
      if (Math.abs(a[1]-p.bed-(side===0 ? .6 : .5)) < 1e-6)
        rows[side].push([a[2],b[2],a[0],b[0]]);
    }
  }},'low',()=>-65);
  let min = Infinity;
  for(const a of rows[0]) for(const b of rows[1]){
    const lo=Math.max(a[1],b[1]),hi=Math.min(a[0],b[0]);
    if(lo>hi) continue;
    for (const z of [lo,hi]) {
      const at = ([u,v,x,y]:number[])=>x+(y-x)*(z-u)/(v-u);
      min=Math.min(min,at(b)-at(a));
    }
  }
  expect(min).toBeGreaterThan(.08);
  expect(min).toBeLessThan(.2);
});

it.each(['low','high'] as const)('drops %s Red detail before returning to the dual east view',tier=>{
  const ledger=new Selection(tier), way=northWay({tier},tier,undefined,ledger);
  try {
    const far=way.mesh.geometry;
    const areas=new Map([['0/41/28',{}]]);
    const mask=approachMask(2930,-9372,300,areas);
    expect(mask & 6).toBe(6);
    way.approachDetail(mask,1,()=>-65);
    expect(ledger.charged(approachTicket)).toBe(true);
    expect(way.mesh.geometry).not.toBe(far);
    const away=approachMask(2000,-6500,540,areas);
    expect(away).toBe(0);
    way.approachDetail(away,2,()=>-65);
    expect(way.mesh.geometry).toBe(far);
    expect(ledger.total()).toEqual(cost(0));
    ledger.charge('other',cost(limits[tier].bytes));
    way.approachDetail(mask,3,()=>-65);
    expect(way.mesh.geometry).toBe(far);
  } finally {way.dispose();ledger.dispose();}
});

it('bounds the displacement of both ballast edges at every near-to-far handover',()=>{
  const collect = (form:'far'|'low') => {
    const panels: number[][][] = [];
    drawNorthernRed({quad(a,b,c,d,colour){
      if (colour===(form==='far'?trackColours.farBed:'#786d5e')) panels.push([a,b,c,d]);
    }},form,()=>-65);
    return panels;
  };
  const far=collect('far'), near=collect('low');
  expect(far.length*2).toBe(218);
  let lateral=0, vertical=0;
  for (const [source,target] of [[near,far],[far,near]]) {
    for (const [a,b,c,d] of source) for (const [left,right] of [[a,d],[b,c]]) {
      const z = left[2];
      const panel = target.find(([u,v]) => u[2]<=z && z<=v[2] &&
        Math.abs(u[0]+(v[0]-u[0])*(z-u[2])/(v[2]-u[2])-left[0])<1);
      if (!panel) throw Error('Missing Red ballast opposite '+left);
      const [u,v,w,t] = panel;
      for (const [p,q,r] of [[left,u,v],[right,t,w]]) {
        const f = (z-q[2])/(r[2]-q[2]);
        lateral=Math.max(lateral,Math.abs(p[0]-q[0]-f*(r[0]-q[0])));
        vertical=Math.max(vertical,Math.abs(p[1]-q[1]-f*(r[1]-q[1])));
      }
    }
  }
  console.log('Red handover maximum x and y (m)',lateral,vertical);
  // The two forms simplify separately. Sum the error bounds of both.
  expect(lateral).toBeLessThanOrEqual(.30+.045);
  expect(vertical).toBeLessThanOrEqual(.12+.035);
});
