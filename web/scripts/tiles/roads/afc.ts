import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {CAR_LENGTH,CAR_GAP,cq400Consist,cq400Geometry,cq400Material} from '../../../src/vignette/cq400';
import {tunnelLevel} from '../../../src/city/ghosts';
import {blocks,bridges,bridgeRoof,bridgeUnderside,ridge,atrium} from './afc-massing';
import afc from '../../../../pipeline/prototypes/ga400/afc.json';

const zero=323.8;
const vec=(p:number[])=>new T.Vector2(...p);
const point=(p:T.Vector2,y:number)=>new T.Vector3(p.x,y-zero,p.y);
const length=(a:number[][])=>a.slice(1).reduce((s,p,i)=>s+vec(p).distanceTo(vec(a[i])),0);

export function channel(c:typeof afc.channels[number]){
  const pts=[...c.before,...c.axis,...c.after];
  const start=length([...c.before,c.axis[0]]), end=length(c.axis);
  const [north,south]=c.ends.map(e=>e.ground);
  const at=(s:number)=>{
    let d=start+s;
    for(let i=1;i<pts.length;i++){
      const a=vec(pts[i-1]),b=vec(pts[i]),l=a.distanceTo(b);
      if(d<=l||i===pts.length-1)return a.lerp(b,d/l);
      d-=l;
    }
    throw Error(c.id);
  };
  const grade=(s:number)=>T.MathUtils.lerp(north,south,T.MathUtils.clamp(s/end,0,1))
    +Math.max(0,-s)*.012-Math.max(0,s-end)*.028;
  const offset=(s:number,u:number)=>{
    const v=at(s+1).sub(at(s-1)).normalize();
    return at(s).addScaledVector(new T.Vector2(v.y,-v.x),u);
  };
  return {at,offset,grade,end};
}

