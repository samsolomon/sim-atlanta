import {firstPlacement,packRoad,approachCuts} from './placement';
import {expect,it} from 'vitest';
import fixture from './fixture';
import {adapt,buildRoadStudy} from './adapter';
import {roadLint} from '../../../src/terrain/road-lint';
import {ribbons} from '../../../src/terrain/connector-corridor';
import * as T from 'three';
import {financialCenter} from './afc';
import {channel} from '../../../src/models/landmarks/financial-center';
import {baseGround,FLOOR_H,PANE_W,ROW_H} from '../../../src/models/landmarks/financial-center/facade';
import {atrium} from '../../../src/models/landmarks/financial-center/massing';
import {batchLandmarks,StaticLandmarkMaterial} from '../../../src/materials/landmark-batch';
import afc from '../../../../pipeline/prototypes/ga400/afc.json';

// The lab filters extruded caps three vertices at a time, which needs unindexed triangles.
it('gets unindexed triangles from ExtrudeGeometry',()=>{
  const shape=new T.Shape([[0,0],[5,0],[5,5]].map(p=>new T.Vector2(...p)));
  expect(new T.ExtrudeGeometry(shape,{depth:2,bevelEnabled:false}).index).toBeNull();
});

it('binds all new axes before resolving ribbons',()=>{
  expect(Object.keys(fixture.ways).length).toBeGreaterThan(0);
  for(const id in fixture.ways) expect(ribbons.some(r=>r.id===Number(id))).toBe(true);
});

for (const tier of ['low','high'] as const) for(const [name,patch] of Object.entries(fixture.patches)) {
  it(name+' '+tier,()=>{
    const {city,grid}=adapt(patch);
    const study=buildRoadStudy(city,grid,tier);
    try {
      const {transport,surface}=study;
      const [id,x,z,h] = (name==='peachtree'||name==='afc') ? [96433091,2216,-10386,303.15]
        : name==='stack' ? [274792332,3144,-7644,278.66] : [38982156,2065,-6500,0];
      const run=city.terrainTransport!.roads[patch.roads.findIndex(r=>r.way===id)];
      const levelAt=(x:number,z:number)=>transport.deckAt(x,z,run);
      const y=levelAt(x,z);
      expect(y).not.toBeNull();
      if(h) expect(Math.abs(y!+323.8-h)).toBeLessThan(.6);
      const bounds={minX:x-35,maxX:x+35,minZ:z-35,maxZ:z+35};
      const result=roadLint(transport.group,[{id:name,bounds,terrain:[],terrainAt:surface.sampleScene.bind(surface)}],
        {bridges:[{id:String(id),board:name,box:bounds,levelAt,depthM:.95,crossings:[{x,z,spanM:14}]}]});
      const br=result.bridges![0];
      console.log(name,tier,y!+323.8,br.treadM2,br.clearanceM);
      expect(br.treadM2).toBeGreaterThan(0);
      expect(br.clearanceM).not.toBeNull();
      expect(br.clearanceM!).toBeGreaterThanOrEqual(4.9);
      if(name==='peachtree'){
        const walks = (globalThis as {__sidewalkDecks?: {merged:number; notMerged:unknown[]}[]}).__sidewalkDecks;
        expect(walks?.at(-1)).toMatchObject({merged:2,notMerged:[]});
        // Re-run the actual lint against an impossible girder depth.
        const bad=roadLint(transport.group,[{id:name,bounds,terrain:[],terrainAt:surface.sampleScene.bind(surface)}],
          {bridges:[{id:String(id),board:name,box:bounds,levelAt,depthM:.95+br.clearanceM!-4.8,crossings:[{x,z,spanM:14}]}]});
        expect(bad.boards[name].bridgeLowClearance).toBe(1);
      }
    } finally {study.dispose();}
  },60_000);
}


