import {expect,it} from 'vitest';
import fixture from './fixture';
import {adapt,buildRoadStudy} from './adapter';
import {roadLint} from '../../../src/terrain/road-lint';
import {ribbons} from '../../../src/terrain/connector-corridor';
import * as T from 'three';
import {channel,financialCenter} from './afc';
import {baseGround} from './afc-facade';
import {batchLandmarks,StaticLandmarkMaterial} from '../../../src/materials/landmark-batch';
import afc from '../../../../pipeline/prototypes/ga400/afc.json';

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


for(const [detail,finish,shellTriangles] of [['high','grid',3567],['low','grid',3191],['high','batch',4337],['low','batch',3869]] as const)it('keeps both road and track envelopes clear below one continuous AFC lid '+detail+' '+finish,()=>{
  const scene=new T.Scene();
  const {city,grid}=adapt(fixture.patches.afc);
  const studies=(['low','high'] as const).map(t=>buildRoadStudy(city,grid,t));
  const frame=financialCenter(scene,detail,finish);
  // No pane may run into the drawn ground, at either terrain tier.
  for(const study of studies){
    const court=baseGround(afc.towers.map(t=>t.ring));
    study.surface.carve(court);
    // The court meets the ground around it without a step, except behind its west retaining wall.
    const [level,front,east]=court.map(y=>y.ring.map(p=>new T.Vector2(...p)));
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

for(const tier of ['high','low'] as const)it('joins the City landmark batch without another draw '+tier,()=>{
  const draws=(withAfc:boolean,night:number)=>{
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
    if(withAfc){
      const {building,setNight}=financialCenter(lab,tier,'batch');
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
  for(const night of [0,.3,1])expect(draws(true,night)).toBe(draws(false,night));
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
