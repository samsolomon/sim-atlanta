import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Frustum, Color, Group, Mesh, MeshLambertMaterial, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Builder } from '../../vignette/geom';
import { armourLead } from '../north-profile-study';
import { GroundGrid } from '../../terrain/grid';
import { armourLayout, armourRailhead, drawArmourTrack } from './armour-track';
import { armourCarModel, armourPilotCars, indexedArmourCar } from './armour-stock';
import { Reader } from './packets';
import { geometry, shared } from './upload';
import { RailArea } from './rail-area';
import { northWay } from './north-way';
import { bed, cross, mains } from './north-track';
import { pickVehicle } from '../pick';
import { armourCost, armourGeometry } from './armour-draw';
import { buildArmourShopShell } from '../../models/landmarks/armour-shop';

const root = process.env.CITY_STRIP_ROOT;
const {pilotLine:armourPilotLine,rimMetres:armourRimMetres}=armourLayout();

it.each([false,true])('uses the existing R16 end ring and carries the CQ400 pair across it (high %s)', high=>{
  const source=new URL('../../../../pipeline/prototypes/square-board/r16/',import.meta.url);
  const ground=new GroundGrid(JSON.parse(readFileSync(new URL('ground.json',source),'utf8')),
    Uint8Array.from(readFileSync(new URL('ground.i16',source))).buffer);
  const existing=armourLead((x,z)=>ground.sample(x,z)!-ground.manifest.vertical.sceneZeroNavd88M);
  const end=existing.line.at(existing.line.length);
  const bed=existing.at(existing.line.length);
  const body = new Builder();
  drawArmourTrack(body,high);
  const g=body.geometry(), pos=g.getAttribute('position');
  for (const [offset,lift] of [[-1.6,0],[1.6,0],[-.7625,.07],[-.6725,.07],[.6725,.07],[.7625,.07]]) {
    let error=Infinity;
    for (let i=0;i<pos.count;i++)
      error=Math.min(error,Math.hypot(pos.getX(i)-end.x-end.nx*offset,pos.getY(i)-bed-lift,pos.getZ(i)-end.z-end.nz*offset));
    expect(error).toBeLessThan(.001);
  }
  // Both cars travel the whole crossing, from their leading nose to their trailing nose.
  for(let s=armourRimMetres-25;s<=armourRimMetres+25;s+=.25) {
    const cars=armourPilotCars(s);
    const points=cars.map(m=>new Vector3().setFromMatrixPosition(m));
    expect(points.every(p=>Number.isFinite(p.y))).toBe(true);
    expect(points[0].distanceTo(points[1])).toBeCloseTo(23.8,1);
    for (const [i,car] of cars.entries()) {
      const dir=i ? 1 : -1;
      for (const axle of [-7.75,7]) {
        const metres=s+dir*(11.9+axle);
        const onRail=armourPilotLine.at(metres);
        const actual=new Vector3(0,0,axle).applyMatrix4(car);
        expect(actual.distanceTo(new Vector3(onRail.x,armourRailhead(armourPilotLine,metres),onRail.z))).toBeLessThan(.001);
      }
    }
  }
  const mesh=armourCarModel(high);
  const railTriangles=pos.count/3, carTriangles=mesh.getAttribute('position').count/3;
  console.log(JSON.stringify({high,railTriangles,carTriangles,pilotTriangles:railTriangles+2*carTriangles,
    withOneParked:railTriangles+4*carTriangles,withFourParked:railTriangles+10*carTriangles}));
  g.dispose();
  mesh.dispose();
});