for(const [detail,finish,shellTriangles] of [['high','grid',3743],['low','grid',3193],['high','batch',4287],['low','batch',3843]] as const)it('keeps both road and track envelopes clear below one continuous AFC lid '+detail+' '+finish,()=>{
  const scene=new T.Scene();
  const {city,grid}=adapt(fixture.patches.afc);
  const studies=(['low','high'] as const).map(t=>buildRoadStudy(city,grid,t));
  const frame=financialCenter(scene,detail,finish);
  // No pane may run into the drawn ground, at either terrain tier.
  for(const study of studies){
    const court=baseGround(afc.towers.map(t=>t.ring));
    study.surface.carve(court);
    const [level,front,east]=court.map(y=>y.ring.map(p=>new T.Vector2(...p)));
    // The court itself is level at the surveyed 296 m, right up to its west edge.
    for(let u=.01;u<1;u+=.07)for(let v=.01;v<1;v+=.14){
      const p=level[0].clone().lerp(level[1],u).lerp(level[3].clone().lerp(level[2],u),v);
      const y=study.surface.sampleScene(p.x,p.y);
      expect(y,p.toArray().join()).not.toBeNull();
      expect(Math.abs(y!+323.8-296),p.toArray().join()).toBeLessThan(.05);
    }
    // The step along the whole west edge stands inside the retaining wall, below its top.
    {
      const drop=new T.Raycaster(),inward=level[1].clone().sub(level[0]).normalize(),outward=level[3].clone().sub(level[0]).normalize();
      let steps=0;
      for(let d=.65;d<6.55;d+=.1){ // The ring starts 0.6 m inside the building.
        const p=level[0].clone().addScaledVector(outward,d);
        const [hi,lo]=[-.3,.02].map(u=>study.surface.sampleScene(p.x+inward.x*u,p.y+inward.y*u)!);
        if(hi-lo<.05)continue;
        steps++;
        drop.set(new T.Vector3(p.x+inward.x*.02,hi+1,p.y+inward.y*.02),new T.Vector3(0,-1,0));
        scene.updateMatrixWorld(true);
        const top=drop.intersectObject(frame.shell)[0]?.point.y??-Infinity;
        expect(top,'uncovered court step at depth '+(d-.6).toFixed(2)).toBeGreaterThan(hi);
      }
      expect(steps).toBeGreaterThan(20);
    }
    // Its other edges meet the ground without a step.
    for(const [a,b] of [[front[2],front[3]],[front[1],front[2]],[east[1],east[2]],[level[1],level[2]],[level[2],level[3]]]){
      const out=new T.Vector2(b.y-a.y,a.x-b.x).normalize().multiplyScalar(.01);
      for(let t=.04;t<1;t+=.04){
        const p=a.clone().lerp(b,t),y0=study.surface.sampleScene(p.x+out.x,p.y+out.y),y1=study.surface.sampleScene(p.x-out.x,p.y-out.y);
        expect(y0===null||y1===null?0:Math.abs(y0-y1),p.toArray().join()).toBeLessThan(.05);
      }
    }
    for(const p of frame.sills){
      const y=study.surface.sampleScene(p.x,p.z);
      if(y!==null)expect(p.y,p.toArray().join()).toBeGreaterThan(y+.05);
    }
  }
  expect(frame.sills.length).toBeGreaterThan(10);
  const shell=frame.shell;
  // The grid's surface numbers are half floats, and the batch finish carries none.
  expect(shell.geometry.attributes.aSurface instanceof T.Float16BufferAttribute).toBe(finish==='grid');
  // The court's retaining wall is solid from its upper side too, just above the drawn ground.
  scene.updateMatrixWorld(true);
  for(const study of studies){
    const front=baseGround(afc.towers.map(t=>t.ring))[1].ring.map(p=>new T.Vector2(...p));
    const along=front[1].clone().sub(front[0]).normalize(),p=front[3].clone().lerp(front[0],.2).addScaledVector(along,-1.5);
    const y=study.surface.sampleScene(p.x,p.y)!+.15;
    const hit=new T.Raycaster(new T.Vector3(p.x,y,p.y),new T.Vector3(along.x,0,along.y)).intersectObject(shell)[0];
    expect(hit?.distance,'retaining wall').toBeLessThan(2);
    expect(frame.feet.length).toBeGreaterThan(20);
    for(const p of frame.feet){
      const y=study.surface.sampleScene(p.x,p.z);
      expect(y,p.toArray().join()).not.toBeNull();
      expect(p.y,p.toArray().join()).toBeLessThan(y!-.5);
    }
  }
  scene.updateMatrixWorld(true);
  (shell.material as T.Material).side=T.DoubleSide;
  const ray=new T.Raycaster();
  const up=new T.Vector3(0,1,0);
  const counts=frame(112,true);
  expect(counts).toMatchObject({shellTriangles,approachTriangles:1980});
  // The Buckhead savings arithmetic reserves this much for the whole complex.
  expect(counts.shellTriangles+counts.approachTriangles).toBeLessThanOrEqual(6340);
  for(const c of afc.channels){
    const {end,grade,offset}=channel(c);
    const half=c.width>10?6.5:2;
    let minimum=Infinity,terrainClearance=Infinity;
    for(let j=0;j<=Math.ceil(end);j++){
      const s=end*j/Math.ceil(end);
      // Exclude the two visual back faces inside the clipped recess.
      if(Math.min(Math.abs(s-4),Math.abs(s-end+4))<1)continue;
      for(const u of [-half,0,half]){
        const p=offset(s,u),base=grade(s)-323.8;
        ray.set(new T.Vector3(p.x,base+.7,p.y),up);
        const hit=ray.intersectObject(shell,false)[0];
        if(!hit)throw Error('Missing cover '+[c.id,s,u]);
        minimum=Math.min(minimum,hit.point.y-base);
        if(c.width>10)for(const study of studies){
          const y=study.surface.sampleScene(p.x,p.y);
          if(y===null)throw Error("Missing GA 400 surface");
          terrainClearance=Math.min(terrainClearance,hit.point.y-y);
        }
      }
    }
    console.log(c.id,minimum,terrainClearance);
    if(c.width>10)expect(terrainClearance).toBeGreaterThanOrEqual(4.9);
    expect(minimum).toBeGreaterThanOrEqual(c.width>10?4.9:5.5);
  }
  for(const study of studies)study.dispose();
},60_000);

