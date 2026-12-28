import { Line, type Builder, type P2 } from '../../vignette/geom';
import { inShopFrame, ladderLinks, leadFromR16, r16End, storageRoads } from '../../models/landmarks/armour-yard-plan';
import { shopLadder, shopRoads } from '../../models/landmarks/armour-shop-plan';
import { TRACK_GAUGE } from '../../terrain/track-bed';
import { sweepRails } from '../rail-sweep';
import { landOriginY } from './upload';

const gauge = TRACK_GAUGE;
const districtFloor = 249.6;
const yardBed = districtFloor + 0.24;
const blendDistance = 420;
const leadEndBed = districtFloor + r16End.bed;
const seam = leadFromR16[0];

export function armourWorld([u,v]: P2): P2 {
  return [1863 + .9883464*u - .1522215*v, -6691 + .1522215*u + .9883464*v];
}

// The mapped storage spine and its first direct switch from the lead.
const storageSpine = storageRoads.find(road => road.way === 429222736)!.points;
const turnout = storageRoads.find(road => road.way === 429222746)!.points;
const frog = storageSpine.findIndex(([u,v]) => u === turnout[0][0] && v === turnout[0][1]);
const lead = [...leadFromR16.slice(0,-1), ...storageSpine.slice(0,frog+1)];
const approach = new Line(lead);
const main = [...lead, ...storageSpine.slice(frog+1,frog+3)];
const branch = [lead[lead.length-1], ...turnout.slice(1,8)];
const first = approach.at(0);
const siding = storageRoads.find(road=>road.way===429222734)!.points;
const crossover = ladderLinks[1].slice().reverse();
const storage = [429222744,429222745,429222746].map(way=>storageRoads.find(road=>road.way===way)!);
const shop = shopRoads[6];
const fullSpine = [...leadFromR16.slice(0,-1),...storageSpine];
const sidingJoin = siding.findIndex(([u])=>u===crossover.at(-1)![0]);
const spineJoin = storageSpine.findIndex(([u])=>u===crossover[0][0]);
const shopJoin = shopLadder.findIndex(([u])=>u===ladderLinks[3].at(-1)![0]);
const shopRoad = [...shop.passage,...shop.east];
const shopEntry = shopRoad.at(-1)!;
const ladder = shopLadder.slice(shopJoin,shopLadder.findIndex(([u])=>u===shopEntry[0])+1);
const serviceRoads = [fullSpine,siding,...storage.map(road=>road.points),crossover,ladderLinks[3],ladder,shopRoad];

function approachBed(s: number) {
  const t = Math.min(1,s / blendDistance);
  const blend = t*t*(3-2*t);
  return landOriginY + leadEndBed + (yardBed-leadEndBed)*blend + r16End.grade*s*(1-t)**2;
}

function bedAt(u: number) {
  const right = lead.findIndex(([x]) => x > u);
  if (right < 1) return landOriginY + yardBed;
  const left = right-1;
  const f = (u-lead[left][0])/(lead[right][0]-lead[left][0]);
  return approachBed(approach.cum[left]+f*(approach.cum[right]-approach.cum[left]));
}

