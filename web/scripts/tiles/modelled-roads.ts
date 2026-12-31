import { Color, SRGBColorSpace, Vector3, type Float16BufferAttribute } from 'three';
import { drapeTriangle, type TriangleSource } from '../../src/terrain/drape';
import { drawDeckBands } from '../../src/terrain/street-bridges';
import type { GroundYield } from '../../src/terrain/surface';
import { dormantColour } from '../../src/landscape/dormancy';
import { PAL } from '../../src/vignette/world';
import type { GroundAt } from '../../src/city/tiles/buckhead-bores';

type Plan = [number, number];
type Point = number[];
type Emit = (a: Point, b: Point, c: Point, paint: string, blend?: (p:Point)=>number) => void;

// Only the regular 5 m sharp grid of 0/42/27. RailArea checks this
// diagonal at publication. Never extrapolate across a missing leaf.
export function lenoxGrid(ground: GroundAt): TriangleSource {
  const nodes = new Map<number,number>();
  function at(x:number,z:number) {
    const key = x*20000+z;
    let y = nodes.get(key);
    if (y === undefined) {
      const h = ground(x,z);
      if (h === null) throw Error('Missing Lenox grid');
      nodes.set(key,y=h);
    }
    return y;
  }
  return {trianglesIn(left,right,top,bottom,visit) {
    for (let x=5*Math.floor(left/5); x<right; x+=5)
      for (let z=5*Math.floor(top/5); z<bottom; z+=5) {
        const a=at(x,z), b=at(x+5,z), c=at(x,z+5), d=at(x+5,z+5);
        visit(x,a,z,x,c,z+5,x+5,d,z+5);
        visit(x,a,z,x+5,d,z+5,x+5,b,z);
      }
  }};
}

