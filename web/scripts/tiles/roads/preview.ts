import {financialCenter} from './afc';
import {baseGround} from '../../../src/models/landmarks/financial-center/facade';
import afcSite from '../../../../pipeline/prototypes/ga400/afc.json';
import * as THREE from 'three';
import {firstPlacement,packRoad,approachCuts} from './placement';
import fixture from './fixture';
import {adapt,buildRoadStudy} from './adapter';
import {GroundGrid} from '../../../src/terrain/grid';
import {groundMap} from '../../../src/terrain/ground-map';
import {southConnectorTransport} from '../../../src/square-board/south-connector-decks';
import {capitolTunnelGround} from '../../../src/terrain/capitol-tunnel';
import {farForms} from '../../../src/terrain/far-form';

async function control() {
  const read = (path:string)=>fetch('/data/scene/square-board/south-band/'+path);
  const manifest = await (await read('ground.json')).json();
  const bytes = await (await read('ground.i16')).arrayBuffer();
  const city = southConnectorTransport(await (await read('context.json')).json());
  const grid = new GroundGrid(manifest,capitolTunnelGround(manifest,bytes));
  return {city,grid};
}

const params=new URLSearchParams(location.search);
const tier=params.get('tier')==='low'?'low':'high';
const site=params.get('site')??'peachtree';
const mode=params.get('placement');
const before=mode==='paint';
const placed=mode==='packed'||mode==='source';
const patch=placed&&(site==='stack'||site==='afc')?firstPlacement(site):fixture.patches[site];
const {city,grid}=site==='control'?await control():adapt(patch);
const study=buildRoadStudy(city,grid,tier,placed&&site==='afc'?approachCuts(patch):[]);
if(site==='afc')study.surface.carve(baseGround(afcSite.towers.map(t=>t.ring)));
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(32,16/9,1,850);
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(1280,720);
document.body.append(renderer.domElement);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFShadowMap;
// Reconstruct a paint-only control on the same DEM, including the bridge axes.
const paintCity=before?{...city,name:'study',terrainTransport:undefined,
  roads:city.roads.map(r=>({...r,bridge:false}))}:city;