// An unlit pane has to vanish into the wall: same colour, same normal, same material but for light.
for(const tier of ['high','low'] as const)it('keeps unlit AFC panes exactly the colour of their wall '+tier,()=>{
  const frame=financialCenter(new T.Scene(),tier,'batch'),{shell,lamps}=frame;
  frame.building.updateMatrixWorld(true);
  frame.setNight(0);
  const wall=shell.material as StaticLandmarkMaterial,body=shell.geometry.attributes,ray=new T.Raycaster();
  ray.far=.5;
  const offices:number[][]=[];
  let checked=0,court=0,lampEnds=0;
  for(const o of lamps.children as T.Mesh<T.BufferGeometry,StaticLandmarkMaterial>[]){
    expect(o.material.emissiveIntensity).toBe(0);
    for(const k of ['type','side','flatShading','vertexColors','reflectivity','envMap','fog'] as const)expect(o.material[k]).toBe(wall[k]);
    expect(o.material.color.equals(wall.color)).toBe(true);
    expect([o.castShadow,o.receiveShadow]).toEqual([shell.castShadow,shell.receiveShadow]);
    const {position:p,normal:n,color:c}=o.geometry.attributes;
    for(let i=0;i+5<p.count;i+=6){
      const [a,b,,,,d]=[0,1,2,3,4,5].map(k=>new T.Vector3().fromBufferAttribute(p,i+k));
      const normal=new T.Vector3().fromBufferAttribute(n,i),y=(a.y+d.y)/2+323.8;
      // Fixtures and the light spilled inside the tunnels are not panes.
      if(Math.abs(normal.y)>.1||y<296||d.distanceTo(a)<.45||(y<304&&a.distanceTo(b)>15))continue;
      const ca=new T.Vector3().fromBufferAttribute(c,i),cd=new T.Vector3().fromBufferAttribute(c,i+5);
      const spots:[T.Vector3,T.Vector3|null,number,number][]=[];
      for(const u of [.02,.25,.5,.75,.98])for(const v of [.03,.5,.97]){
        const q=a.clone().lerp(b,u).lerp(d.clone().add(b).sub(a).lerp(d,1-u),v);
        ray.set(q.clone().addScaledVector(normal,.01),normal.clone().negate());
        const hit=ray.intersectObject(shell)[0];
        if(!hit){spots.push([q,null,u,v]);continue;}
        const f=hit.face!,at=['a','b','c'].map(k=>new T.Vector3().fromBufferAttribute(shell.geometry.attributes.position,f[k as 'a']));
        const w=T.Triangle.getBarycoord(hit.point,at[0],at[1],at[2],new T.Vector3())!;
        const colour=new T.Vector3();
        [f.a,f.b,f.c].forEach((k,j)=>colour.addScaledVector(new T.Vector3().fromBufferAttribute(body.color,k),w.getComponent(j)));
        expect(f.normal.dot(normal),q.toArray().join()).toBeGreaterThan(.9998); // Garage slits sit 0.8 degrees off their deck band.
        spots.push([q,colour,u,v]);
      }
      const misses=spots.filter(s=>!s[1]).length;
      expect(misses===0||misses===spots.length,'pane half off its wall '+a.toArray()).toBe(true);
      const height=d.distanceTo(a);
      // Only the 0.18 m ends of the marker lamps over the mouths may stand off their wall.
      if(misses){expect(a.distanceTo(b),'pane off its wall '+a.toArray()).toBeLessThan(.2);lampEnds++;continue;}
      // The tall panes over the court entrance, on the atrium glass.
      if(Math.abs(y-307.05)<.01&&Math.abs(height-3.7)<.01)court++;
      for(const [q,colour,,v] of spots)
        expect(ca.clone().lerp(cd,v).distanceTo(colour!),y+' '+q.toArray().join()).toBeLessThan(2e-4);
      checked++;
      if(y>311&&d.distanceTo(a)>1)offices.push([a.distanceTo(b)+.28,d.distanceTo(a)]);
    }
  }
  expect(checked).toBeGreaterThan(60);
  expect(court,'court panes compared with their wall').toBe(6);
  expect(lampEnds).toBe(8);
  // Every office pane is one glazing row high on a 3.7 m floor, and nearly all are wider than tall.
  for(const [w,h] of offices){
    expect(h).toBeLessThan(ROW_H);
    expect(ROW_H).toBe(FLOOR_H/2);
    expect(w/PANE_W-Math.round(w/PANE_W)).toBeCloseTo(0,2);
    expect(Math.round(w/PANE_W)).toBeLessThanOrEqual(4);
  }
  const wide=offices.map(o=>Math.round(o[0]/PANE_W));
  console.log(tier,'panes',offices.length,'widths',[1,2,3,4].map(k=>wide.filter(w=>w===k).length),'height',offices[0][1]);
  expect(wide.filter(w=>w>1).length/wide.length).toBeGreaterThan(.7);
},60_000);