// One shell owner. Each cut keeps its own skew, surveyed ground and portal plane.
// Only the exposed rail approaches need geometry. The hidden chainage is continuous.
export function financialCenter(scene:T.Scene){
  const pieces:T.BufferGeometry[]=[];
  function add(g:T.BufferGeometry,color:number){
    const geom=g.index?g.toNonIndexed():g;
    geom.deleteAttribute('uv');
    geom.computeVertexNormals();
    const col=new T.Color(color),n=geom.attributes.position.count;
    const rgb=new T.BufferAttribute(new Float32Array(n*3),3);
    for(let i=0;i<n;i++)rgb.setXYZ(i,col.r,col.g,col.b);
    pieces.push(geom.setAttribute('color',rgb));
  }
  function prism(a:T.Vector2,b:T.Vector2,w:number,bottom:number,top:number,color:number){
    const d=b.clone().sub(a);
    add(new T.BoxGeometry(w,top-bottom,d.length()).rotateY(Math.atan2(d.x,d.y))
      .translate((a.x+b.x)/2,(top+bottom)/2-zero,(a.y+b.y)/2),color);
  }
  function mass(ring:number[][],base:number,roof:number,color:number){
    const shape=new T.Shape(ring.map(([x,z])=>new T.Vector2(x,-z)));
    add(new T.ExtrudeGeometry(shape,{depth:roof-base,bevelEnabled:false})
      .rotateX(-Math.PI/2).translate(0,base-zero,0),color);
  }
  const floor=afc.floor;
  for(const [i,t] of afc.towers.entries()){
    mass(t.ring,i===0?300:284,floor,0x958f88);
  }
  const glass=[0x4a758c,0x365d74,0x42697d],coping=0x91a6af;
  function capped(ring:number[][],base:number,roof:number,color:number){
    mass(ring,base,roof,color);
    mass(ring,roof,roof+.55,coping);
  }
  // Convex solid from outward-wound faces, each fanned from its first corner.
  function solid(faces:T.Vector3[][],color:number){
    const pos=faces.flatMap(f=>f.slice(2).flatMap((p,i)=>[f[0],f[i+1],p].flatMap(v=>v.toArray())));
    add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)),color);
  }
  for(const b of blocks)capped(b.ring.length?b.ring:afc.towers[b.tower].ring,b.base,b.roof,glass[b.tower]);
  for(const b of bridges)capped(b.ring,bridgeUnderside,bridgeRoof,glass[0]);
  {
    const front=vec(ridge.front),back=vec(ridge.back),v=back.clone().sub(front).normalize();
    const side=new T.Vector2(-v.y,v.x).multiplyScalar(ridge.width/2),low=376.8;
    const [fr,fl,br,bl]=[[front,1],[front,-1],[back,1],[back,-1]].map(([p,k])=>(p as T.Vector2).clone().addScaledVector(side,k as number));
    const [f,b]=[front,back].map(p=>point(p,ridge.tip));
    const [FR,FL,BR,BL]=[fr,fl,br,bl].map(p=>point(p,low));
    const [er,el,gr,gl]=[fr,fl,br,bl].map(p=>point(p,ridge.eave));
    solid([[FL,FR,er,f,el],[BR,BL,gl,b,gr],[FR,BR,gr,er],[BL,FL,el,gl],[er,gr,b,f],[gl,el,f,b]],0x5f8a9e);
  }
  {
    const [w,e]=atrium.low.map(vec),[hw,he]=atrium.high.map(vec);
    const [W,E]=[w,e].map(p=>point(p,floor)),[we,ee]=[w,e].map(p=>point(p,atrium.eave));
    const [HW,HE]=[hw,he].map(p=>point(p,atrium.head)),[BW,BE]=[hw,he].map(p=>point(p,floor));
    solid([[E,W,we,ee],[ee,we,HW,HE],[W,BW,HW,we],[BE,E,ee,HE]],0x4f7488);
  }
  // Sweep one continuous podium over the four staggered channels. The raised
  // south half follows the class 6 garage roof. No gap above a divider.
  const outer=(fraction:number)=>{
    const left=channel(afc.channels[0]),right=channel(afc.channels[3]);
    return [left.offset(fraction*left.end,-9),right.offset(fraction*right.end,9)];
  };
  function lid(from:number,base:number,top:number){
    const edge=[0,1,2,3,4,5,6,7,8].filter(j=>j>=from).map(j=>outer(j/8));
    const ends=(j:number)=>afc.channels.flatMap(c=>{
      const ch=channel(c),s=ch.end*j/8;
      return [-1,1].map(sign=>ch.offset(s,sign*c.width/2));
    });
    mass([...edge.map(v=>v[0]),...ends(8),...edge.map(v=>v[1]).reverse(),
        ...ends(from).reverse()].map(v=>v.toArray()),base,top,0xaea99e);
  }
  lid(0,299,floor);
  lid(4,floor,315.2);
  for(const c of afc.channels){
    const {offset,grade,end}=channel(c), w=c.width/2;
    for(let j=0;j<8;j++){
      const s=end*j/8,t=end*(j+1)/8;
      const soffit=grade(s)+afc.headroom;
      const ring=[offset(s,-w-.4),offset(s,w+.4),offset(t,w+.4),offset(t,-w-.4)];
      mass(ring.map(v=>v.toArray()),soffit,299,0xaaa398);
      for(const sign of [-1,1]){
        prism(offset(s,sign*(w+c.wall/2)),offset(t,sign*(w+c.wall/2)),c.wall,282,soffit,0x383d46);
      }
    }
    for(const sign of [1,-1]){
      const s=sign===1?0:end,h=grade(s),y=h+afc.headroom;
      // A dark termination set back from the concrete return.
      prism(offset(s+sign*4,-w),offset(s+sign*4,w),.2,h-1,y+.25,0x070a11);
      for(const side of [-1,1]){
        const u=side*(w+c.jamb/2);
        prism(offset(s,u),offset(s+sign*1.2,u),c.jamb,h-2,y+.8,0xdacbb9);
      }
      prism(offset(s,-w-.7),offset(s,w+.7),.75,y,y+.82,0xe6ddce);
      if(sign===-1)for(let k=1;k<=6;k++){
        const level=y+k*3;
        if(level+1.2<315.2)prism(offset(s,-w+.25),offset(s,w-.25),.2,level,level+1.2,0x303e4a);
      }
    }
  }
  // A single warm marker above each entrance for orientation in the night study.
  const lights:T.BufferGeometry[]=[];
  const lamp=new T.MeshBasicMaterial({color:0xffc878});
  for(const c of afc.channels){
    const {at,grade,end}=channel(c);
    for(const s of [0,end]){
      const marker=new T.Mesh(new T.BoxGeometry(c.width*.48,.18,.84),lamp);
      marker.position.copy(point(at(s),grade(s)+afc.headroom+.22));
      marker.lookAt(point(at(s+1),grade(s)+afc.headroom+.22));
      marker.updateMatrix();
      lights.push(marker.geometry.applyMatrix4(marker.matrix));
    }
  }
  const markers=new T.Mesh(mergeGeometries(lights),lamp);
  scene.add(markers);
  const shellTriangles=lights.length*12+pieces.reduce((s,g)=>s+g.attributes.position.count/3,0);
  for(const c of afc.channels.slice(1,3)){
    const {offset,grade,end}=channel(c);
    for(const [lo,hi] of [[-145,4],[end-4,end+120]]){
      for(let s=lo;s<hi;s+=5){
        const t=Math.min(s+5,hi);
        for(const [u,w,y,h,color] of [[0,3.9,.25,.38,0x676b71],[-.72,.15,.5,.16,0xcbd2d3],[.72,.15,.5,.16,0xcbd2d3]]){
          // Share each end section with the next. Only the two flanks
          // and top are exposed. No buried bottoms or internal end caps.
          const section=(d:number)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([side,up])=>
            point(offset(d,u+side*w/2),grade(d)+y+up*h/2));
          const a=section(s),b=section(t),pos:number[]=[];
          for(let k=0;k<3;k++)for(const p of [a[k],b[k],a[k+1],a[k+1],b[k],b[k+1]])pos.push(...p.toArray());
          add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)),color);
        }
      }
    }
  }
  const shell=new T.Mesh(mergeGeometries(pieces),new T.MeshLambertMaterial({vertexColors:true}));
  const approachTriangles=shell.geometry.attributes.position.count/3+lights.length*12-shellTriangles;
  shell.castShadow=shell.receiveShadow=true;
  scene.add(shell);

  const {at,grade,end}=channel(afc.channels[1]);
  function plane(s:number,sign:number){
    const p=point(at(s),0);
    return new T.Plane().setFromNormalAndCoplanarPoint(point(at(s+sign),0).sub(p).normalize(),p);
  }
  const planes=[plane(4,1),plane(end-4,-1)];
  const night={value:0};
  const cars=cq400Consist(1).map(({spec,flip},i)=>{
    const mouth=planes[0].clone().negate();
    const body=new T.Mesh(cq400Geometry(spec,'#3289df'),cq400Material('#3289df',{value:i===0?1:i===3?-1:0},night,[mouth]));
    const outline=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(3.1,3.65,CAR_LENGTH).translate(0,2.05,0)),
      new T.LineBasicMaterial({color:0x67caff,transparent:true,depthTest:false,depthWrite:false,clippingPlanes:planes}));
    outline.renderOrder=100;
    scene.add(body,outline);
    return (front:number)=>{
      const s=front-CAR_LENGTH/2-i*(CAR_LENGTH+CAR_GAP);
      // Fit both CQ400 pivots so a short tangent at a corner cannot
      // swing the nose into a jamb. The rear pair is reversed.
      const back=flip?7:7.75,ahead=flip?7.75:7;
      const tread=(d:number)=>point(at(d),grade(d)+.58);
      const q=tread(s+ahead),p=tread(s-back).lerp(q,back/(back+ahead));
      body.position.copy(p);
      body.lookAt(q);
      if(flip)body.rotateY(Math.PI);
      mouth.copy(planes[s<end/2?0:1]).negate();
      body.visible=s<5+CAR_LENGTH/2||s>end-5-CAR_LENGTH/2;
      outline.position.copy(p);
      outline.quaternion.copy(body.quaternion);
      const code=tunnelLevel(grade(s)-floor);
      outline.material.opacity=1-(code-8)*.045;
      return code;
    };
  });
  return (front:number,dark:boolean)=>{
    night.value=Number(dark);
    markers.visible=dark;
    return {front,shellTriangles,approachTriangles,codes:cars.map(move=>move(front))};
  };
}
