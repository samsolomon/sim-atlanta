import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { BufferAttribute, BufferGeometry, Raycaster, Vector3 } from 'three';
import { seatNorthBacking } from '../east-far';
import { decodeEastFar } from '../east-far-data';
import { placeholderGroundAt } from '../placeholder';
import { railGrid } from './rail-grid.fixture';
import { RailArea } from './rail-area';
import { railCut } from './north-track';
import { expect,it } from 'vitest';
import { extensions } from '../north-profile-study';
import { bed,clipZ,cross,directedRoads,mains } from './north-track';
import { northWay } from './north-way';
import { drawLindbergh } from './lindbergh';
import { busStreetHeight } from './ground-traffic';
import { lindberghBusRoads, lindberghRoadHeight } from './lindbergh-bus-roads';

it('keeps both R16 ports and the four directed NX connections distinct from the yard',()=>{
  const roads=directedRoads();
  for (const [i,m] of mains.entries()) {
    const e=extensions[i];
    expect(m.pts[0]).toEqual(e.line.pts.at(-1));
    expect(bed(-6500,i===0)).toBeCloseTo(e.at(e.line.length),5);
    expect(m.pts.at(-1)![1]).toBe(-8040);
  }
  for (const id of ['SL','SR','NNL','NNR'] as const) {
    const leg=roads.get(id)!;
    const ends=[leg[0],leg.at(-1)!];
    for (const road of [roads.get('NX')!,roads.get(id.endsWith('L')?'NL':'NR')!])
      expect(ends.filter(p=>road.includes(p))).toHaveLength(1);
  }
});

it('changes only the submitted suffix when the R16 owner changes',()=>{
  const way=northWay(),g=way.mesh.geometry;
  const bytes=Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,g.index!.array.byteLength);
  way.setR16(false);
  const count=g.drawRange.count;
  way.setR16(true);
  expect(2*bytes).toBeLessThanOrEqual(9216*96);
  expect(count/3).toBeLessThanOrEqual(9216);
  expect(g.drawRange.count).toBeLessThan(count);
  expect(g.drawRange.count).toBeGreaterThan(0);
  way.setR16(false);
  expect(g.drawRange.count).toBe(count);
  way.dispose();
});

it('lowers the two incident leaf meshes together and shares the rail cut with the R16 rim',()=>{
  function cut(key:string) {
    const {p,index}=railGrid(800,()=>12000);
    const g=new BufferGeometry();
    g.setAttribute('position',new BufferAttribute(p,3,true));
    g.setIndex(new BufferAttribute(index,1));
    railCut(key,g);
    return (x:number,z:number)=>p[3*(161*z+x)+1];
  }
  const north=cut('0/40/30'),south=cut('0/40/31');
  expect(south(109,0)).toBeLessThan(12000);
  expect(south(105,0)).toBeLessThan(12000);
  expect(south(5,160)).toBeLessThan(12000);
  for(let i=0;i<=160;i++) {
    expect(north(i,160)).toBe(south(i,0));
    if (i<4 || i>7) expect(south(i,160)).toBe(12000);
    expect(south(0,i)).toBe(12000);
  }
});

it('carves the interior grade dip below a 50 m coarse chord south of Garson',()=>{
  const g=new BufferGeometry();
  const p=new Uint16Array([450,300,100, 450,300,150, 500,300,100].map(x=>x*40));
  g.setAttribute('position',new BufferAttribute(p,3,true));
  g.setIndex([0,1,2]);
  railCut('0/40/31',g);
  // Barycentric height at (1879,-7186), inside this face.
  const atDip=(p[1]*.14+p[4]*.28+p[7]*.58)/40-323.8;
  expect(atDip).toBeLessThan(bed(-7186));
});