// The atrium glass has no floor of its own, so its three outer walls must stand on the tower base.
it('stands the AFC atrium glass on the tower base down to the drawn ground',()=>{
  const {shell,building}=financialCenter(new T.Scene(),'low','batch'),ray=new T.Raycaster();
  building.updateMatrixWorld(true);
  (shell.material as T.Material).side=T.DoubleSide;
  const {city,grid}=adapt(fixture.patches.afc),studies=(['low','high'] as const).map(t=>buildRoadStudy(city,grid,t));
  const [w,e,hw,he]=[...atrium.low,...atrium.high].map(p=>new T.Vector2(...p));
  const middle=w.clone().add(e).add(hw).add(he).multiplyScalar(.25);
  for(const study of studies)study.surface.carve(baseGround(afc.towers.map(t=>t.ring)));
  for(const [name,a,b] of [['front',w,e],['west',w,hw],['east',e,he]] as const){
    const d=b.clone().sub(a).normalize(),inward=new T.Vector2(d.y,-d.x);
    if(inward.dot(middle.clone().sub(a))<0)inward.negate();
    for(let t=.03;t<1;t+=.047)for(const study of studies){
      const p=a.clone().lerp(b,t).addScaledVector(inward,-1.2),ground=study.surface.sampleScene(p.x,p.y)!;
      // From just over the ground up to the glass, something solid stands in or before this plane.
      for(let y=ground+.05;y<afc.floor-323.8+.5;y+=.25){
        ray.set(new T.Vector3(p.x,y,p.y),new T.Vector3(inward.x,0,inward.y));ray.far=1.3;
        expect(ray.intersectObject(shell).length,name+' '+t.toFixed(2)+' '+(y+323.8).toFixed(1)).toBeGreaterThan(0);
      }
    }
  }
  for(const study of studies)study.dispose();
},60_000);

