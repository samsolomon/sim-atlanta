import { expect, it } from 'vitest';
import type { InstancedMesh } from 'three';
import { segDist, type P2 } from '../../vignette/geom';
import { MidtownArterialTraffic } from '../midtown-arterial-traffic';
import { groundPlan } from './ground-traffic';
import { SIGNAL_CYCLE_S } from '../traffic-signals';

// Four corners of the actual geometry's projected box, including mirrors.
// Transform through the submitted instance so a wrongly rotated car also fails.
function rectangle(mesh:InstancedMesh,i:number) {
  const box=mesh.geometry.boundingBox!;
  const m=mesh.instanceMatrix.array, j=i*16;
  const at=(x:number,z:number):P2=>[m[j+12]+x*m[j]+z*m[j+8],m[j+14]+x*m[j+2]+z*m[j+10]];
  return [at(box.min.x,box.min.z),at(box.min.x,box.max.z),at(box.max.x,box.max.z),at(box.max.x,box.min.z)];
}

function gap(a:P2[],b:P2[]) {
  let distance=Infinity, disjoint=false;
  for(const [one,other] of [[a,b],[b,a]]) {
    for(let i=0;i<4;i++) {
      const p=one[i],q=one[(i+1)%4];
      const side=([x,z]:P2)=>(x-p[0])*(q[1]-p[1])-(z-p[1])*(q[0]-p[0]);
      if (other.every(r=>side(r)<0)) disjoint=true;
      for(const [x,z] of other) distance=Math.min(distance,segDist(x,z,p,q));
    }
  }
  return disjoint ? distance : 0;
}

it('detects touching and crossing rectangles as well as a clear gap',()=>{
  const car:P2[]=[[0,0],[0,4],[2,4],[2,0]];
  expect(gap(car,[[1,-1],[1,1],[4,1],[4,-1]])).toBe(0);
  expect(gap(car,[[2,1],[2,4],[3,4],[3,1]])).toBe(0);
  expect(gap(car,[[2.1,1],[2.1,4],[3,4],[3,1]])).toBeCloseTo(.1);
});

it.each([7,12])('keeps High vehicles apart for a full cycle at %i Atlanta time',hour=>{
  const weekday=Array(24).fill(.05774);
  weekday[8]=.05325; weekday[12]=.05517; weekday[13]=.05492;
  const focus={x:0,z:0};
  const street=groundPlan('high',{height:()=>0,revision:()=>0,target:()=>focus});
  const keys=new Set(street.courses.flatMap(c=>c.signals?.map(s=>s.key)??[]));
  expect(keys.size).toBe(53);
  const controllers=[...keys].map(key=>{const [x,z]=key.split(',').map(Number);return {x,z,key};});
  const layer=new MidtownArterialTraffic({quality:'high',hourly:{weekday,weekend:weekday},street},[]);
  let least=Infinity,where='',compared=0;
  const seen=new Set<string>();
  try {
    const meshes=(layer.group.children as InstancedMesh[]).filter(m=>!m.name.startsWith('Signal'));
    for(const mesh of meshes) mesh.geometry.computeBoundingBox();
    // Group nearby controllers inside the full-opacity range. Check every
    // submitted vehicle within 50 m of its centre, including adjacent routes.
    while(controllers.length){
      const target=controllers[0];
      focus.x=target.x; focus.z=target.z;
      const group=controllers.filter(c=>Math.hypot(c.x-target.x,c.z-target.z)<1000);
      for(const c of group) controllers.splice(controllers.indexOf(c),1);

      // If a sparse movement was offstage for this entire cycle, continue
      // only its group until a sample arrives (at most four cycles).
      for(let ms=0;ms<4*SIGNAL_CYCLE_S*1000;ms+=250) {
        if(ms>=SIGNAL_CYCLE_S*1000 && group.every(c=>seen.has(c.key))) break;
        layer.update(Date.UTC(2026,11,29,hour+5,5,0,ms),0,undefined,undefined,100000);
        const cars=meshes.flatMap(m=>Array.from({length:m.count},(_,i)=>({
          x:m.instanceMatrix.array[16*i+12],z:m.instanceMatrix.array[16*i+14],m,i,
        })));
        for(const c of group) {
          const near=cars.filter(p=>(p.x-c.x)**2+(p.z-c.z)**2<=2500);
          if(near.length)seen.add(c.key);
          for(let i=0;i<near.length;i++) for(let j=0;j<i;j++) {
            const a=near[i],b=near[j];
            if(Math.abs(a.x-b.x)>30||Math.abs(a.z-b.z)>30)continue;
            const d=gap(rectangle(a.m,a.i),rectangle(b.m,b.i));
            compared++;
            if(d<least){ least=d; where=[c.key,ms,a.m.name,b.m.name,a.x,a.z,b.x,b.z].join(' '); }
          }
        }
      }
    }
    expect([...keys].filter(k=>!seen.has(k))).toEqual([]);
    expect(compared).toBeGreaterThan(0);
    expect(least,where).toBeGreaterThan(0);
  } finally {layer.dispose();}
},30000);