export function drawArmourTrack(body: Pick<Builder,'quad'>, high: boolean, pilot = true) {
  const points = new Map<string,P2>();
  const section=(road:P2[])=>road.map(([u,v])=>{
    const key=u+','+v;
    const saved = points.get(key);
    if (saved) return saved;
    const mapped: P2 = [-v,u];
    points.set(key,mapped);
    return mapped;
  });
  function point([x,y,u]: number[]) {
    if (u !== seam[0]) {
      const [east,north]=armourWorld([u,-x]);
      return [east,bedAt(u)+.07+y,north];
    }
    // Seat the six vertices against the oblique end of the R16 lead.
    const offset = (x + seam[1])*first.dx;
    const [east,north] = r16End.point;
    const [dx,dz] = r16End.tangent;
    return [east-offset*dz,landOriginY+leadEndBed+.07+y,north+offset*dx];
  }
  const target:Pick<Builder,'quad'>={quad(a,b,c,d,colour) {
    const p=point(a),q=point(b),r=point(c),s=point(d);
    body.quad(p,q,r,s,colour);
    // Continue the inherited ballast shoulders down to the reserved pad.
    // The pad buries the lower edge where the lead meets level ground.
    if (!pilot && a[1]===-.07 && a[2]<-116) {
      const toe=([across,,along]:number[],side:number)=>{
        const [x,z]=armourWorld([along,-across+side*.8]);
        return [x,landOriginY+districtFloor-.15,z];
      };
      body.quad(p,toe(a,1),toe(b,1),q,'#948773');
      body.quad(s,r,toe(c,-1),toe(d,-1),'#948773');
    }
  }};
  if (pilot) {
    sweepRails(target,[main,branch].map(section),gauge,!high);
    return;
  }
  // The roads are parallel and more than a ballast width apart by this
  // section. Sweep their buffer ends independently to avoid cross-cutting
  // all five roads at every unrelated mapped vertex.
  const core:P2[][]=[];
  for (const road of serviceRoads) {
    const i=road.findIndex(([u])=>u>210);
    if(i<1) { core.push(road); continue; }
    const [u0,v0]=road[i-1],[u1,v1]=road[i];
    const cut:P2=[210,v0+(v1-v0)*(210-u0)/(u1-u0)];
    core.push([...road.slice(0,i),cut]);
    sweepRails(target,[section([cut,...road.slice(i)])],gauge,true);
  }
  sweepRails(target,core.map(section),gauge,true);
}

const south: P2[] = [[1407.99,-6441.03],[1426.03,-6473.14]];
const travelling = new Line([...south,r16End.point,...lead.slice(1).map(armourWorld),...branch.slice(1).map(armourWorld)]);
const shunt = new Line([...south,r16End.point,...leadFromR16.slice(1).map(armourWorld),
  ...storageSpine.slice(1,spineJoin+1).map(armourWorld), ...crossover.slice(1).map(armourWorld),
  ...siding.slice(sidingJoin+1).map(armourWorld)]);

export const armourRimMetres = travelling.cum[south.length];
export const armourPilotLine = travelling;
export const armourShuntLine = shunt;
export const armourBerths = [storageSpine,...storage.map(road=>road.points)].map(road=>new Line(road.map(armourWorld)));

export function armourRailhead(line: Line, metres: number) {
  const point = line.at(metres);
  if ((line===travelling || line===shunt) && metres < armourRimMetres)
    return landOriginY + leadEndBed + .07 + r16End.grade*(metres-armourRimMetres);
  return bedAt(inShopFrame([point.x,point.z])[0])+.07;
}

// The detailed host owns the southern lead when it is mounted. Keep two
// archived chords in the far suffix so a pair can cross during that swap.
export function drawArmourBacking(body: Pick<Builder,'quad'>) {
  function point(metres: number, offset: number, rise: number) {
    const p=travelling.at(metres);
    const normal=metres===armourRimMetres ? [r16End.tangent[1],-r16End.tangent[0]] : [p.nx,p.nz];
    return [p.x+normal[0]*offset,armourRailhead(travelling,metres)+rise,p.z+normal[1]*offset];
  }
  for(let i=0;i<south.length;i++) for(const [offset,width,rise,colour] of [
    [0,1.6,-.07,'#898375'],[-gauge/2,.045,0,'#c0b7a9'],[gauge/2,.045,0,'#c0b7a9'],
  ] as const) {
    const a=travelling.cum[i], b=travelling.cum[i+1];
    body.quad(point(a,offset+width,rise),point(b,offset+width,rise),point(b,offset-width,rise),
      point(a,offset-width,rise),colour);
  }
}