for(const tier of ['high','low'] as const)it('joins the City landmark batch without another draw '+tier,()=>{
  const draws=(finish:'grid'|'batch'|null,night:number)=>{
    const container=new T.Group(),lab=new T.Scene();
    const sites=[-20,20].map(dx=>{
      const group=new T.Group(),body=new T.Mesh(new T.BoxGeometry(10,20,10).toNonIndexed(),new StaticLandmarkMaterial());
      const lamp=new T.Mesh(new T.BoxGeometry(1,1,1).toNonIndexed(),new StaticLandmarkMaterial());
      for(const m of [body,lamp]){
        m.geometry.deleteAttribute('uv');
        m.geometry.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(m.geometry.attributes.position.count*3).fill(.5),3));
        m.castShadow=m.receiveShadow=true;
      }
      lamp.material.emissive.set(0xf2d5a5);
      lamp.material.emissiveIntensity=0;
      group.position.set(2275+dx,0,-10300);
      group.add(body,lamp);
      container.add(group);
      return {group,setNight(n:number){lamp.material.emissiveIntensity=n;}};
    });
    if(finish){
      const {building,setNight}=financialCenter(lab,tier,finish);
      container.add(building);
      sites.push({group:building,setNight});
    }
    const batch=batchLandmarks(sites,container);
    container.add(batch.group);
    for(const s of sites)s.setNight(night);
    batch.sync();
    let count=0;
    container.traverseVisible(o=>{if(o instanceof T.Mesh)count++;});
    return count;
  };
  for(const night of [0,.3,1]){
    expect(draws('batch',night)).toBe(draws(null,night));
    // The shader grid keeps its own draw, and a second one for its lit panes after dark.
    expect(draws('grid',night)).toBe(draws(null,night)+(night?2:1));
  }
},60_000);

type Wall={ribbon:string|null;side:number;pts:[number,number][]};
for(const tier of ['low','high'] as const)it('guards both separated sides of the south median '+tier,()=>{
  const {city,grid}=adapt(fixture.patches.edge);
  const log=globalThis as {__wallRuns?:Wall[]};
  log.__wallRuns=[];
  const study=buildRoadStudy(city,grid,tier);
  try{
    // The inside walls run in opposite directions. Only the shared shoulder
    // between the two contact points should interrupt either carriageway.
    for(const [id,west,east] of [[38982156,2038,2117],[369529892,2044,2122]]){
      const spans=log.__wallRuns.filter(w=>w.ribbon===id+'/0'&&w.side===0)
        .map(w=>[w.pts[0][0],w.pts.at(-1)![0]].sort((a,b)=>a-b))
        .sort((a,b)=>a[0]-b[0]);
      expect(spans,String(id)).toHaveLength(2);
      expect(spans[0][0]).toBeLessThan(1900);
      expect(Math.abs(spans[0][1]-west)).toBeLessThan(1);
      expect(Math.abs(spans[1][0]-east)).toBeLessThan(1);
      expect(spans[1][1]).toBeGreaterThan(2300);
    }
  }finally{study.dispose();}
},60_000);