const backing = new URL('../../../public/data/scene/placeholder/far/r16.bin.gz',import.meta.url);
it.skipIf(!existsSync(backing) && process.env.PIPELINE_TESTS!=='strict')('keeps the far R16 floor under both beds from the station to the rim fan',()=>{
  const data=decodeEastFar(Uint8Array.from(gunzipSync(readFileSync(backing))).buffer).area;
  const before=data.ground.slice();
  seatNorthBacking(data);
  expect(data.ground).toEqual(before);
  const joined={...data,join:new Float32Array(561)};
  seatNorthBacking(joined);
  let excess=-Infinity;
  for(const {line,at} of extensions)for(let s=1;s<line.length;s+=0.25){
    const p=line.at(s);
    if(p.z < -6458)continue;
    for(const w of [-1.6,-0.7175,0,0.7175,1.6]){
      const y=placeholderGroundAt(joined,p.x+w*p.nx,p.z+w*p.nz);
      if(y!==null)excess=Math.max(excess,y-at(s));
    }
  }
  expect(excess).toBeLessThan(0);
});

it('leaves train clearance under both road slabs and ends the visible way inside both hoods',()=>{
  const way=northWay();
  const ray=new Raycaster();
  function ceiling(x:number,z:number) {
    ray.set(new Vector3(x,bed(z)+.25,z),new Vector3(0,1,0));
    const hit=ray.intersectObject(way.mesh,false)[0];
    return hit ? hit.point.y-bed(z) : Infinity;
  }
  for(const [i,line] of mains.entries()) {
    for(const z of [-7244,-7469]) {
      // Find the road centre along each main at the oblique crossing.
      const x=z===-7244 ? 1923 : 1996, tan=Math.tan((z===-7244 ? 53 : 7)*Math.PI/180);
      let a=z-22,b=z+22;
      for(let n=0;n<16;n++) {
        const mid=(a+b)/2;
        if(mid-z<(cross(line.pts,mid)-x)*tan) a=mid;
        else b=mid;
      }
      for(const w of [-1.6,0,1.6]) {
        const h=ceiling(cross(line.pts,b)+w,b);
        expect(h).toBeGreaterThan(4.5);
        expect(h).toBeLessThan(6.5);
      }
    }
    const front=i===0?-7749:-7719;
    expect(ceiling(cross(line.pts,front+1),front+1)).toBe(Infinity);
    for(let z=front-1;z>clipZ;z--) for(const w of [-1.6,0,1.6])
      expect(ceiling(cross(line.pts,z)+w,z)).toBeCloseTo(4.7,1);
  }
  expect(way.clipZ).toBe(-7761);
  way.dispose();
});

it('returns both staggered mouths to a level street without sloping shoulders',()=>{
  const way=northWay(), ray=new Raycaster();
  function surface(x:number,z:number) {
    ray.set(new Vector3(x,bed(z)+12,z),new Vector3(0,-1,0));
    return (ray.intersectObject(way.mesh,false)[0]?.point.y??-Infinity)-bed(z);
  }
  for (const [i,front] of [-7749,-7719].entries()) {
    for (let z=front-1;z>=-7774;z--) {
      const x=cross(mains[i].pts,z);
      for (let w=0;w<=12;w++) {
        const edge = x+(i?1:-1)*w;
        expect(surface(edge,z), `street at ${edge}, ${z}, bed ${bed(z)}`).toBeCloseTo(6.4,1);
      }
    }
    const z=front+1;
    expect(surface(cross(mains[i].pts,z),z)).toBeLessThan(1);
  }
  for(let z=-7750;z>=-7774;z--)
    expect(surface((cross(mains[0].pts,z)+cross(mains[1].pts,z))/2,z)).toBeCloseTo(6.4,1);
  way.dispose();
});

