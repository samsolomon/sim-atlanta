import { Color, Vector3, type Float16BufferAttribute } from 'three';
import { drapeTriangle, type TriangleSource } from '../../src/terrain/drape';
import { drawDeckBands } from '../../src/terrain/street-bridges';
import type { GroundYield } from '../../src/terrain/surface';
import { PAL } from '../../src/vignette/world';
import type { GroundAt } from '../../src/city/tiles/buckhead-bores';

type Plan = [number, number];
type Point = number[];
type Cover = (ring:Point[])=>void;
type Emit = (a: Point, b: Point, c: Point, paint: string) => void;

// Only the regular 5 m sharp grid of 0/41/27 and 0/42/27. RailArea checks this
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
export function drawLenoxRoads(ground:GroundAt, emit:Emit, cover?:Cover) {
  const grid=lenoxGrid(ground);
  let metres=0;
  const asphalt=PAL.asphalt, walk='#cec8bb';
  function surface(points:Point[],colour:string,height:number, kerb:boolean|'corner'|'station'=false) {
    // The station walk bridges a cut in the verge. Use the grade of
    // its road-facing edge as a floor, keeping the skirt down to ground.
    // A ground-following panel. Every point yields to the drawn grid.
    // The strip has no mutable GroundSurface or separate grading pass.
    const panel:GroundYield={ring:points.map(([x,,z])=>[x,z]),floor:(x,z)=>ground(x,z)!};
    const p=panel.ring.map(([x,z])=>[x,-500,z]);
    for (let i=1;i+1<p.length;i++) drapeTriangle(grid,p[0],p[i],p[i+1],height,(a,b,c)=>{
      // The 5 m grid misses the lamp peak beside the hood. Refine only
      // its footprint, keeping the count independent of clock and weather.
      const ring=[a,b,c];
      if (kerb==='station') for (const q of ring) {
        const t=i===1 ? q[4]+q[5] : q[4];
        const x=p[0][0]+t*(p[1][0]-p[0][0]), z=p[0][2]+t*(p[1][2]-p[0][2]);
        q[1]=Math.max(q[1],panel.floor(x,z)+height);
      }
      if (ring.some(([x,,z])=>Math.hypot(x-3101,z+10096)<9)) {
        const mid=ring.map((u,i)=>u.map((v,k)=>(v+ring[(i+1)%3][k])/2));
        for (let i=0;i<3;i++) emit(ring[i],mid[i],mid[(i+2)%3],colour);
        emit(mid[0],mid[1],mid[2],colour);
      } else emit(a,b,c,colour);
      if (!kerb) return;
      // Close longitudinal walk edges or the outer rim of a corner fan.
      const sides=[a,b,c];
      for (let j=0;j<3;j++) {
        const u=sides[j], v=sides[(j+1)%3];
        const boundary=kerb==='corner' ? 3 : i===1 ? 5 : 3;
        if (Math.abs(u[boundary])>1e-7 || Math.abs(v[boundary])>1e-7) continue;
        const foot=(q:Point)=>[q[0],panel.floor(q[0],q[2]),q[2]];
        emit(u,v,foot(v),'#958e82');
        emit(u,foot(v),foot(u),'#958e82');
      }
    });
  }
  // Share exact end planes with the junction box, including on skew arms.
  const headings=new Map<Plan, number>();
  const crossings=new Set<Plan>();
  // A service loop shares the asphalt through the dropped kerb. Open
  // the walk on the signed side of each approach segment only.
  function drive(axis:Plan[], half=2.5, lift=.03) {
    let prev:Point[]|undefined;
    axis.forEach(([x,z],i)=>{
      const a=axis[Math.max(0,i-1)], b=axis[Math.min(axis.length-1,i+1)];
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const row=[-half,half].map(w=>[x-w*Math.sin(angle),0,z+w*Math.cos(angle)]);
      if (prev) surface([prev[0],row[0],row[1],prev[1]],asphalt,lift);
      prev=row;
    });
  }
  // Cross a mapped mid-block axis perpendicular to the running traffic.
  function zebra(a:Plan,b:Plan) {
    const dx=b[0]-a[0], dz=b[1]-a[1], len=Math.hypot(dx,dz);
    const point=(s:number,t:number)=>[(a[0]+b[0])/2+(s*dx-t*dz)/len,0,(a[1]+b[1])/2+(s*dz+t*dx)/len];
    for(let i=-4;i<=4;i++)
      surface([point(i-.21,-1.2),point(i+.21,-1.2),point(i+.21,1.2),point(i-.21,1.2)],'#d7d5c9',.044);
  }
  // The baked sheet includes independently mapped paths. Erase the old
  // casing along those paths, including the bends outside the street band.
  function clearPath(axis:Plan[],radius=3) {
    if (!cover) return;
    for(let i=1;i<axis.length;i++) {
      const [x,z]=axis[i-1], [u,v]=axis[i];
      const f=radius/Math.hypot(u-x,v-z), dx=(u-x)*f, dz=(v-z)*f;
      cover([[x-dx+dz,0,z-dz-dx],[u+dx+dz,0,v+dz-dx],
        [u+dx-dz,0,v+dz+dx],[x-dx-dz,0,z-dz+dx]]);
    }
  }
  function arm(axis:Plan[], half=4.5, end=true, open:number[]=[]) {
    const start=axis[0], finish=axis.at(-1)!;
    function inset(from:Plan,to:Plan) {
      const f=4/Math.hypot(to[0]-from[0],to[1]-from[1]);
      return [from[0]+f*(to[0]-from[0]),from[1]+f*(to[1]-from[1])] as Plan;
    }
    if (crossings.has(start)) axis.splice(1,0,inset(start,axis[1]));
    if (crossings.has(finish)) axis.splice(-1,0,inset(finish,axis.at(-2)!));
    // At the pilot perimeter leave the crossing street clear up to its
    // kerb. Paint takes the side approaches without a fade on the road.
    if (end) axis.splice(-1,0,inset(finish,axis.at(-2)!));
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
      const perimeter=end && i===rows.length-1;
      const mouth=(side:number)=>open.includes(side*i);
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
        if (cover && !perimeter && !approach) {
          const fill=[edge(a,false),edge(b,false),edge(b,true),edge(a,true)];
          cover(fill);
        }
      }
      drawDeckBands({rows:[a,b]},0,(points,colour)=>{
        if (colour===asphalt) surface(points,colour,.024);
        if (!perimeter && colour===PAL.sidewalk) {
          const side=Math.hypot(points[0][0]-a[0],points[0][2]-a[1])<.01 ? -1 : 1;
          if (mouth(side)) surface(points,asphalt,.024);
          else {
            surface(points,walk,.174,start===n.east && side===1 ? 'station' : true);
            // Turn the walk out along the edge of a dropped driveway.
            // Keep the return entirely on the verge side.
            for (const j of [0,1]) {
              if (!open.includes(side*(i+2*j-1))) continue;
              const outer=side===1 ? 3-j : j;
              const p=points[outer], q=points[3-outer], r=points[outer^1];
              const dx=p[0]-q[0], dz=p[2]-q[2];
              const near=(t:number)=>[p[0]+t*dx,0,p[2]+t*dz];
              const along=(t:number)=>[r[0]+t*dx,0,r[2]+t*dz];
              const width=Math.min(.55,1.7/Math.hypot(r[0]-p[0],r[2]-p[2]));
              const inset=(t:number)=>near(t).map((v,k)=>v+width*(along(t)[k]-v));
              surface([p,near(.85),inset(.85),inset(0)],walk,.174,true);
            }
          }
        }
        // The raised walk already supplies the kerb edge.
        if (colour===PAL.lineYellow && half>4 && !perimeter && !crossing && !(mouth(1) && mouth(-1))) {
          // Leave the three mid-block zebras clear of centre paint.
          const mid=[[2947.68,-10125.54],[3177.12,-10267.02],[2761,-10023]];
          const l=Math.hypot(u-x,v-z);
          const stripe=mid.find(([cx,cz])=>Math.hypot(cx-x,cz-z)+Math.hypot(cx-u,cz-v)<l+.1);
          if (!stripe) surface(points,'#d8bd79',.044);
          else {
            const t=Math.hypot(stripe[0]-x,stripe[1]-z)/l;
            const cut=(i:number,j:number,r:number)=>points[i].map((a,k)=>a+(points[j][k]-a)*r);
            const lo=t-1.9/l, hi=t+1.9/l;
            if (lo>0) surface([points[0],cut(0,1,lo),cut(3,2,lo),points[3]],'#d8bd79',.044);
            if (hi<1) surface([cut(0,1,hi),points[1],points[2],cut(3,2,hi)],'#d8bd79',.044);
          }
        }
      });
    }
  }
  function junction(x:number,z:number,dx:number,dz:number,side:number) {
    const length=Math.hypot(dx,dz);
    const at=(s:number,t:number):Plan=>[x+(dx*s-dz*t)/length,z+(dz*s+dx*t)/length];
    const w=4.5+3.15, h=side+3.15;
    const corners=[at(-h,-w),at(-h,w),at(h,w),at(h,-w)];
    surface(corners.map(([u,v])=>[u,0,v]),asphalt,.024);
    metres+=2*h;
    const north=at(-h,0), south=at(h,0), east=at(0,-w), west=at(0,w);
    const angle=Math.atan2(dz,dx);
    headings.set(north,angle+Math.PI);
    headings.set(south,angle);
    headings.set(east,angle-Math.PI/2);
    headings.set(west,angle+Math.PI/2);
    // Bring the walk around each corner, with a two-metre chamfer.
    for (const i of [-1,1]) for (const j of [-1,1]) {
      const p=(u:number,v:number)=>{ const [x,z]=at(i*(h-u),j*(w-v)); return [x,0,z]; };
      surface([p(0,0),p(0,3.15),p(1.15,3.15),p(3.15,1.15)],walk,.174,'corner');
      surface([p(0,0),p(3.15,1.15),p(3.15,0)],walk,.174,'corner');
    }
    return {north,south,east,west};
  }
  const s=junction(3092.86,-9974.31,-.025,1,3.5);
  const n=junction(3053.01,-10193.14,.515,.857,4.5);
  // Overture labels east and south. Nearmap (23 October 2025) also
  // shows a western ladder and worn bars at the north approach.
  crossings.add(n.east).add(n.south).add(n.north).add(n.west);
  // Lenox to Wright. East Paces Ferry runs from the station access
  // in the west to Oak Valley in the east, through the driveway joins.
  arm([n.north,[3031,-10230],[3027.5,-10236.3],[3010.5,-10266],[3007,-10272.5],
    [3004,-10278],[3000.4,-10284],[2980.81,-10319.35]],4.5,true,[3,5,7]);
  arm([n.west,[3011.32,-10172.25],[2990.94,-10160.54],[2972.7,-10147.81],
    [2951.81,-10129.65],[2932.62,-10110.55],[2912.1,-10082.5],[2907.4,-10076.2],
    [2862,-10015.3],[2857.5,-10009],[2816.82,-9953.63],[2806.55,-9944.73],
    [2797.31,-9941.4],[2783.96,-9942.3],[2774.61,-9945.81],[2770.82,-9949.05],
    [2765.77,-9960.52],[2763.41,-9979.76],[2762.3,-10000.5],[2761.8,-10007.7],
    [2760.45,-10031.75]],4.5,true,[-8,10,-20]);
  // Overture eed8397d and the station end of East Paces Ferry.
  zebra([2954.33,-10119.76],[2941.9,-10130.55]);
  zebra([2753,-10023],[2769,-10022]);
  // The east crosswalk inserts a section before the two service cuts.
  arm([n.east,[3096.5,-10217.3],[3102.6,-10220.7],[3134.37,-10238.4],
    [3157,-10252.7],[3170.1,-10262],[3185.59,-10273.09]],4.5,true,[-3,6]);
  zebra([3181.07,-10260.3],[3171.57,-10276.45]);
  drive([[3033,-10235.3],[3038.08,-10238.23],[3104.61,-10273.44],
    [3116.14,-10253.99],[3088.86,-10239],[3094.6,-10228.22],[3097.4,-10223]]);
  drive([[3012.4,-10271.3],[3026.27,-10278.48],[3068.53,-10300.68]]);
  drive([[3006,-10283.2],[3069.86,-10317.86]]);
  drive([[3160.07,-10254.74],[3166,-10255],[3172.55,-10256.83],[3183.96,-10255.6],[3198,-10249.82],[3185.59,-10273.09]]);
  drive([[2913,-10076.4],[2927.45,-10061.93],[2936.63,-10056.09],
    [2949.36,-10057.03],[2956.69,-10064.27],[2961.69,-10071.47]]);
  drive([[2857.8,-10016],[2812.22,-10094.77],[2782.95,-10144.71],[2682.67,-10088.82],
    [2695.17,-10067.62],[2713.92,-10035.86],[2714.79,-10022.27],[2742.15,-10004.42],[2758,-10004.2]]);
  // Both circuits of the tower access and its driveway.
  drive([[2973.39,-10278.65],[2990.78,-10248.47],[2989.81,-10241.3],
    [3000.28,-10222.91],[3002.24,-10218.65],[3004.07,-10204.84],[3002.13,-10198.2],
    [2998.66,-10192.84],[2997.03,-10186.3],[3004.15,-10188.43],[3007.3,-10192.31],
    [3011.62,-10204.63],[3011.1,-10215.64],[3007.41,-10226.37],[2997.44,-10245.05],[2990.78,-10248.47]]);
  drive([[3007.3,-10192.31],[3016.89,-10193.63],[3019.6,-10199.17],[3020.84,-10206.42],
    [3020.02,-10212.45],[3015.77,-10214.69],[3011.1,-10215.64]]);
  drive([[2973.39,-10278.65],[2960.44,-10239.83],[2959.24,-10235.43],[2959.9,-10231.52],
    [2962.45,-10228.57],[2965.84,-10227.49],[3000.28,-10222.91]]);
  // The existing hood owns the central slab. Overlap only its buried
  // approach panels, where the ground rises through the tapered ends.
  // 08daf240 runs under Lenox. The two portal endpoints are under cover.
  arm([n.south,[3062.4,-10177.5],[3066.4,-10170.8],[3074.18,-10158.45],
    [3081.77,-10143.77],[3086,-10133.2]],4.5,false);
  drive([[2961.69,-10071.47],[2957.22,-10081.87],[2953.26,-10092.52],[2954.75,-10103.92],
    [2965.41,-10111.85],[3026.54,-10150.37]]);
  clearPath([[3026.54,-10150.37],[3085.12,-10187.26]],4.5);
  drive([[3085.12,-10187.26],[3153.37,-10230.25],
    [3163.29,-10232.73],[3171.23,-10227.78],[3179.41,-10216.14],[3184.12,-10208.45],
    [3199,-10217],[3207,-10227],[3204,-10239],[3198,-10249.82]]);
  // c0a1bee0 is the return leg of the bus circuit. The bridge
  // carries Lenox above it. Keep the approach on top at the abutment.
  drive([[3184.12,-10208.45],[2961.69,-10071.47]],2.5,.014);
  // Continue the walk cleanup across the Wright join to the edge of
  // this crop. Leave the painted side-street mouths open.
  clearPath([[2962,-10348],[2977,-10321],[2988,-10302]],10);
  clearPath([[2975,-10347],[2985.35,-10329.02],[2992.39,-10317.52]],3.2);
  // Take the two mouths across the old sheet casing, ending where
  // the garage changes level and at the first Wright access.
  drive([[2980.81,-10319.35],[2971.79,-10314.36],[2952.85,-10303.88]]);
  drive([[2980.81,-10319.35],[2988.57,-10323.75],[3031.44,-10348.16]],3.5);
  clearPath([[3034,-10193],[3036,-10197],[3007,-10250],[2977,-10306]]);
  clearPath([[3034,-10193],[3017,-10185],[3007,-10179],[2983,-10164],[2962,-10148]]);
  clearPath([[3029,-10168],[3039,-10151],[3044,-10143],[3069,-10160]]);
  clearPath([[3039,-10151],[3044,-10167],[3043,-10176]]);
  clearPath([[3047,-10178],[3070,-10142],[3084,-10105],[3085,-10079],[3082,-9982]]);
  clearPath([[3069,-10192],[3087,-10156],[3095,-10139],[3101,-10122],[3106,-10095],[3107,-10067]]);
  clearPath([[3069,-10192],[3078,-10197],[3158,-10244],[3169,-10251],[3177,-10252],[3189,-10266]]);
  clearPath([[3177,-10252],[3188,-10246],[3194,-10234],[3194,-10229],[3186,-10221],[3175,-10215]],4);
  clearPath([[3156,-10220],[3163,-10224],[3209,-10253]]);
  clearPath([[3057,-10208],[3095,-10228],[3138,-10253],[3172,-10276]]);
  clearPath([[3172,-10276],[3185,-10286]]);
  crossings.add(s.north).add(s.south).add(s.east).add(s.west);
  arm([[3090,-10122.9],[3095.08,-10101.85],[3097.3,-10083.39],[3097.85,-10067.6],
    [3097.52,-10061.4],[3095.65,-10027],[3095.25,-10019.6],s.north],4.5,false,[-4,-6]);
  drive([[3102,-10063.6],[3108.02,-10062.38],[3112.03,-10059.49],[3115.73,-10053.78],
    [3115.73,-10033.48],[3114.03,-10030.37],[3105.23,-10024.9],[3099,-10021]]);
  arm([s.south,[3092.75,-9958],[3092.75,-9930.01]]);
  arm([s.west,[3061.76,-9974],[3049,-9976],[3041.53,-9979.15]],3.5,true,[-4,4]);
  drive([[3050,-9958],[3045,-9968],[3046,-9978],[3042,-9979],[3044,-9990],
    [3043,-10017],[3050,-10024],[3062,-10024],[3067,-10015],[3065,-9996],[3062,-9990],[3044,-9990]]);
  arm([s.east,[3149,-9975.75],[3156,-9975.92],[3188.7,-9976.57]],3.5,true,[-3]);
  drive([[3152.09,-9975.82],[3155.69,-9997.74],[3156.06,-10027.83],
    [3156.43,-10081.34],[3151.1,-10093.22],[3151.1,-10119.73]]);
  return metres;
}