const map=groundMap(paintCity,tier,undefined,tier==='low'?2:3);
const ground=new THREE.Mesh(study.surface.geometry,new THREE.MeshLambertMaterial({map}));
ground.receiveShadow=true;
const sky=new THREE.HemisphereLight(),sun=new THREE.DirectionalLight();
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-150,right:150,top:150,bottom:-150,near:1,far:620});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias=.08;
scene.add(ground,study.transport.group,study.piers.group,sky,sun,sun.target);
const poses: Record<string,number[]> = {
  peachtree:[2216,-10386,303.15],stack:[3130,-7665,270],edge:[2065,-6500,267.5],control:[-138,1018,309],
};
const afc=site==='afc'?financialCenter(scene,tier,params.get('finish')==='batch'?'batch':'grid'):undefined;
if(afc){
  // The City's double-sided landmark material shadows its own roofs in this light without a bias.
  sun.shadow.bias=-.0012;
  renderer.localClippingEnabled=true;
  poses.afc=[2262,-10338,296];
}
if(before){
  study.transport.group.visible=study.piers.group.visible=false;
}
if(mode==='packed'){
  for(const mesh of study.transport.group.children as THREE.Mesh[]){
    const original=mesh.geometry;
    mesh.geometry=packRoad(original);
    original.dispose();
  }
}
const forms=placed?[]:farForms().filter(f=>f.mesh.parent===study.transport.group);
// Keep lane markings and the inner parapets for a near overhead handover.
// Only distant triangles in the kit’s droppable tail can leave.
// An underside view must keep the full mesh. This is a visibility experiment,
// not an allocation policy. Retain both ranges here for the paired capture.
const overhead=forms.map(({mesh,keep})=>{
  // Use the kit's normal shadow prefix. At 150 m the double-sided
  // soffit affects silhouette pixels, so preserve complete nearby spans.
  const form=forms.find(f=>f.mesh===mesh)!;
  form.shadowFar=true;
  const geometry=mesh.geometry, points=geometry.getAttribute('position');
  const [x,z]=poses[site],index:number[]=[];
  for(let i=0;i<points.count;i+=3) {
    const close=[i,i+1,i+2].some(j=>Math.hypot(points.getX(j)-x,points.getZ(j)-z)<160);
    if(i<keep || close)index.push(i,i+1,i+2);
  }
  return new THREE.BufferAttribute(new Uint32Array(index),1);
});
function render(night:boolean,held:boolean,angle=35,tilt=54,front=0,view='north') {
  const evidence=afc?.(front,night);
  const distance=afc && view==='overview'?400:afc && view==='court'?105:150;
  if(afc){
    scene.background=new THREE.Color(night?0x111a31:0xaecbdf);
    scene.fog=new THREE.Fog(scene.background,distance+65,distance+275);
    camera.fov=view==='context'?62:view==='overview'?46:32;
    camera.updateProjectionMatrix();
    poses.afc=view==='peachtree'?poses.peachtree:view==='overview'?[2250,-10396,312]:view==='north'?[2262,-10338,296]:view==='south'?[2370,-10196,293]:view==='court'?[2238,-10308,307]:[2268,-10339,333];
  }
  const [x,z,h]=poses[site],y=h-323.8;
  const t=tilt*Math.PI/180,a=angle*Math.PI/180;
  camera.position.set(x+distance*Math.sin(t)*Math.sin(a),y+distance*Math.cos(t),z+distance*Math.sin(t)*Math.cos(a));
  camera.lookAt(x,y,z);
  sky.color.set(night?0x9fbaff:0xfff6ec);
  sky.groundColor.set(night?0x495183:0xdec9b7);
  sky.intensity=night?.65:1.75;
  sun.position.set(x-130,y+190,z+105);
  sun.target.position.set(x,y,z);
  sun.color.set(night?0xb1c7ff:0xffefd8);
  sun.intensity=night?.58:2.1;
  study.transport.setNight?.(night?1:0);
  forms.forEach(({mesh},i)=>mesh.geometry.setIndex(held && tilt<=54 ? overhead[i] : null));
  renderer.render(scene,camera);
  const pin=new THREE.Vector3(2138,292.5-323.8,-10586).project(camera);
  return {station:afc?[(pin.x+1)*640,(1-pin.y)*360]:undefined,distance,evidence,site,tier,held,night,angle,tilt,piers:study.piers.mesh.count,
    triangles:renderer.info.render.triangles,range:forms.map(f=>f.keep),draws:renderer.info.render.calls,programs:renderer.info.programs?.length,textures:renderer.info.memory.textures};
}
function ledger(){
  const count=(group:THREE.Object3D)=>{
    let bytes=0,triangles=0,draws=0;
    const seen=new Set<ArrayBufferLike>();
    group.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      const g:THREE.BufferGeometry=o.geometry;
      const instances=o instanceof THREE.InstancedMesh?o.count:1;
      if(!instances)return;
      draws++;
      triangles+=(g.index?.count??g.attributes.position.count)*instances/3;
      for(const a of [...Object.values(g.attributes),g.index,...(o instanceof THREE.InstancedMesh?[o.instanceMatrix,o.instanceColor]:[])]){
        if(!a||seen.has(a.array.buffer))continue;
        seen.add(a.array.buffer);
        bytes+=a.array.buffer.byteLength;
      }
    });
    return {bytes,triangles,draws};
  };
  return {roads:count(study.transport.group),supports:count(study.piers.group),
    shell:afc&&count(afc.building),ground:count(ground)};
}
Object.assign(window,{roadRender:render,roadLedger:ledger});
render(false,false);