it('seats the east Lindbergh bays and both Morosgo lanes on drawn paving', () => {
  const way = northWay(), ray = new Raycaster(), down = new Vector3(0, -1, 0);
  const oldGround = () => -64.2;
  expect(busStreetHeight(() => -58.59, 1993.32, -7738.75, true)).toBe(-58.59);
  expect(busStreetHeight(() => -59.49, 1989.81, -7695.41, true)).toBe(-59.49);
  const bays = [[2028.14,-7687.71],
    [2034.07,-7716.92], [2039.08,-7741.68]];
  for (const [x,z] of [...bays, [2055,-7764], [2055,-7760]]) {
    const y = busStreetHeight(oldGround, x, z, true)!;
    expect(y).toBeGreaterThan(-60);
    ray.set(new Vector3(x, y + .025, z), down);
    expect(ray.intersectObject(way.mesh,false)[0]?.point.y).toBeCloseTo(y, 3);
    expect(busStreetHeight(oldGround, x, z, false)).toBe(-64.2);
  }
  const morosgo = lindberghBusRoads[1].pts;
  // Farther east buses follow the painted terrain past the modeled cover.
  for (let i = 7; i < morosgo.length && morosgo[i][0] <= 2090; i++) {
    const [ax,az] = morosgo[i-1], [bx,bz] = morosgo[i];
    const length = Math.hypot(bx-ax,bz-az);
    for (const lane of [-1.4, 0, 1.4]) {
      let prev: number | null = null;
      for (let f=.025; f<1; f+=.05) {
        const x = ax + (bx-ax)*f - lane*(bz-az)/length;
        const z = az + (bz-az)*f + lane*(bx-ax)/length;
        const next = lindberghRoadHeight(x, z)!;
        expect(next, `Morosgo segment ${i}, lane ${lane}, fraction ${f}`).not.toBeNull();
        if (prev !== null) expect(Math.abs(next-prev), `Morosgo segment ${i}, lane ${lane}, fraction ${f}`)
          .toBeLessThan(length * .05 * .08 + .035);
        prev = next;
      }
    }
  }
  way.dispose();
});

it('keeps the three boarding lips outside gauge and returns the lamps to daylight without a new draw',()=>{
  const way=northWay(), g=way.mesh.geometry;
  const colours=g.getAttribute('color'), before=colours.array.slice();
  way.night(1);
  expect(colours.array.some((v,i)=>v!==before[i])).toBe(true);
  expect(way.mesh.children).toHaveLength(0);
  expect(g.index!.count/3-5784).toBeLessThanOrEqual(3072);
  way.night(0);
  expect(colours.array.every((v,i)=>v===before[i])).toBe(true);
  const ray=new Raycaster();
  for(const z of [-7700,-7653,-7615,-7572,-7530]) {
    for(const [i,sign] of [[0,1],[1,-1],[1,1]]) {
      function floor(w:number) {
        ray.set(new Vector3(cross(mains[i].pts,z)+sign*w/.976,bed(z)+2,z),new Vector3(0,-1,0));
        return (ray.intersectObject(way.mesh,false)[0]?.point.y??-Infinity)-bed(z);
      }
      expect(floor(1.61)).toBeLessThan(.2);
      expect(floor(1.84)).toBeCloseTo(1.21,2);
      expect(floor(2.25)).toBeCloseTo(1.19,2);
    }
  }
  way.dispose();
});

it('leaves the southern platforms open and lights each portal approach at night',()=>{
  const way=northWay(), ray=new Raycaster(), g=way.mesh.geometry;
  const colors=g.getAttribute('color');
  const z=-7555;
  for(const x of [(cross(mains[0].pts,z)+cross(mains[1].pts,z))/2,cross(mains[1].pts,z)+4]) {
    ray.set(new Vector3(x,bed(z)+2,z),new Vector3(0,1,0));
    expect(ray.intersectObject(way.mesh,false)).toHaveLength(0);
  }
  for(const [i,front] of [-7749,-7719].entries()) {
    const brightness=(z:number)=>{
      ray.set(new Vector3(cross(mains[i].pts,z),bed(z)+.4,z),new Vector3(0,-1,0));
      const vertex=ray.intersectObject(way.mesh,false)[0].face!.a;
      return colors.getX(vertex)+colors.getY(vertex)+colors.getZ(vertex);
    };
    way.night(0);
    const day=brightness(front+2), dark=brightness(front-9);
    way.night(1);
    expect(brightness(front+2)).toBeGreaterThan(day*3);
    expect(brightness(front-9)).toBe(dark);
  }
  way.dispose();
});

