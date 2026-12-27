import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {painted,pixels} from '../../../src/city/tiles/vertex';
import {geometry,place,shared} from '../../../src/city/tiles/upload';
import {verify} from '../../../src/city/tiles/packets';

const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(960,600);
document.body.append(renderer.domElement);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1.6,1,3000);
const sky=new T.HemisphereLight(),sun=new T.DirectionalLight();
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-180,right:180,top:180,bottom:-180,near:1,far:620});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias=.08;
scene.add(sky,sun,sun.target);
const proof=await (await fetch('/proof.json')).json();
const load=async hash=>(await fetch('/'+hash)).arrayBuffer();
const packet=async ref=>verify(ref,await load(ref.hash));
const index=async side=>JSON.parse(new TextDecoder().decode(await load(proof[side])));
const before=await index('before'),after=await index('after');
const masses=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
let current,key;
async function mount(side,tier,level){
  const next=new T.Group(),strip=side==='after'?after:before;
  for(const [i,id] of ['0/41/30','0/42/30'].entries()){
    const row=strip.rows.find(r=>r.key===id);
    const [x,z,end]=row.coverage,width=end-x;
    if(level==='fallback'||(level==='cover'&&side==='after')){
      let parent=geometry(row.fallback,await packet(row.fallback));
      if(level==='cover'&&row.skyline){
        // These two parents have no tall masses. Keep the step 3 skyline
        // when comparing coarse vertex sampling with the split band.
        const sky=geometry(row.skyline,await packet(row.skyline));
        const merged=mergeGeometries([parent,sky]);
        parent.dispose();
        sky.dispose();
        parent=merged;
      }
      place(next,row,parent,masses);
      continue;
    }
    const far=level==='overview'||level==='cover';
    const spec=far?row.coarse:row.terrain;
    const idx=strip.shared[(far?'far':'')+width];
    const ground=geometry(spec,await packet(spec),shared(idx,await packet(idx)));
    const size=far?192:level==='local'?512:row[tier].width;
    const png=await packet(row.paint[size]);
    if(level==='cover'||level==='vertex'){
      // Step 3 pins the coarse overview here. The 10 m grid is farther south.
      const spec=far?row.skyline:after.rows.find(r=>r.key===id)[tier].mesh;
      const detail=spec?geometry(spec,await packet(spec)):undefined;
      if(!far&&side==='before'){
        const idx=detail.index;
        detail.setIndex(new T.BufferAttribute(idx.array.slice(0,proof.control[i][tier+'End']),1));
      }
      const bitmap=await createImageBitmap(new Blob([png],{type:'image/png'}));
      place(next,row,painted(row,ground,detail,pixels(bitmap),size),masses);
      bitmap.close();
      ground.dispose();
      detail?.dispose();
      continue;
    }
    const map=new T.Texture(await createImageBitmap(new Blob([png]),{imageOrientation:'flipY'}));
    map.colorSpace=T.SRGBColorSpace;
    map.needsUpdate=true;
    map.repeat.set(65535*(size-1)/(size*width),65535*(size-1)/(size*800));
    map.offset.set(.5/size-(x+30600)*map.repeat.x/65535,1-.5/size-(32100-z)*map.repeat.y/65535);
    place(next,row,ground,new T.MeshLambertMaterial({map}),true);
    // Control holds the identical bridge, including supports, and the original ink.
    const mode=level==='local'?'low':tier;
    const mesh=far?row.skyline:after.rows.find(r=>r.key===id)[mode].mesh;
    if(mesh){
      const g=geometry(mesh,await packet(mesh));
      if(!far&&side==='before')g.setDrawRange(0,proof.control[i][mode+'End']);
      place(next,row,g,masses);
      next.children.at(-1).castShadow=true;
    }
  }
  if(current){
    current.removeFromParent();
    for(const m of current.children){
      m.geometry.dispose();
      if(m.material!==masses){m.material.map.image.close();m.material.map.dispose();m.material.dispose();}
    }
  }
  current=next;
  scene.add(current);
}
window.proof=async({tier,side,level,name,d,night})=>{
  const next=[tier,side,level].join();
  if(key!==next){await mount(side,tier,level);key=next;}
  const span=name==='span',swap=name==='swap';
  const [x,z,h]=span?[2996,-7595,262]:swap?[2999,-7650,265]:[2999.9,-7705,266.55];
  const y=h-323.8,a=(span?110:swap?25:name==='north'?24:204)*Math.PI/180;
  const t=(span?53:d>=650?32:52)*Math.PI/180;
  camera.near=d/15;
  camera.fov=d>=650?22:32;
  camera.updateProjectionMatrix();
  camera.position.set(x+d*Math.sin(t)*Math.sin(a),y+d*Math.cos(t),z+d*Math.sin(t)*Math.cos(a));
  camera.lookAt(x,y,z);
  sky.color.set(night?0x9fbaff:0xfff6ec);
  sky.groundColor.set(night?0x495183:0xdec9b7);
  sky.intensity=night?.65:1.75;
  sun.position.set(x-130,y+190,z+105);
  sun.target.position.set(x,y,z);
  sun.color.set(night?0xb1c7ff:0xffefd8);
  sun.intensity=night?.58:2.1;
  renderer.render(scene,camera);
  const {calls,triangles}=renderer.info.render;
  const bytes=current.children.reduce((n,{geometry:g})=>
    n+[g.index,...Object.values(g.attributes)].reduce((sum,a)=>sum+a.array.byteLength,0),0);
  return {calls,triangles,bytes,programs:renderer.info.programs.length,textures:renderer.info.memory.textures};
};