it.each(['low','high'] as const)('packs the %s pilot in the same draw and pays for its buffers',tier=>{
  const base=northWay(), pilot=northWay({tier,pilot:true}), stock=indexedArmourCar(false);
  const attrBytes=(g:typeof base.mesh.geometry)=>Object.values(g.attributes)
    .reduce((n,attr)=>n+attr.array.buffer.byteLength,g.index!.array.buffer.byteLength);
  const {geometry:before}=base.mesh,{geometry:after}=pilot.mesh;
  const stockBytes=attrBytes(stock);
  const full=indexedArmourCar(true);
  const bytes=2*(attrBytes(after)-attrBytes(before))+stockBytes;
  expect(pilot.mesh.material.type).toBe(base.mesh.material.type);
  expect(pilot.mesh.children).toHaveLength(0);
  expect(after.groups).toHaveLength(0);
  const triangles=(after.index!.count-before.index!.count)/3;
  expect(triangles).toBeLessThanOrEqual(tier==='low'?800:2250);
  expect(bytes).toBeLessThan(tier==='low'?128*1024:256*1024);
  const extraParked=stock.attributes.position.count*21*2+stock.index!.count*2*2;
  console.log(JSON.stringify({tier,triangles,bytes,stockBytes,parkedPairTriangles:stock.index!.count*2/3,
    parkedPairBytes:extraParked*2,fullPairBytes:4*(21*full.attributes.position.count+2*full.index!.count)}));
  for (const way of [pilot,base]) way.dispose();
  stock.dispose();
  full.dispose();
});

it.each(['pilot','low','high'] as const)('finds rails across the R16 rim on %s',tier=>{
  const pilot=tier==='pilot';
  const line=pilot ? armourPilotLine : armourLayout().shuntLine;
  const way=northWay({tier:tier==='high'?'high':'low',pilot}),ray=new Raycaster();
  const down=new Vector3(0,-1,0);
  ray.far=.065;
  const from=armourRimMetres-12,to=armourRimMetres+12;
  let worst=0;
  for(let s=from;s<=to;s+=.25) {
    const {x,z,nx,nz}=line.at(s);
    const y=armourRailhead(line,s);
    for(const w of [-.7175,.7175]) {
      ray.set(new Vector3(x+w*nx,y+.04,z+w*nz),down);
      const hit=ray.intersectObject(way.mesh,false)[0];
      expect(hit,`railhead at ${s}, ${w}`).toBeDefined();
      worst=Math.max(worst,Math.abs(hit.point.y-y));
    }
  }
  expect(worst).toBeLessThan(.02);
  way.dispose();
});

it('prices the original track batch and shell apart from the fan',()=>{
  const b=new Builder();
  drawArmourTrack(b,false,false);
  const shell=buildArmourShopShell(true,true);
  let shop=0;
  shell.group.traverse(object=>{
    if (!(object instanceof Mesh)) return;
    shop+=object.geometry.attributes.position.count/3;
    object.geometry.dispose();
    object.material.dispose();
  });
  console.log(JSON.stringify({track:b.vertices/3,shop,staticBeforeStops:b.vertices/3+shop}));
  expect(b.vertices/3+shop).toBeLessThan(4000);
});

it.each(['low','high'] as const)('holds the %s yard to its draw and buffer allowance',tier=>{
  const base=northWay(), yard=northWay({tier}), source=indexedArmourCar(false);
  const bytes=(g:typeof base.mesh.geometry)=>Object.values(g.attributes)
    .reduce((n,attr)=>n+attr.array.buffer.byteLength,g.index!.array.buffer.byteLength);
  const {geometry:before}=base.mesh,{geometry:after}=yard.mesh;
  let resident=2*(bytes(after)-bytes(before))+bytes(source);
  let triangles=(after.index!.count-before.index!.count)/3;
  if(tier==='high'){
    const view=new Frustum();
    for(const p of view.planes)p.constant=1e6;
    yard.yardBatch!.finish(new PerspectiveCamera(),view,1);
    const g=(yard.mesh.getObjectByName('North Line distant') as Mesh<import('three').InstancedBufferGeometry>).geometry;
    expect(g.instanceCount).toBe(48);
    triangles+=g.instanceCount*g.attributes.position.count/3;
    resident+=2*(g.attributes.railFrame.array.byteLength+g.attributes.railService.array.byteLength-120*80);
  }
  console.log(JSON.stringify({tier,resident,triangles,sets:yard.yardSets.length}));
  expect(yard.yardSets).toHaveLength(9);
  expect(after.groups).toHaveLength(0);
  expect(yard.mesh.children).toHaveLength(tier==='high'?1:0);
  expect(yard.mesh.material.type).toBe(base.mesh.material.type);
  expect(triangles).toBeLessThanOrEqual(tier==='low' ? 7794 : armourCost({tier}).triangles);
  expect(resident).toBeLessThanOrEqual(armourCost({tier}).bytes);
  for(const way of [yard,base]) way.dispose();
  source.dispose();
});

