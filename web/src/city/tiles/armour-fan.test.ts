import { Box3, Color, Mesh, Raycaster, Triangle, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { shopRoads } from '../../models/landmarks/armour-shop-plan';
import { buildArmourShopShell } from '../../models/landmarks/armour-shop';
import { TRACK_GAUGE } from '../../terrain/track-bed';
import { CAR_WIDTH } from '../../vignette/cq400';
import { paintArmour } from './armour-ground';
import { Builder } from '../../vignette/geom';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { northLead, washRoad, extraStorage } from './armour-west';
import { westSpineEnd } from '../../models/landmarks/armour-yard-plan';
import { bed, mains } from './north-track';
import { drawFan, fanLines } from './armour-fan';
import { armourLayout, armourWorld } from './armour-track';
import { northWay } from './north-way';
import { landOriginY } from './upload';

it('joins both east roads to road three and keeps the mapped stops and two through joins',()=>{
  const roads=[...armourLayout().serviceRoads.map(path=>path.map(armourWorld)), ...fanLines().map(line=>line.pts)];
  const degree=new Map<string,number>();
  for(const road of roads) for(let i=1;i<road.length;i++) {
    for(const p of [road[i-1],road[i]]) degree.set(p.join(),(degree.get(p.join())??0)+1);
  }
  expect(degree.get(armourWorld(shopRoads[0].east.at(-1)!).join())).toBe(3);
  expect(degree.get(armourWorld(shopRoads[2].east.at(-2)!).join())).toBe(3);
  // Sixteen eastern ends, two west tails, the R16 boundary and NR.
  const {lead,berths,shuntLine}=armourLayout();
  const endPoints=[...berths,shuntLine].map(line=>line.pts.at(-1)!);
  const nr=armourWorld(northLead.at(-1)!);
  expect(mains[1].pts.some(([x,z])=>Math.hypot(x-nr[0],z-nr[1])<.01)).toBe(true);
  const expected=[...endPoints,...extraStorage.map(path=>armourWorld(path.at(-1)!)),
    armourWorld(washRoad.at(-1)!),armourWorld(westSpineEnd),armourWorld(lead[0]),nr];
  expect([...degree.keys()].filter(k=>degree.get(k)===1).sort()).toEqual(expected.map(p=>p.join()).sort());
});

it('keeps the piers off the creek and freight alignment and lands on the NR railhead',()=>{
  const body=new Builder();
  drawFan(body,false);
  const pier=new Color('#a89f8e').toArray();
  const [nx,nz]=armourWorld(northLead.at(-1)!);
  const piers=new Set<number>();
  for(let i=0;i<body.pos.length;i+=3) {
    const x=body.pos[i], z=body.pos[i+2];
    if(pier.every((v,k)=>Math.abs(body.col[i+k]-v)<1e-6)) {
      // OSM 601780185 from the GA 400 survey, either side of its bend.
      const offset=x-1664.684;
      const freightZ=-6834.884+offset*(offset<0 ? 3.335/24.573 : 49.482/326.963);
      expect(Math.abs(z-freightZ)).toBeGreaterThan(9);
      expect(Math.abs(z+6865)).toBeGreaterThan(15);
      piers.add(Math.round(z/10));
    }
  }
  expect(piers.size).toBe(4);
  // The NR turnout now belongs to the main sweep. Test the assembled
  // section on either side of the switch, including its shared crown.
  const way=northWay({tier:'low'});
  try {
    const ray=new Raycaster(),down=new Vector3(0,-1,0);
    ray.far=.06;
    const tangent=mains[1].at(mains[1].cum[mains[1].pts.findIndex(([x,z])=>Math.hypot(x-nx,z-nz)<.02)]);
    for(const dz of [-.25,0,.25]) for(const side of [-1,1]){
      const z=nz+dz;
      const x=nx+dz*tangent.dx/tangent.dz+side*TRACK_GAUGE/2/Math.abs(tangent.dz);
      ray.set(new Vector3(x,bed(z)+.11,z),down);
      expect(ray.intersectObject(way.mesh,false)[0]?.point.y).toBeCloseTo(bed(z)+.07,3);
    }
  } finally {way.dispose();}
});

it('clears the whole CQ400 envelope at fourteen sills and under the control bridge',()=>{
  const site=buildArmourShopShell(true,true);
  const shell:Triangle[]=[];
  for(const child of site.group.children) if(child instanceof Mesh) {
    const g=child.geometry;
    const vertex=(i:number)=>new Vector3().fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i);
    for(let i=0;i<(g.index?.count ?? g.attributes.position.count);i+=3)
      shell.push(new Triangle(vertex(i),vertex(i+1),vertex(i+2)));
    g.dispose();
    child.material.dispose();
  }
  function clearance(x:number,z:number,half:number,depth:number,head:number) {
    const envelope=new Box3(new Vector3(x-depth,.31,z-half),new Vector3(x+depth,.31+head,z+half));
    expect(shell.some(t=>envelope.intersectsTriangle(t)),[x,z].join()).toBe(false);
  }
  for(const {passage} of shopRoads) for(const [x,z] of passage) clearance(x,z,CAR_WIDTH/2+.1,2,4.4);
  clearance(54.53,-36.6,8.9,2.1,7);
});