// Overture November 2026 axes in City metres, clipped to two intersections.
// Widths follow tile_paving. Kerbs, lane edges and the returns are inferred.
export function drawLenoxRoads(ground:GroundAt, emit:Emit) {
  const grid=lenoxGrid(ground);
  let metres=0;
  let blend: ((p:Point)=>number) | undefined;
  const asphalt=PAL.asphalt, walk='#cec8bb';
  function surface(points:Point[],colour:string,height:number, kerb=false) {
    // A ground-following panel. Every point yields to the drawn grid.
    // The strip has no mutable GroundSurface or separate grading pass.
    const panel:GroundYield={ring:points.map(([x,,z])=>[x,z]),floor:(x,z)=>ground(x,z)!};
    const p=panel.ring.map(([x,z])=>[x,-500,z]);
    for (let i=1;i+1<p.length;i++) drapeTriangle(grid,p[0],p[i],p[i+1],height,(a,b,c)=>{
      // A wide triangle ending on one sample either side of a stripe
      // interpolates a smear. Sample its last edge at sub-metre intervals.
      if (blend && [a,b,c].some(q=>blend!(q)>.995)) {
        const ring=[a,b,c];
        const k=ring.findIndex((p,j)=>blend!(p)>.995 && blend!(ring[(j+1)%3])>.995);
        if (k>=0) {
          const u=ring[k], v=ring[(k+1)%3], origin=ring[(k+2)%3];
          const pieces=Math.ceil(Math.hypot(v[0]-u[0],v[2]-u[2])/.6);
          let prev=u;
          for (let j=1;j<=pieces;j++) {
            const next=u.map((r,d)=>r+(v[d]-r)*j/pieces) as typeof u;
            emit(origin,prev,next,colour,blend);
            prev=next;
          }
        } else emit(a,b,c,colour,blend);
      } else emit(a,b,c,colour,blend);
      if (!kerb) return;
      // Close only the two longitudinal boundaries of the clipped walk.
      const sides=[a,b,c];
      for (let j=0;j<3;j++) {
        const u=sides[j], v=sides[(j+1)%3];
        if (Math.abs(u[i===1 ? 5 : 3])>1e-7 || Math.abs(v[i===1 ? 5 : 3])>1e-7) continue;
        const foot=(q:Point)=>[q[0],panel.floor(q[0],q[2]),q[2]];
        emit(u,v,foot(v),'#958e82',blend);
        emit(u,foot(v),foot(u),'#958e82',blend);
      }
    });
  }
  // Share exact end planes with the junction box, including on skew arms.
  const headings=new Map<Plan, number>();
  const crossings=new Set<Plan>();
  function arm(axis:Plan[], half=4.5, end=true, open:number[]=[]) {
    const start=axis[0], finish=axis.at(-1)!;
    function inset(from:Plan,to:Plan) {
      const f=4/Math.hypot(to[0]-from[0],to[1]-from[1]);
      return [from[0]+f*(to[0]-from[0]),from[1]+f*(to[1]-from[1])] as Plan;
    }
    if (crossings.has(start)) axis.splice(1,0,inset(start,axis[1]));
    if (crossings.has(finish)) axis.splice(-1,0,inset(finish,axis.at(-2)!));
    // Ease the last 18 m back to the resident paint. Measure to the
    // end plane so the two edges reach full paint at the same station.
    if (end) {
      const [x,z]=finish, [u,v]=axis.at(-2)!;
      const length=Math.hypot(x-u,z-v);
      blend=([a,,b])=>Math.max(0,Math.min(1,1-((x-a)*(x-u)+(z-b)*(z-v))/(18*length)));
    }
    const rows=axis.map(([x,z],i)=>{
      const a=axis[Math.max(0,i-1)], b=axis[Math.min(axis.length-1,i+1)];
      const bearing=headings.get(axis[i]);
      const angle=bearing===undefined ? Math.atan2(b[1]-a[1],b[0]-a[0]) : bearing+(i===0 ? 0 : Math.PI);
      const w=half+(end && i===axis.length-1 ? 2.5 : 3.15);
      const edge=(r:number)=>[x-Math.sin(angle)*r,z+Math.cos(angle)*r,0];
      return [...edge(-w),...edge(w),.5-half/(2*w),.5,.5+half/(2*w)];
    });
    for (let i=1;i<rows.length;i++) {
      const [x,z]=axis[i-1], [u,v]=axis[i];
      metres+=Math.hypot(u-x,v-z);
      const a=rows[i-1], b=rows[i];
      const stripe=(f:number,g:number,t:number,s:number,paint:string)=>{
        const at=(r:number[],k:number)=>[r[0]+k*(r[3]-r[0]),0,r[1]+k*(r[4]-r[1])];
        surface([at(a,f),at(b,t),at(b,s),at(a,g)],paint,.044);
      };
      const tail=end && i===rows.length-1;
      const mouth=open.includes(i);
      // The mapped crossing sets the approach. Stripe spacing is illustrative.
      const crossing=crossings.has(axis[i-1]) || crossings.has(axis[i]);
      if (crossing) {
        const mark=(f:number,g:number)=>{
          const at=(r:number[],k:number)=>[r[0]+k*(r[3]-r[0]),0,r[1]+k*(r[4]-r[1])];
          const row=(t:number)=>a.map((v,j)=>v+t*(b[j]-v));
          const l=row(.18), r=row(.78);
          surface([at(l,f),at(r,f),at(r,g),at(l,g)],'#d7d5c9',.044);
        };
        for (let j=-half+.5;j<half-.35;j+=1)
          mark(.5+j/(2*half+6.3),.5+(j+.42)/(2*half+6.3));
      }
      // The sheet has separate mapped footways as well as the street
      // casing. Cover the duplicate paths with planted verges. At the
      // hood, end them short of the exposed freight cutting.
      for (const side of [-1,1]) {
        const edge=(r:number[],outer:boolean)=>{
          const w=Math.hypot(r[3]-r[0],r[4]-r[1]);
          const offset=half===3.5 ? 9.2 : side===1 ? 14 : 12.8;
          const f=.5+side*(outer ? offset/w : .5);
          return [r[0]+f*(r[3]-r[0]),0,r[1]+f*(r[4]-r[1])];
        };
        const approach=!end && (Math.abs(z+10127)<12 || Math.abs(v+10127)<12);
        if (!approach) {
          const fill=[edge(a,false),edge(b,false),edge(b,true),edge(a,true)];
          surface(fill,'#b2aa8e',side===1 ? .013 : .016);
        }
      }
      drawDeckBands({rows:[a,b]},0,(points,colour)=>{
        if (colour===asphalt) surface(points,colour,.024);
        if (colour===PAL.sidewalk) {
          if (mouth && Math.hypot(points[0][0]-a[0],points[0][2]-a[1])<.01) surface(points,asphalt,.024);
          else surface(points,walk,.174,true);
        }
        if (colour===PAL.lineYellow && half>4 && !crossing) {
          surface(points,'#d8bd79',.044);
          for (const k of [6,8]) {
            const d=k===6 ? 1 : -1;
            if (mouth && k===6) continue;
            const near=(.5-a[6])/half*d, far=(.5-b[6])/half*d;
            stripe(a[k]+near*.24,a[k]+near*.39,b[k]+far*.24,b[k]+far*(tail?.25:.39),'#d7d5c9');
          }
        }
      });
    }
    blend=undefined;
  }
  function junction(x:number,z:number,dx:number,dz:number,side:number) {
    const length=Math.hypot(dx,dz);
    const at=(s:number,t:number):Plan=>[x+(dx*s-dz*t)/length,z+(dz*s+dx*t)/length];
    const w=4.5+3.15, h=side+3.15;
    const corners=[at(-h,-w),at(-h,w),at(h,w),at(h,-w)];
    surface(corners.map(([u,v])=>[u,0,v]),asphalt,.024);
    metres+=2*(w+h);
    const north=at(-h,0), south=at(h,0), east=at(0,-w), west=at(0,w);
    const angle=Math.atan2(dz,dx);
    headings.set(north,angle+Math.PI);
    headings.set(south,angle);
    headings.set(east,angle-Math.PI/2);
    headings.set(west,angle+Math.PI/2);
    // Bring the walk around each corner, with a two-metre chamfer.
    for (const i of [-1,1]) for (const j of [-1,1]) {
      const p=(u:number,v:number)=>{ const [x,z]=at(i*(h-u),j*(w-v)); return [x,0,z]; };
      surface([p(0,0),p(0,3.15),p(1.15,3.15),p(3.15,1.15)],walk,.174,true);
      surface([p(0,0),p(3.15,1.15),p(3.15,0)],walk,.174);
    }
    return {north,south,east,west};
  }
  const n=junction(3053.01,-10193.14,.515,.857,4.5);
  crossings.add(n.east).add(n.south);
  arm([n.north,[3029.29,-10233.17],[3020.19,-10248.52]]);
  arm([n.west,[3011.32,-10172.25],[3009,-10170.9]]);
  arm([n.east,[3099.51,-10219.01],[3119,-10229.85]]);
  // The existing hood owns the central slab. Overlap only its buried
  // approach panels, where the ground rises through the tapered ends.
  arm([n.south,[3074.18,-10158.45],[3081.77,-10143.77],[3086,-10133.2]],4.5,false);
  const s=junction(3092.86,-9974.31,-.025,1,3.5);
  crossings.add(s.north).add(s.south).add(s.east).add(s.west);
  arm([[3090,-10122.9],[3095.08,-10101.85],[3097.3,-10083.39],[3097.85,-10067.6],
    [3097.52,-10061.4],[3095.42,-10022],[3095.08,-10015.6],s.north],4.5,false,[4,6]);
  arm([s.south,[3092.75,-9958],[3092.75,-9938.58]]);
  arm([s.west,[3061.76,-9974],[3049.36,-9976.11],[3036.93,-9980.8],[3014.71,-9987.14]],3.5);
  arm([s.east,[3150.4,-9975.78],[3155.9,-9975.9],[3176,-9976.31]],3.5,true,[3]);
  // Northbound service entrance. Carry its mouth past the verge before
  // handing the rest of this driveway back to the paint.
  blend=([,,z])=>Math.max(0,Math.min(1,(-z-9985)/12));
  surface([[3150.25,0,-9982.4],[3153.1,0,-9997.74],[3158.2,0,-9997.74],
    [3155.76,0,-9982.5]],'#62646a',.03);
  metres+=Math.hypot(15.3,2.65);
  blend=undefined;
  // Both driveway cuts belong to one mapped loop, four metres wide.
  const drive:Plan[]=[[3105,-10064.5],[3108.02,-10062.38],[3112.03,-10059.49],
    [3115.73,-10053.78],[3115.73,-10033.48],[3114.03,-10030.37],[3105.23,-10024.9],[3102.6,-10021.6]];
  const edges=drive.map(([x,z],i)=>{
    const a=drive[Math.max(0,i-1)], b=drive[Math.min(drive.length-1,i+1)];
    const t=Math.atan2(b[1]-a[1],b[0]-a[0]);
    return [-2.55,2.55].map(w=>[x-w*Math.sin(t),0,z+w*Math.cos(t)]);
  });
  edges[0]=[[3105.4,0,-10067.45],[3105.1,0,-10061.2]];
  edges[edges.length-1]=[[3102.7,0,-10015.3],[3103.06,0,-10021.6]];
  for (let i=1;i<edges.length;i++) {
    const [a,b]=edges[i-1], [c,d]=edges[i];
    surface([a,c,d,b],'#62646a',.03);
    metres+=Math.hypot(drive[i][0]-drive[i-1][0],drive[i][1]-drive[i-1][1]);
  }
  return metres;
}

