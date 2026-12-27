import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {CAR_LENGTH,CAR_GAP,cq400Consist,cq400Geometry,cq400Material} from '../../../src/vignette/cq400';
import {tunnelLevel} from '../../../src/city/ghosts';
import {blocks,bridges,bridgeRoof,bridgeUnderside,ridge,atrium} from './afc-massing';
import {applySurfaces,FLAT,surfaces,type Surface} from '../../../src/materials';
import {StaticLandmarkMaterial} from '../../../src/materials/landmark-batch';
import {ATRIUM_GLASS,GLASS,OFFICE,glazing,panels,glassTone,towerDetail,walls,type Finish,type Light,type Rail,type Sheet,type Wall} from './afc-facade';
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

// Direction out of a mouth, away from the covered length.
const at2=(c:typeof afc.channels[number],s:number,sign:number)=>{
  const {at}=channel(c);
  return at(s-sign).sub(at(s));
};

// One shell owner. Each cut keeps its own skew, surveyed ground and portal plane.
// Only the exposed rail approaches need geometry. The hidden chainage is continuous.
export function financialCenter(scene:T.Scene,tier:'high'|'low'='high',finish:Finish='grid'){
  const pieces:T.BufferGeometry[]=[];
  const building=new T.Group();
  building.name='Atlanta Financial Center';
  scene.add(building);
  let surface:Surface=FLAT;
  function paint(s:Surface,draw:()=>void){const old=surface;surface=s;draw();surface=old;}
  type Tone=(ny:number,nx:number,nz:number,height:number)=>T.Color|undefined;
  function add(g:T.BufferGeometry,color:number,tone?:Tone){
    const geom=g.index?g.toNonIndexed():g;
    geom.deleteAttribute('uv');
    geom.computeVertexNormals();
    const col=new T.Color(color),n=geom.attributes.position.count;
    const rgb=new T.BufferAttribute(new Float32Array(n*3),3);
    const kind=new T.BufferAttribute(new Float32Array(n*4),4);
    const p=geom.attributes.position,m=geom.attributes.normal;
    for(let i=0;i<n;i++){
      const c=tone?.(m.getY(i),m.getX(i),m.getZ(i),p.getY(i)+zero)??col;
      rgb.setXYZ(i,c.r,c.g,c.b);
      // Roofs and undersides stay plain; the pattern belongs to the walls.
      kind.setXYZW(i,...(tone&&Math.abs(m.getY(i))>.9?FLAT:surface).data);
    }
    pieces.push(geom.setAttribute('color',rgb).setAttribute('aSurface',kind));
  }
  function prism(a:T.Vector2,b:T.Vector2,w:number,bottom:number,top:number,color:number){
    const d=b.clone().sub(a);
    add(new T.BoxGeometry(w,top-bottom,d.length()).rotateY(Math.atan2(d.x,d.y))
      .translate((a.x+b.x)/2,(top+bottom)/2-zero,(a.y+b.y)/2),color);
  }
  // `caps` keeps the top, the bottom, both or neither: faces buried in another block are not drawn.
  function mass(ring:number[][],base:number,roof:number,color:number,tone?:Tone,caps:{top?:boolean;bottom?:boolean}={top:true,bottom:true}){
    const shape=new T.Shape(ring.map(([x,z])=>new T.Vector2(x,-z)));
    const solid=new T.ExtrudeGeometry(shape,{depth:roof-base,bevelEnabled:false})
      .rotateX(-Math.PI/2).translate(0,base-zero,0),p=solid.attributes.position,kept:number[]=[];
    for(let i=0;i<p.count;i+=3){
      const [a,b,c]=[p.getY(i),p.getY(i+1),p.getY(i+2)],flat=Math.abs(a-b)+Math.abs(b-c)<1e-4;
      if(flat&&!(a>(base+roof)/2-zero?caps.top:caps.bottom))continue;
      for(let k=i;k<i+3;k++)kept.push(p.getX(k),p.getY(k),p.getZ(k));
    }
    add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(kept,3)),color,tone);
  }
  const floor=afc.floor;
  for(const [i,t] of afc.towers.entries())paint(panels,()=>mass(t.ring,i===0?300:284,floor,0x958f88,undefined,{}));
  const glass=GLASS,gravel=new T.Color(0x9aa09d),soffit=new T.Color(0x34363a);
  const mirror=(color:number):Tone=>{
    const c=new T.Color(color);
    return (ny,nx,nz,h)=>ny<-.9?soffit:c.clone().multiplyScalar(glassTone(nx,nz,h));
  };
  // Dark edge metal with a pale roof, both from one coping prism.
  const edge:Tone=ny=>ny>.9?gravel:undefined;
  function capped(ring:number[][],base:number,roof:number,color:number,open=false){
    paint(glazing,()=>mass(ring,base,roof,color,mirror(color),{bottom:open}));
    mass(ring,roof,roof+.55,0x34434d,edge,{top:true});
  }
  // Convex solid from outward-wound faces, each fanned from its first corner.
  function solid(faces:T.Vector3[][],color:number){
    paint(glazing,()=>{
    const pos=faces.flatMap(f=>f.slice(2).flatMap((p,i)=>[f[0],f[i+1],p].flatMap(v=>v.toArray())));
    add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)),color,mirror(color));
    });
  }
  for(const b of blocks)capped(b.ring.length?b.ring:afc.towers[b.tower].ring,b.base,b.roof,glass[b.tower]);
  for(const b of bridges)capped(b.ring,bridgeUnderside,bridgeRoof,glass[0],true);
  {
    const front=vec(ridge.front),back=vec(ridge.back),v=back.clone().sub(front).normalize();
    const side=new T.Vector2(-v.y,v.x).multiplyScalar(ridge.width/2),low=376.8;
    const [fr,fl,br,bl]=[[front,1],[front,-1],[back,1],[back,-1]].map(([p,k])=>(p as T.Vector2).clone().addScaledVector(side,k as number));
    const [f,b]=[front,back].map(p=>point(p,ridge.tip));
    const [FR,FL,BR,BL]=[fr,fl,br,bl].map(p=>point(p,low));
    const [er,el,gr,gl]=[fr,fl,br,bl].map(p=>point(p,ridge.eave));
    solid([[FL,FR,er,f,el],[BR,BL,gl,b,gr],[FR,BR,gr,er],[BL,FL,el,gl],[er,gr,b,f],[gl,el,f,b]],0x7fa9bf);
  }
  {
    const [w,e]=atrium.low.map(vec),[hw,he]=atrium.high.map(vec);
    const [W,E]=[w,e].map(p=>point(p,floor)),[we,ee]=[w,e].map(p=>point(p,atrium.eave));
    const [HW,HE]=[hw,he].map(p=>point(p,atrium.head)),[BW,BE]=[hw,he].map(p=>point(p,floor));
    solid([[E,W,we,ee],[ee,we,HW,HE],[W,BW,HW,we],[BE,E,ee,HE]],ATRIUM_GLASS);
  }
  const lights:{geom:T.BufferGeometry;color:number}[]=[];
  // One quad on a wall, `proud` metres out from it. A block adds its two ends and top.
  const corner=(w:Wall,u:number,y:number,proud:number)=>point(w.a.clone().lerp(w.b,u/w.length).addScaledVector(w.out,proud),y);
  const quads=(list:T.Vector3[][])=>new T.BufferGeometry().setAttribute('position',
    new T.Float32BufferAttribute(list.flatMap(([a,b,c,d])=>[a,b,c,a,c,d].flatMap(v=>v.toArray())),3));
  const sheet=(w:Wall,u0:number,u1:number,lo:number,hi:number,d:number)=>
    [corner(w,u1,lo,d),corner(w,u0,lo,d),corner(w,u0,hi,d),corner(w,u1,hi,d)];
  // Bottom corners of every pane, for the ground contact test.
  const sills:T.Vector3[]=[];
  const face:Sheet=(w,u0,u1,lo,hi,d,color)=>{
    if(lo<floor)sills.push(corner(w,u0,lo,d+.05),corner(w,(u0+u1)/2,lo,d+.05),corner(w,u1,lo,d+.05));
    add(quads([sheet(w,u0,u1,lo,hi,d)]),color);
  };
  const block:Sheet=(w,u0,u1,lo,hi,d,color)=>{
    const [fr,fl,tl,tr]=sheet(w,u0,u1,lo,hi,d),[br,bl,cl,cr]=sheet(w,u0,u1,lo,hi,0);
    add(quads([[fr,fl,tl,tr],[fl,bl,cl,tl],[br,fr,tr,cr],[tr,tl,cl,cr]]),color);
  };
  // Foot of the free-standing wall, for the ground contact test.
  const feet:T.Vector3[]=[];
  const rail:Rail=(a,b,width,lo,topA,topB,color)=>{
    const d=b.clone().sub(a).normalize(),n=new T.Vector2(-d.y,d.x).multiplyScalar(width/2);
    const at=(p:T.Vector2,side:number,y:number)=>point(p.clone().addScaledVector(n,side),y);
    // Lower and upper corners in order round the plan.
    const lower=[at(a,1,lo),at(b,1,lo),at(b,-1,lo),at(a,-1,lo)],upper=[at(a,1,topA),at(b,1,topB),at(b,-1,topB),at(a,-1,topA)];
    for(let t=0;t<=1;t+=.05)for(const side of [1,-1])feet.push(at(a.clone().lerp(b,t),side,lo));
    add(quads([...lower.map((v,i)=>{const k=(i+1)%4;return [v,lower[k],upper[k],upper[i]];}),upper]),color);
  };
  // `day` is what the batch finish shows while the light is off: the wall behind it, exactly.
  // The grid finish hides its lamps by day.
  function glow(g:T.BufferGeometry,color:number,day:Parameters<Light>[7]){
    const geom=g.index?g.toNonIndexed():g;
    geom.deleteAttribute('uv');
    geom.computeVertexNormals();
    const p=geom.attributes.position,lit=new T.Color(color);
    const rgb=Float32Array.from({length:p.count*3},()=>0);
    for(let i=0;i<p.count;i++)
      (finish==='grid'?lit:typeof day==='number'?new T.Color(day):day(p.getY(i)+zero)).toArray(rgb,i*3);
    geom.setAttribute('color',new T.BufferAttribute(rgb,3));
    lights.push({geom,color});
  }
  const light:Light=(w,u0,u1,lo,hi,d,color,day)=>glow(quads([sheet(w,u0,u1,lo,hi,d)]),color,day);
  towerDetail({tier,finish,face,light,block,rail,paint,rings:afc.towers.map(t=>t.ring)});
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
  paint(surfaces.concrete({lift:1.5}),()=>{lid(0,299,floor);lid(4,floor,315.2);});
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
  openingDetail();
  // Everything here sits on or behind faces that already bound the opening, so the
  // approved widths, tops and swept envelopes do not move.
  function openingDetail(){
    const garage=channel(afc.channels[3]),top=garage.grade(garage.end)+afc.headroom;
    for(const c of afc.channels){
      const {offset,grade,end}=channel(c),w=c.width/2,road=c.width>10;
      for(const sign of [1,-1]){
        const s=sign===1?0:end,y=grade(s)+afc.headroom;
        const [mouth]=[walls([offset(s,-w-.7),offset(s,w+.7),offset(s+sign*2,0)].map(v=>v.toArray()))
          .reduce((a,b)=>a.out.dot(at2(c,s,sign))>b.out.dot(at2(c,s,sign))?a:b)];
        // Deep upper beam behind the pale lintel, as at the north mouth.
        if(road)face(mouth,0,mouth.length,y+.82,y+1.9,.2,0xc4bcae);
        // Hedge along the planter over the north mouths.
        if(sign===1)prism(offset(s+1.1,-w-.6),offset(s+1.1,w+.6),1.7,floor,floor+(road?1.1:.8),0x4c6138);
        if(road){
          // Amber lamp line on one wall and its spill at the back of the clipped recess.
          const wall=[offset(s+sign*.4,-w+.03),offset(s+sign*3.8,-w+.03)];
          const [p,q]=wall,lo=y-1.5,hi=y-1.2;
          const strip=[point(p,lo),point(q,lo),point(q,hi),point(p,hi)];
          glow(quads([sign===1?[...strip].reverse():strip]),0xff9a35,0x383d46);
          // Spill on the back of the recess, in two steps that fall away from the lamps.
          const back=[offset(s+sign*3.85,-w),offset(s+sign*3.85,w)];
          for(const [from,to,color] of [[.35,2,0x4a2a0e],[2,3.9,0x1e1107]]){
            const spill=[point(back[0],y-to),point(back[1],y-to),point(back[1],y-from),point(back[0],y-from)];
            glow(quads([sign===1?[...spill].reverse():spill]),color,0x070a11);
          }
        }
        // Garage decks above the south mouths, dimly lit in broken runs.
        if(sign===-1)for(let k=1;k<=6;k++){
          const level=y+k*3;
          if(level+1.2<315.2&&(k*5+Math.round(w))%3)light(mouth,1.2,mouth.length-1.2,level+.55,level+1.05,.16,OFFICE[1],0x303e4a);
        }
      }
    }
    // The dark deck openings turn both corners of the raised garage.
    for(const side of [0,1])for(let j=4;j<8;j++){
      const p=outer(j/8)[side],q=outer((j+1)/8)[side],d=q.clone().sub(p);
      const out=new T.Vector2(d.y,-d.x).normalize().multiplyScalar(side?-1:1);
      const w:Wall={length:d.length(),out,...(side?{a:q,b:p}:{a:p,b:q})};
      for(let k=1;k<=(tier==='high'?6:0);k++){
        const level=top+k*3;
        if(level+1.2<315.2&&level>304)face(w,j===4&&!side?1:0,w.length-(j===7?1:0),level,level+1.2,.05,0x303e4a);
      }
    }
  }
  // A single warm marker above each entrance for orientation in the night study.
  for(const c of afc.channels){
    const {at,grade,end}=channel(c);
    for(const s of [0,end]){
      const marker=new T.Mesh(new T.BoxGeometry(c.width*.48,.18,.84));
      marker.position.copy(point(at(s),grade(s)+afc.headroom+.22));
      marker.lookAt(point(at(s+1),grade(s)+afc.headroom+.22));
      marker.updateMatrix();
      glow(marker.geometry.applyMatrix4(marker.matrix),OFFICE[4],0xe6ddce);
    }
  }
  const glowTriangles=lights.reduce((s,g)=>s+g.geom.attributes.position.count/3,0);
  const lamps=new T.Group();
  // The grid finish keeps the night-only marker mesh. The batch finish gives each tone the
  // body's own material settings, so the City's batcher lights them inside the wall draw.
  const tones=finish==='batch'?[...new Set(lights.map(l=>l.color))]:[0xffffff];
  for(const tone of tones){
    const geometry=mergeGeometries(lights.filter(l=>finish==='grid'||l.color===tone).map(l=>l.geom));
    const mesh=new T.Mesh(geometry,finish==='grid'?new T.MeshBasicMaterial({vertexColors:true}):new StaticLandmarkMaterial());
    if(finish==='batch'){
      (mesh.material as T.MeshLambertMaterial).emissive.set(tone);
      mesh.castShadow=mesh.receiveShadow=true;
    }
    lamps.add(mesh);
  }
  function setNight(night:number){
    lamps.visible=finish==='batch'||night>0;
    if(finish==='batch')for(const o of lamps.children)((o as T.Mesh).material as T.MeshLambertMaterial).emissiveIntensity=night;
  }
  setNight(0);
  building.add(lamps);
  const shellTriangles=glowTriangles+pieces.reduce((s,g)=>s+g.attributes.position.count/3,0);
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
  const merged=mergeGeometries(pieces),kind=merged.attributes.aSurface;
  if(finish==='batch')merged.deleteAttribute('aSurface');
  else{
    // Half floats, as the City stores them. Merging would drop the half-float type, so convert after.
    const half=new T.Float16BufferAttribute(new Uint16Array(kind.count*4),4);
    for(let i=0;i<kind.count;i++)half.setXYZW(i,kind.getX(i),kind.getY(i),kind.getZ(i),kind.getW(i));
    merged.setAttribute('aSurface',half);
  }
  const shell=new T.Mesh(merged,finish==='batch'?new StaticLandmarkMaterial():applySurfaces(new StaticLandmarkMaterial(),{tier}));
  const approachTriangles=shell.geometry.attributes.position.count/3+glowTriangles-shellTriangles;
  shell.castShadow=shell.receiveShadow=true;
  building.add(shell);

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
  return Object.assign((front:number,dark:boolean)=>{
    night.value=Number(dark);
    setNight(Number(dark));
    return {front,shellTriangles,approachTriangles,codes:cars.map(move=>move(front))};
  },{sills,feet,lamps,shell,building,tones:tones.length,setNight});
}