it.each(['low','high'] as const)('keeps both rails through the %s yard doors and parks eight six-car sets',tier=>{
  const way=northWay({tier});
  try {
    expect(way.yardSets.map(s=>s.matrices.length)).toEqual([2,6,6,6,6,6,6,6,6]);
    for(const set of way.yardSets.slice(1)) {
      const positions=set.matrices.map(m=>new Vector3().setFromMatrixPosition(m));
      expect(positions[0].distanceTo(positions[5])).toBeCloseTo(119,0);
    }
    const ray=new Raycaster();
    const y=landOriginY+249.6+.31;
    ray.far=.065;
    for(const {passage} of shopRoads) for(const [u,v] of passage)
      for(const side of [-1,1]) for(const dx of [-.25,.25]) {
        const [x,z]=armourWorld([u+dx,v+side*TRACK_GAUGE/2]);
        ray.set(new Vector3(x,y+.04,z),new Vector3(0,-1,0));
        const hit=ray.intersectObject(way.mesh,false)[0];
        expect(hit?.point.y,[u,v,side,dx].join()).toBeCloseTo(y,2);
      }
  } finally { way.dispose(); }
});

it('seats both west stops on the 249.6 m yard pad below the main line',()=>{
  const lines=fanLines();
  const draw=new Builder();
  drawFan(draw,true);
  const gravel=new Color('#786d5e').toArray();
  for(const [x,z] of [lines[0].pts[0],lines.at(-3)!.pts.at(-1)!]) {
    const ends=[];
    for(let i=0;i<draw.pos.length;i+=3) {
      if(Math.hypot(draw.pos[i]-x,draw.pos[i+2]-z)<2 && gravel.every((v,j)=>Math.abs(v-draw.col[i+j])<1e-6))
        ends.push(draw.pos[i+1]-landOriginY);
    }
    expect(ends.length).toBeGreaterThan(1);
    for(const h of ends) expect(h).toBeCloseTo(249.84,3);
  }
});

it('keeps overlapping floodlights above the night mask cutoff',()=>{
  const pools:{x:number;z:number;r:number;opacity:number}[]=[];
  const noop=()=>{};
  const ctx={
    save:noop,restore:noop,beginPath:noop,rect:noop,clip:noop,lineTo:noop,fill:noop,fillRect:noop,
    createRadialGradient(x:number,z:number,_start:number,_x:number,_z:number,r:number) {
      return {addColorStop(t:number,colour:string) {
        if(!t) pools.push({x,z,r,opacity:parseFloat(colour.split(',')[3])});
      }};
    },
  };
  paintArmour(ctx as unknown as CanvasRenderingContext2D,[1400,-7300,2200,-6500],-.5,-.5,801);
  expect(pools).toHaveLength(6);
  for(let x=1400;x<2300;x+=2) for(let z=-6750;z<-6600;z+=2) {
    const alpha=pools.reduce((a,p)=>a*(1-p.opacity*Math.max(0,1-Math.hypot(x-1400-p.x,z+7300-p.z)/p.r)),1);
    if(!(alpha>=.50)) throw Error('Dark mast overlap at '+[x,z,alpha]);
  }
});

it.each(['low','high'] as const)('prices both northern bridges and their leads separately on %s',tier=>{
  function cost(north:boolean) {
    const builder=new Builder();
    drawFan(builder,tier==='high',north);
    const raw=builder.geometry();
    const g=mergeVertices(raw);
    const triangles=g.index!.count/3;
    // North Line position, packed normal, half-float colour, 16-bit index.
    const bytes=2*(g.attributes.position.count*21+g.index!.count*2);
    raw.dispose();
    g.dispose();
    return {bytes,triangles};
  }
  const full=cost(true),partial=cost(false);
  const bytes=full.bytes-partial.bytes,triangles=full.triangles-partial.triangles;
  console.log({tier,bytes,triangles});
  expect(bytes).toBeGreaterThan(0);
  expect(triangles).toBeGreaterThan(0);
});

it.each(['low','high'] as const)('lights the embedded yard roofs including the moving pair on %s',tier=>{
  const way=northWay({tier});
  try {
    const {index,attributes:{color}}=way.mesh.geometry;
    const day=Array.from({length:color.count},(_,i)=>color.getX(i));
    way.night(1);
    for(const set of way.yardSets) {
      const [start,end]=set.faces;
      if(tier==='high' && set!==way.yardSets[0]) {
        expect(start).toBe(end);
        expect(way.yardBatch).toBeDefined();
        continue;
      }
      let lit=0;
      for(let k=start*3;k<end*3;k++) {
        const i=index!.getX(k);
        if(color.getX(i)>day[i]*2) {
          if(tier==='low' && set!==way.yardSets[0])
            expect(way.mesh.geometry.attributes.normal.getY(i)).toBeGreaterThan(.99);
          lit++;
        }
      }
      expect(lit,set.id).toBeGreaterThan(0);
    }
  } finally { way.dispose(); }
});