// Retain the original crop for the lifetime of the shared approach.
// Read only the Lenox neighbourhood of these two marked sheets.
function crop(width:number, west:boolean) {
  const n=width-1, left=west ? Math.floor(n*.58) : 0;
  // Wright reaches farther north on the east sheet. Include the outer
  // drive vertices and their second bilinear sample in the saved crop.
  const top=Math.floor(n*(west ? .19 : .17));
  return {left,top,w:west ? width-left : Math.ceil(n*.46),h:Math.ceil(n*.75)-top};
}
export function cropBytes(east:number,west:number) {
  const a=crop(east,false),b=crop(west,true);
  return 4*(a.w*a.h+b.w*b.h);
}

// Read a crop of the existing sharp sheet only while writing a new
// trial batch. The alpha stores the light field from strip_pools.py.
export function roadSheet(sheet:HTMLCanvasElement, night:number, west=false) {
  const n=sheet.width-1, {left,top,w,h}=crop(sheet.width,west);
  const ctx=sheet.getContext('2d')!, original=ctx.getImageData(left,top,w,h);
  const {data}=original;
  // The underlying paths are already painted white. Find the dominant
  // local lawn colour in the same sheet, excluding asphalt and concrete.
  const lawn=new Color(), bins=new Map<number,number>();
  let most=0;
  for (let i=0;i<data.length;i+=16) {
    const r=data[i], g=data[i+1], b=data[i+2];
    if (g<=r || g<=b || g<95) continue;
    const key=(r<<16)|(g<<8)|b, total=(bins.get(key)??0)+1;
    bins.set(key,total);
    if (total>most) { most=total; lawn.setHex(key); }
  }
  if (!most) throw Error('Lenox sheet lacks lawn samples');
  // Paint out only the duplicate walk inside the approach. The drawn
  // ground supplies the normals, winter tint, pool alpha and shadows.
  const cover:Cover=ring=>{
    ctx.save();
    ctx.beginPath();
    ctx.rect(left,top,w,h);
    ctx.clip();
    ctx.globalCompositeOperation='source-atop';
    ctx.fillStyle='#'+lawn.getHexString();
    ctx.beginPath();
    for (const [x,,z] of ring) ctx.lineTo((x-(west?2200:3000))*n/(west?800:500)+.5,(z+10500)*n/800+.5);
    ctx.fill();
    ctx.restore();
  };
  const restore=()=>{if (sheet.width && sheet.height) ctx.putImageData(original,left,top);};
  function tint(colour:Color,[x,,z]:Point) {
    const u=west ? (x-2200)*n/800-left : (x-3000)*n/500, v=(z+10500)*n/800-top;
    // At a leaf boundary read the last two samples with weight 1.
    const i=Math.min(Math.floor(u),w-2), j=Math.min(Math.floor(v),h-2), dx=u-i, dz=v-j;
    const k=4*(j*w+i)+3, l=k+w*4;
    // groundMaterial adds 2.2 times warm pool light after Lambert.
    // Here it must go into the shared vertex colour before Lambert.
    // Compensate for the midnight hemisphere (1.05 * #6f86c8 / pi).
    const alpha=((1-dz)*((1-dx)*data[k]+dx*data[k+4])+dz*((1-dx)*data[l]+dx*data[l+4]))/255;
    // Bilinear interpolation of four 255s can round just above 1.
    const glow=alpha<.49 ? 0 : night*Math.max(0,2*(1-alpha))**2.2;
    colour.r*=1+41*glow;
    colour.g*=1+15.6*glow;
    colour.b*=1+2.5*glow;
  }
  return {cover,restore,tint};
}