for(const tier of ['low','high'] as const)it('checks I-85 shoulders, flyover foot and stacked ramp '+tier,async()=>{
  const patch=fixture.patches.stack;
  const {city,grid}=adapt(patch);
  const log=globalThis as {__wallRuns?:Wall[]};
  log.__wallRuns=[];
  const study=buildRoadStudy(city,grid,tier);
  try{
    const run=(id:number)=>city.terrainTransport!.roads[patch.roads.findIndex(r=>r.way===id)];
    const y=(id:number,x:number,z:number)=>study.transport.deckAt(x,z,run(id));
    const walls=(id:number,side:number)=>log.__wallRuns!.filter(w=>w.ribbon===id+'/0'&&w.side===side);
    const reach=(w:Wall)=>w.pts.map(p=>p[0]);
    const far=walls(484018488,1);
    expect(far).toHaveLength(1);
    expect(Math.max(...reach(far[0]))-Math.min(...reach(far[0]))).toBeGreaterThan(90);
    expect(far[0].pts[0]).toEqual(walls(38985096,1)[0].pts.at(-1));
    // Continue the same parapet across the joint and down onto the fill.
    const fill=walls(369529909,1);
    expect(fill).toHaveLength(1);
    expect(fill[0].pts[0]).toEqual(far[0].pts.at(-1));
    expect(fill[0].pts.at(-1)![0]).toBeLessThan(2943);
    // The fork-facing walls must start after the physical shoulder split.
    for(const [main,link,nose] of [[38985086,38985087,3158],[484018488,637254521,3139]]){
      const ramp=walls(link,1),through=walls(main,0);
      expect(ramp).toHaveLength(1);
      expect(through).toHaveLength(1);
      for(const wall of [ramp[0],through[0]]){
        const x=Math.max(...reach(wall));
        expect(x).toBeGreaterThan(nose-2);
        expect(x).toBeLessThan(nose+1);
      }
      expect(ribbons.find(r=>r.id===(main===38985086?38985084:38985096))!.rows.filter(r=>r.added).length).toBeGreaterThan(8);
    }
    const x=3093,z=-7666;
    const box={minX:x-15,maxX:x+15,minZ:z-15,maxZ:z+15};
    const levelAt=(u:number,v:number)=>y(274792332,u,v);
    const {bridges}=roadLint(study.transport.group,[{id:'stack',bounds:box,terrain:[],terrainAt:study.surface.sampleScene.bind(study.surface)}],
      {bridges:[{id:'flyover',board:'stack',box,levelAt,depthM:.95,crossings:[{x,z,spanM:14,deck:true}]}]});
    const c=bridges![0];
    expect(c.clearanceAt?.[4]).toBe('tread');
    expect(c.clearanceM!).toBeGreaterThanOrEqual(4.9);
    const [cx,cz]=c.clearanceAt!;
    expect(y(38985094,cx,cz)).not.toBeNull();
    await expect.poll(()=>study.piers.mesh.count).toBeGreaterThan(0);
    const mesh=study.piers.mesh;
    for(const [px,pz,id] of [[3164,-7638,38985086],[3080,-7672,38985094]]){
      const matrices=Array.from({length:mesh.count},(_,i)=>{
        const m=new T.Matrix4();mesh.getMatrixAt(i,m);return m;
      });
      const pier=matrices.find(m=>Math.hypot(m.elements[12]-px,m.elements[14]-pz)<1&&m.elements[5]>15);
      expect(pier).toBeDefined();
      // Sample concentric shells around the full oriented foot against the
      // actual lower deck. The first hit bounds the drawn margin to 10 cm.
      let distance=Infinity;
      for(const u of [-.5,.5])for(const v of [-.5,.5]){
        const p=new T.Vector3(u,0,v).applyMatrix4(pier!);
        for(let a=0;a<Math.PI*2;a+=.04)for(let k=0;k<Math.min(14,distance);k+=.1){
          if(y(id,p.x+k*Math.cos(a),p.z+k*Math.sin(a))!==null){distance=k;break;}
        }
      }
      console.log(tier,id,'foot to slab',distance,'stack clearance',c.clearanceM,c.clearanceAt);
      expect(distance).toBeGreaterThan(3);
      expect(distance).toBeLessThan(14);
    }
  }finally{study.dispose();}
},60_000);