it('the shop occludes a through train across the yard',()=>{
  const way=northWay({tier:'low'}), train=new Group(), car=new Mesh(undefined,new MeshLambertMaterial());
  const z=-6670,x=cross(mains[0].pts,z),y=bed(z,true);
  car.position.set(x,y,z);
  car.userData.trainId='through-red';
  train.add(car);
  train.updateMatrixWorld(true);
  const camera=new PerspectiveCamera(25,1,1,1000);
  camera.position.set(2010,-62,z);
  camera.lookAt(x,y+3,z);
  camera.updateMatrixWorld(true);
  expect(pickVehicle(300,300,600,600,camera,train,[],[],[])).toEqual({kind:'train',id:'through-red'});
  expect(pickVehicle(300,300,600,600,camera,train,[],[],[way.mesh],undefined,undefined,undefined,undefined,
    {mesh:way.mesh,sets:way.yardSets,armourMoving:way.armourMoving})).toBeNull();
  way.dispose();
  car.material.dispose();
  car.geometry.dispose();
});

it.runIf(root)('checks the first approach against the staged sharp terrain',async()=>{
  const reader=new Reader(async path=>new Response(Uint8Array.from(readFileSync(join(root!,String(path))))));
  const signal=new AbortController().signal;
  const {strip}=await reader.open(JSON.parse(readFileSync(join(root!,'pin.json'),'utf8')),signal);
  const row=strip.rows.find(r=>r.key==='0/40/31')!;
  const index=shared(strip.shared['800'],await reader.packet(strip.shared['800'],signal));
  const g=geometry(row.terrain,await reader.packet(row.terrain,signal),index);
  const area=new RailArea(row,g), body=new Builder();
  drawArmourTrack(body,false);
  const ballast=new Color('#786d5e');
  let gap=Infinity;
  // Every 25 cm across each drawn ballast triangle edge. Small intersections
  // still require the full triangle audit before shipping.
  for(let i=0;i<body.pos.length;i+=9) {
    if (Math.abs(body.col[i]-ballast.r)>1e-6 || Math.abs(body.col[i+1]-ballast.g)>1e-6) continue;
    for(let j=0;j<3;j++) {
      const a=i+3*j,b=i+3*((j+1)%3);
      const steps=Math.ceil(Math.hypot(body.pos[a]-body.pos[b],body.pos[a+2]-body.pos[b+2])/.25);
      for(let k=0;k<=steps;k++) {
        const f=k/Math.max(1,steps);
        const x=body.pos[a]+f*(body.pos[b]-body.pos[a]),z=body.pos[a+2]+f*(body.pos[b+2]-body.pos[a+2]);
        const ground=area.groundAt(x,z);
        if(ground!==null) gap=Math.min(gap,body.pos[a+1]+f*(body.pos[b+1]-body.pos[a+1])-ground);
      }
    }
  }
  console.log(JSON.stringify({sharpBallastMinM:gap}));
  area.dispose();
  g.dispose();
  expect(gap).toBeGreaterThan(-.03);
});

it('keeps two groups of dark windows and a stripe per Low side on 12 quads',()=>{
  const stock=armourGeometry({tier:'low'});
  try {
    const palette=['#2f6fc0','#efbd2f','#ec8a2b'];
    for(const [car,g] of stock.sets[1].cars.entries()) {
      expect(g.index!.count).toBe(72);
      const {color,position}=g.attributes;
      const count=(side:number,paint:string)=>{
        const sample=new Color(paint);
        let n=0;
        for(let i=0;i<position.count;i++) {
          if(position.getX(i)*side>0 && new Color().fromBufferAttribute(color,i).getHex()===sample.getHex()) n++;
        }
        return n;
      };
      for(const side of [-1,1]){
        expect(count(side,'#1d232b')).toBe(8);
        expect(count(side,palette[Math.min(car,5-car)])).toBe(4);
      }
    }
  } finally {stock.releaseStatic(); stock.dispose();}
});
