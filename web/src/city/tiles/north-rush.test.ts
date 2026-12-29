import {readFileSync} from 'node:fs';
import {Group} from 'three';
import {it,vi,expect} from 'vitest';
import {Schedule} from '../../sched/engine';
import {TrainSource} from '../../core/trains';
import type {LiveMarta} from '../../live/marta';
import {LINDBERGH} from '../../sched/lindbergh-terminal';
import {atlanta,ordinaryDay,stagedServices} from '../../testing/feed-days';
import {createNorthLine} from '../midtown-marta-rail';
import {lowFullSets} from './north-batches';
import {cross, mains, stationZ} from './north-track';
import {northWay} from './north-way';

vi.hoisted(()=>{ (globalThis as {location?:unknown}).location ??= {search:''}; });
type Point={x:number;z:number;id:string};

// A top-down disk is an upper bound on any 3D camera sphere. A maximum
// occurs at a car centre or the intersection of two cars' radius circles.
function census(radius:number,yard:boolean) {
  const result={radius,yard,peak:0,time:0,x:0,z:0,ids:[] as string[]};
  const sample=(points:Point[],time:number)=>{
    const sets=new Set(points.map(p=>p.id));
    if(sets.size<=result.peak)return;
    const check=(x:number,z:number)=>{
      const near=new Set(points.filter(p=>(p.x-x)**2+(p.z-z)**2<=radius**2+.00001).map(p=>p.id));
      if(near.size<=result.peak)return;
      Object.assign(result,{peak:near.size,time,x,z,ids:[...near]});
    };
    for(const [i,p] of points.entries()){
      check(p.x,p.z);
      if(result.peak===sets.size)return;
      for(let j=0;j<i;j++){
        const q=points[j],dx=p.x-q.x,dz=p.z-q.z,d2=dx*dx+dz*dz;
        if(!d2||d2>4*radius**2)continue;
        const k=Math.sqrt(radius**2/d2-.25);
        for(const sign of [-1,1])check((p.x+q.x)/2+sign*k*dz,(p.z+q.z)/2-sign*k*dx);
      }
    }
  };
  return {sample,result};
}

it.runIf(process.env.NORTH_RUSH==='1')('counts peak simultaneous North Line consists at every second of both rush periods',()=>{
  const read=(name:string)=>JSON.parse(readFileSync('public/data/ga/'+name+'.json','utf8'));
  const rf=read('routes'),schedule=new Schedule(rf,read('timetable'),read('vehicle-types'));
  const day=ordinaryDay(stagedServices()), midnight=+atlanta(day,'00:00');
  const source=new TrainSource(schedule,{available:false} as LiveMarta);
  const way=northWay({tier:'low'});
  const line=createNorthLine({group:new Group(),groundAt:()=>-67},rf,{lon:-84.3916,lat:33.7539},new Group())!;
  line.connect(way,true,schedule.stopDistances.bind(schedule));
  const turns=schedule.turnbacks(LINDBERGH);
  console.log({day,yard:way.yardSets.length});
  const seen=new Set<string>();
  try {
    for(const start of [6,15]){
      let networkPeak=0;
      const stops=[{x:cross(mains[0].pts,stationZ),z:stationZ},{x:2223,z:-6677}];
      const fourth=stops.map(()=>({passenger:Infinity,all:Infinity}));
      function closest(points:Point[],kind:'passenger'|'all'){
        for(const [i,{x,z}] of stops.entries()){
          const distance=new Map<string,number>();
          for(const p of points)distance.set(p.id,Math.min(distance.get(p.id)??Infinity,Math.hypot(x-p.x,z-p.z)));
          fourth[i][kind]=Math.min(fourth[i][kind],[...distance.values()].sort((a,b)=>a-b)[3]??Infinity);
        }
      }
      const counts=[850,900,1000].map(r=>({passenger:census(r,false),all:census(r,true)}));
      for(let sec=start*3600;sec<(start+4)*3600;sec++){
        const now=new Date(midnight+sec*1000);
        const states=source.update(now,t=>line.turnbacks(turns(t)));
        line(states,0);
        const points=line.cars().map(({position:{x,z},userData})=>({x,z,id:String(userData.trainId)}));
        for(const t of states)if(points.some(p=>p.id===t.id))seen.add(t.routeId+'/'+t.pathId);
        networkPeak=Math.max(networkPeak,new Set(points.map(p=>p.id)).size);
        closest(points,'passenger');
        for(const c of counts)c.passenger.sample(points,sec);
        way.advanceArmour(+now);
        for(const set of way.yardSets)for(const m of set.matrices)points.push({id:set.id,x:m.elements[12],z:m.elements[14]});
        closest(points,'all');
        for(const c of counts)c.all.sample(points,sec);
      }
      console.log({start,networkPeak,stops,fourth},JSON.stringify(counts.flatMap(c=>[c.passenger.result,c.all.result])));
      for(const c of counts) {
        expect(c.passenger.result.peak).toBeGreaterThan(0);
        expect(c.passenger.result.peak).toBeLessThanOrEqual(lowFullSets);
        expect(c.all.result.peak).toBeGreaterThan(way.yardSets.length);
      }
    }
    console.log([...seen]);
    expect(seen.size).toBeGreaterThanOrEqual(4);
  } finally {line.dispose();way.dispose()}
},180000);
