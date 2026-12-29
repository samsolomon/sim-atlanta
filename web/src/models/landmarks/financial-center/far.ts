import * as T from 'three';
import {StaticLandmarkMaterial} from '../../../materials/landmark-batch';
import {channel,FINANCIAL_CENTER_ZERO} from './index';
import {blocks,bridges,bridgeRoof,bridgeUnderside,ridge} from './massing';
import {GLASS,glassTone} from './facade';
import afc from '../../../../../pipeline/prototypes/ga400/afc.json';

/** What the near form's lit panes on Low give off, spread over all of the glass. It is added to the wall's own colour:
 * on its own, City's blue night light would draw it black. */
export const FAR_GLOW=[.32,.18,.054];

/**
 * The Financial Center from beyond about 1.5 km, in 103 triangles: the three towers and their two bridges, the
 * ridge, and the lid with its raised south half and a dark opening for each road and each Red Line track. `lamps` holds the glass, which glows
 * after dark. The East Tower's shoulders are left out, so its roof is 6 m too high over them.
 */
export function createFinancialCenterFar(){
  const shell:number[]=[],shellTone:number[]=[],glass:number[]=[],glassTones:number[]=[];
  const put=(lit:boolean,points:number[][],tone:(nx:number,ny:number,nz:number,y:number)=>T.Color)=>{
    const [a,b,c]=points.map(p=>new T.Vector3(...p)),n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for(const p of [a,b,c]){
      (lit?glass:shell).push(p.x,p.y-FINANCIAL_CENTER_ZERO,p.z);
      (lit?glassTones:shellTone).push(...tone(n.x,n.y,n.z,p.y).toArray());
    }
  };
  const flat=(color:number)=>{const c=new T.Color(color);return ()=>c;};
  const mirror=(color:number)=>(nx:number,_:number,nz:number,y:number)=>new T.Color(color).multiplyScalar(glassTone(nx,nz,y));
  const roof=flat(0x9aa09d),concrete=flat(0xaea99e);
  function mass(ring:number[][],base:number,top:number,wall:Parameters<typeof put>[2],lit:boolean,cap=roof,skip:number[]=[]){
    const p=ring.map(([x,z])=>new T.Vector2(x,z)),turned=T.ShapeUtils.isClockWise(p);
    if(turned)p.reverse();
    p.forEach((a,i)=>{
      if(skip.includes(turned?(2*p.length-2-i)%p.length:i))return;
      const b=p[(i+1)%p.length];
      put(lit,[[a.x,base,a.y],[a.x,top,a.y],[b.x,top,b.y]],wall);
      put(lit,[[a.x,base,a.y],[b.x,top,b.y],[b.x,base,b.y]],wall);
    });
    for(const f of T.ShapeUtils.triangulateShape(p,[])){
      const q=f.map(i=>[p[i].x,top,p[i].y]);
      const up=(q[1][2]-q[0][2])*(q[2][0]-q[0][0])-(q[1][0]-q[0][0])*(q[2][2]-q[0][2])>0;
      put(false,up?q:[q[0],q[2],q[1]],cap);
    }
  }
  const [east,north,south]=afc.towers.map(t=>t.ring),level=(name:string)=>blocks.find(b=>b.name===name)!.roof;
  const pick=(ring:number[][],keep:number[])=>keep.map(i=>ring[i]);
  mass(pick(east,[0,2,3,5,7,9]),afc.floor,level('east core'),mirror(GLASS[0]),true);
  mass(pick(north,[0,2,3,4,5]),afc.floor,level('north roof'),mirror(GLASS[1]),true);
  mass(south,afc.floor,level('south roof'),mirror(GLASS[2]),true);
  // The end inside the East Tower is left out. The other one shows above the lower roofs.
  for(const b of bridges)mass(b.ring,bridgeUnderside,bridgeRoof,mirror(GLASS[0]),true,roof,b.name==='east to north'?[2]:[3]);
  {
    // The ridge as a tent on the roof line.
    const [f,b]=[ridge.front,ridge.back],l=Math.hypot(b[0]-f[0],b[1]-f[1]),u=[-(b[1]-f[1])/l*ridge.width/2,(b[0]-f[0])/l*ridge.width/2];
    const low=level('east core'),at=(p:number[],k:number,y:number)=>[p[0]+k*u[0],y,p[1]+k*u[1]],tone=mirror(0x7fa9bf);
    const [fr,fl,br,bl]=[at(f,1,low),at(f,-1,low),at(b,1,low),at(b,-1,low)],F=at(f,0,ridge.tip),B=at(b,0,ridge.tip);
    for(const t of [[fl,fr,F],[br,bl,B],[fr,br,B],[fr,B,F],[bl,fl,F],[bl,F,B]])put(false,t,tone);
  }
  const lanes=afc.channels.map(channel),roads=[lanes[0],lanes[3]];
  const side=(t:number)=>[roads[0].offset(t*roads[0].end,-9),roads[1].offset(t*roads[1].end,9)].map(v=>v.toArray());
  const [[nw,ne],[mw,me],[sw,se]]=[0,.5,1].map(side);
  // Walls go below the lowest road, so no ground shows under them.
  mass([nw,ne,me,se,sw,mw],284,afc.floor,concrete,false,concrete);
  mass([mw,me,se,sw],afc.floor,315.2,concrete,false,concrete);
  for(const [i,c] of afc.channels.entries())for(const sign of [1,-1]){
    // The lid's end is one straight wall here, so the opening goes where the lane meets that wall, at the lane's slant.
    const s=sign===1?0:lanes[i].end,[a,b]=sign===1?[nw,ne]:[sw,se],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const d=[(b[0]-a[0])/l,(b[1]-a[1])/l],m=lanes[i].offset(s,0),way=lanes[i].at(s+sign).sub(lanes[i].at(s)).normalize();
    const across=way.y*d[0]-way.x*d[1],off=(m.y-a[1])*d[0]-(m.x-a[0])*d[1],half=c.width/2/Math.abs(across);
    const mid=(m.x-a[0])*d[0]+(m.y-a[1])*d[1]-off*(way.x*d[0]+way.y*d[1])/across;
    const o=[d[1]*sign*.3,-d[0]*sign*.3],y=lanes[i].grade(s);
    const p=(k:number,h:number)=>[a[0]+d[0]*(mid+k*half)+o[0],h,a[1]+d[1]*(mid+k*half)+o[1]];
    const q=[p(-sign,y-1),p(-sign,y+afc.headroom),p(sign,y+afc.headroom),p(sign,y-1)];
    put(false,[q[0],q[1],q[2]],flat(0x070a11));put(false,[q[0],q[2],q[3]],flat(0x070a11));
  }
  const mesh=(points:number[],tones:number[],material:T.Material)=>{
    const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3)).setAttribute('color',new T.Float32BufferAttribute(tones,3));
    g.computeVertexNormals();
    return new T.Mesh(g,material);
  };
  const lamps=mesh(glass,glassTones,new T.MeshBasicMaterial({vertexColors:true}));
  lamps.geometry.setAttribute('glow',new T.Float32BufferAttribute(glassTones.map((tone,i)=>tone+FAR_GLOW[i%3]),3));
  return new T.Group().add(mesh(shell,shellTone,new StaticLandmarkMaterial()),lamps);
}