export function appendRoads(ground:GroundAt, positions:Float32Array, normals:Int8Array,
    colours:Float16BufferAttribute, indices:Uint16Array|Uint32Array, vertex:number, count:number, tint?:ReturnType<typeof roadSheet>['tint'], cover?:Cover) {
  const rgb=new Color(), u=new Vector3(), v=new Vector3(), origin=new Vector3();
  drawLenoxRoads(ground,(a,b,c,paint)=>{
    origin.fromArray(a);
    u.fromArray(b).sub(origin).cross(v.fromArray(c).sub(origin)).normalize();
    if (paint==='#cec8bb') u.set(0,Math.sign(u.y),0);
    else if (Math.abs(u.y)>.1) u.lerp(v.set(0,Math.sign(u.y),0),.75).normalize();
    for (const p of [a,b,c]) {
      rgb.set(paint);
      tint?.(rgb,p);
      positions.set([p[0],p[1],p[2]],3*vertex);
      colours.setXYZ(vertex,rgb.r,rgb.g,rgb.b);
      normals.set([Math.round(u.x*127),Math.round(u.y*127),Math.round(u.z*127)],3*vertex);
      indices[count++]=vertex++;
    }
  },cover);
}

// decks.py reserves PALE for the upward road treads at Lenox and
// Peachtree. Match Midtown's PAL.asphalt in the packet's linear RGB8.
export function asphaltDecks(color:Uint8Array) {
  const rgb=new Color(PAL.asphalt).toArray().map(v=>Math.round(v*255));
  for (let i=0;i<color.length;i+=3)
    if (color[i]===108 && color[i+1]===103 && color[i+2]===91)
      color.set(rgb,i);
}