// Read a crop of the existing sharp sheet only while writing a new
// trial batch. The alpha stores the light field from strip_pools.py.
export function roadSheet(sheet:HTMLCanvasElement, night:number) {
  const n=sheet.width-1, w=Math.ceil(n*.4), top=Math.floor(n*.29), h=Math.ceil(n*.5);
  const {data}=sheet.getContext('2d')!.getImageData(0,top,w,h);
  const sample=new Color();
  return (colour:Color,[x,,z]:Point,mix:number)=>{
    const u=(x-3000)*n/500, v=(z+10500)*n/800-top;
    const i=Math.floor(u), j=Math.floor(v), dx=u-i, dz=v-j;
    const channel=(c:number)=>{
      const k=4*(j*w+i)+c, l=k+w*4;
      return ((1-dz)*((1-dx)*data[k]+dx*data[k+4])+dz*((1-dx)*data[l]+dx*data[l+4]))/255;
    };
    if (mix>0) {
      sample.setRGB(channel(0),channel(1),channel(2),SRGBColorSpace);
      colour.lerp(sample.fromArray(dormantColour(sample.toArray())),mix);
    }
    // Match the mapped pools approximately with Lambert vertex colours.
    // The trial snapshots the current night level on detail admission.
    const glow=night*Math.max(0,2*(1-channel(3)))**2.2;
    colour.r*=1+18*glow;
    colour.g*=1+8*glow;
    colour.b*=1+2*glow;
  };
}

export function appendRoads(ground:GroundAt, positions:Float32Array, normals:Int8Array,
    colours:Float16BufferAttribute, indices:Uint16Array|Uint32Array, vertex:number, count:number, tint?:ReturnType<typeof roadSheet>) {
  const rgb=new Color(), u=new Vector3(), v=new Vector3(), origin=new Vector3();
  drawLenoxRoads(ground,(a,b,c,paint,blend)=>{
    origin.fromArray(a);
    u.fromArray(b).sub(origin).cross(v.fromArray(c).sub(origin)).normalize();
    if (Math.abs(u.y)>.1) u.lerp(v.set(0,Math.sign(u.y),0),.75).normalize();
    for (const p of [a,b,c]) {
      rgb.set(paint);
      const fade=blend?.(p)??0;
      tint?.(rgb,p,fade);
      const y=fade>0 ? p[1]+(ground(p[0],p[2])!+.018-p[1])*fade : p[1];
      positions.set([p[0],y,p[2]],3*vertex);
      colours.setXYZ(vertex,rgb.r,rgb.g,rgb.b);
      normals.set([Math.round(u.x*127),Math.round(u.y*127),Math.round(u.z*127)],3*vertex);
      indices[count++]=vertex++;
    }
  });
}