for(const tier of ['low','high'] as const)for(const site of ['stack','afc'] as const)
it('keeps packed '+site+' connected and clear '+tier,async()=>{
  const patch=firstPlacement(site);
  const {city,grid}=adapt(patch);
  const log=globalThis as {__wallRuns?:Wall[]};
  log.__wallRuns=[];
  const study=buildRoadStudy(city,grid,tier,site==='afc'?approachCuts(patch):[]);
  const {transport,surface}=study;
  try{
    if(site==='afc')surface.carve(baseGround(afc.towers.map(t=>t.ring)));
    const packed=new T.Group();
    let bytes=0,triangles=0;
    for(const mesh of transport.group.children as T.Mesh[]){
      const g=packRoad(mesh.geometry);
      const decoded=g.toNonIndexed();
      triangles+=g.index!.count/3;
      bytes+=g.index!.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0);
      for(const [key,attr] of Object.entries(mesh.geometry.attributes)){
        expect(decoded.attributes[key].normalized).toBe(attr.normalized);
        expect(Buffer.from(decoded.attributes[key].array.buffer).equals(Buffer.from(attr.array.buffer))).toBe(true);
      }
      const copy=mesh.clone();
      copy.userData=mesh.userData;
      copy.geometry=g;
      packed.add(copy);
    }
    // Price the entire halo even if only part of the batch is in view.
    expect(packed.children).toHaveLength(1);
    expect(bytes).toBeLessThanOrEqual(site==='stack'?550000:171000);
    expect(triangles).toBeLessThanOrEqual(site==='stack'?19320:6174);
    await expect.poll(()=>study.piers.mesh.count).toBe(site==='stack'?78:14);
    const run=(id:number)=>{
      const i=patch.roads.findIndex(r=>r.way===id);
      if(i<0)throw Error('Missing inventory '+id);
      return city.terrainTransport!.roads[i];
    };
    const probes=site==='stack'?[[274792332,3144,-7644,38985086],[274792332,3093,-7666,38985094]]:
      [[96433091,2216,-10386,38987117]];
    for(const [id,x,z,lower] of probes){
      const box={minX:x-15,maxX:x+15,minZ:z-15,maxZ:z+15};
      const levelAt=(u:number,v:number)=>transport.deckAt(u,v,run(id));
      const deck=run(lower).kind==='bridge';
      const result=roadLint(packed,[{id:site,bounds:box,terrain:[],terrainAt:surface.sampleScene.bind(surface)}],
        {bridges:[{id:String(id),board:site,box,levelAt,depthM:.95,crossings:[{x,z,spanM:14,deck}]}]});
      const br=result.bridges![0];
      console.log('packed',site,tier,x,br.treadM2,br.clearanceM,br.clearanceAt);
      expect(br.treadM2).toBeGreaterThan(0);
      expect(br.clearanceM).toBeGreaterThanOrEqual(4.9);
      if(deck){
        const [u,v]=br.clearanceAt!;
        expect(transport.deckAt(u,v,run(lower))).not.toBeNull();
      }
    }
    if(site==='afc'){
      const chains=[[678209707,1030568104,38987117,1030568105,197122533,197122543],
        [40010290,38987108,197122537,1030568106,90113474]];
      for(const chain of chains)for(const [i,id] of chain.entries()){
        const road=run(id);
        if(i){
          const prior=run(chain[i-1]);
          expect(prior.pts.at(-1)).toEqual(road.pts[0]);
          const joint=road.pts[0];
          // Sample 1 cm inside each Float32 edge. The double-precision OSM
          // point itself can round outside one of the two triangles.
          const inside=(r:typeof road,[x,z]:[number,number])=>{
            const [u,v]=joint,t=.01/Math.hypot(x-u,z-v);
            return transport.deckAt(u+(x-u)*t,v+(z-v)*t,r);
          };
          const a=inside(prior,prior.pts.at(-2)!),b=inside(road,road.pts[1]);
          if(a===null||b===null)throw Error('Missing joint '+id);
          expect(Math.abs(a-b)).toBeLessThan(.002);
        }
        if(!road.rampToe)expect(log.__wallRuns.some(w=>w.ribbon===id+'/0'&&w.side===1),String(id)).toBe(true);
        for(const [j,[x,z]] of road.pts.slice(1).entries()){
          const [u,v]=road.pts[j],length=Math.hypot(x-u,z-v);
          for(let s=1;s<length-1;s++)for(const w of [-7,-5,0,5,7]){
            const px=u+((x-u)*s-(z-v)*w)/length,pz=v+((z-v)*s+(x-u)*w)/length;
            const y=transport.deckAt(px,pz,road),terrain=surface.sampleScene(px,pz);
            if(y===null||terrain===null||terrain-y>.03)throw Error('Tread or terrain '+[id,j,s,w,y,terrain]);
          }
        }
      }
      const {shell}=financialCenter(new T.Scene(),tier,'batch');
      const ray=new T.Raycaster(),up=new T.Vector3(0,1,0);
      for(const c of [afc.channels[0],afc.channels[3]]){
        const {offset,end}=channel(c);
        let min=Infinity,buried=-Infinity;
        for(let s=1;s<end-1;s+=1)for(const u of [-7,-5,0,5,7]){
          const p=offset(s,u);
          const y=transport.deckAt(p.x,p.y,run(Number(c.id)));
          if(y===null)throw Error('Missing tread '+[c.id,s,u]);
          buried=Math.max(buried,surface.sampleScene(p.x,p.y)!-y);
          if(s<5||s>end-5)continue;
          ray.set(new T.Vector3(p.x,y+.01,p.y),up);
          const hit=ray.intersectObject(shell,false)[0];
          if(!hit)throw Error('Missing lid '+[c.id,s,u]);
          min=Math.min(min,hit.point.y-y);
        }
        console.log('GA 400',c.id,tier,min,buried);
        expect(min).toBeGreaterThanOrEqual(4.9);
        expect(buried).toBeLessThan(.03);
      }
    }
  }finally{study.dispose();}
},60_000);