it('centres all six light pools on the paired lamp heads on the rotated platform grid',()=>{
  // The east running line separates the island from the side platform.
  const platform=(x:number,z:number)=>x<cross(mains[1].pts,z)?0:1;
  const strips=[0,1].map(()=>({posts:new Set<string>(),peaks:new Set<string>()}));
  drawLindbergh((a,b,c,d,colour,gain)=>{
    // The horizontal top of each five-metre mast sits above the platform.
    if(colour==='#595b60' && a[2]>-7575 && [a,b,c,d].every(p=>Math.abs(p[1]-bed(p[2])-6.19)<.001)) {
      const z=(a[2]+b[2]+c[2]+d[2])/4;
      const x=(a[0]+b[0]+c[0]+d[0])/4;
      strips[platform(x,z)].posts.add(z.toFixed(4));
    }
    if(Array.isArray(gain)) [a,b,c,d].forEach((p,i)=>{
      if(Math.abs(gain[i]+2.58)<1e-6) strips[platform(p[0],p[2])].peaks.add(p[2].toFixed(4));
    });
  });
  for(const {posts,peaks} of strips) {
    expect(posts.size).toBe(3);
    expect(peaks).toEqual(posts);
  }
});

it('seats every sharp grid face crossing the side platform below the paving and keeps the street',()=>{
  const {p,index}=railGrid(800,()=>265*40);
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(p,3,true));
  const normal=new BufferAttribute(new Int8Array(p.length),3,true);
  for(let i=0;i<normal.count;i++) normal.setXYZ(i,0,.9,-.44);
  g.setAttribute('normal',normal);
  const uv=new Uint16Array(161*161*2);
  for(let i=0;i<p.length/3;i++) uv.set([32000+p[3*i]/40,40200-p[3*i+2]/40],2*i);
  g.setAttribute('uv',new BufferAttribute(uv,2,true));
  g.setIndex(new BufferAttribute(index,1));
  const area=new RailArea({ key:'0/40/30', coverage:[1400,-8100,2200,-7300] },g);
  railCut('0/40/30',g);
  // The packed chart stores integer board metres. Sample both sides
  // of the cut and the unchanged rim against the final surface.
  let drift=0,west=0,east=0;
  for(let i=0;i<p.length/3;i++) {
    const x=p[3*i]/40;
    drift=Math.max(drift,Math.abs(32000+x-uv[2*i]),Math.abs(40200-p[3*i+2]/40-uv[2*i+1]));
    if(x!==(i%161)*5) { if(x<630) west++; else east++; }
  }
  expect(west).toBeGreaterThan(0);
  expect(east).toBeGreaterThan(0);
  expect(drift).toBeLessThanOrEqual(.5);
  const height=(x:number,z:number)=>p[3*(161*((z+8100)/5)+(x-1400)/5)+1]/40;
  // East and west retaining aprons at the open south end, then
  // samples beyond both walls at the measured street level.
  expect(height(2035,-7550)).toBeLessThan(260);
  expect(height(2000,-7550)).toBeLessThan(260);
  expect(height(2045,-7550)).toBe(265);
  expect(height(1985,-7550)).toBe(265);
  for(const z of [-7535,-7505,-7480]) {
    const i=161*((z+8100)/5)+Math.round((cross(mains[0].pts,z)-1400)/5);
    expect(normal.getY(i)).toBe(1);
    expect(Math.abs(normal.getZ(i))).toBeLessThan(.02);
    expect(normal.getZ(i-10)).toBeCloseTo(-.44,2);
  }
  // No mixed street/floor triangle can reach outside the retaining
  // apron. Test both facets of the rotated five-metre lattice.
  let count=0;
  for(let i=0;i<index.length;i+=3) {
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
    const z=p[a+2]/40-485;
    if(z< -137 || z>95) continue;
    const w=[a,b,c].map(j=>Math.abs(.976*(p[j]/40-630.8815)+.218*(p[j+2]/40-485)-1));
    if(Math.max(...w)>32 || Math.min(...w)<8) continue;
    const levels=[a,b,c].map(j=>p[j+1]/40);
    const mean=(k:number)=>(p[a+k]+p[b+k]+p[c+k])/120;
    expect(area.groundAt(1400+mean(0),-8100+mean(2))).toBeCloseTo(mean(1)-323.8,5);
    if(Math.max(...levels)-Math.min(...levels)<4) continue;
    expect(Math.min(...w)).toBeGreaterThan(16);
    expect(Math.max(...w)).toBeLessThan(22);
    count++;
  }
  expect(count).toBeGreaterThan(100);
});
