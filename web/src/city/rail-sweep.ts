import { runSync } from '../core/slice';
import type { Builder } from '../vignette/geom';

type Point = readonly [number, number];
type Line = readonly Point[];

// Union the running strips at shared switches. Inputs are ordered by
// increasing z, with common point objects at the mapped connections.
export function sweepRails(...args: Parameters<typeof sweepRailSteps>) {
  return runSync(sweepRailSteps(...args));
}

export function* sweepRailSteps(body: Pick<Builder,'quad'>, lines: readonly Line[], gauge: number, low: boolean) {
  // Shared endpoints use one ring even where the first branch segment
  // diverges from the through road. Use the main (or NX) tangent there.
  const rings = new Map<Point, number>();
  for (const line of lines) line.forEach((point,k) => {
    if (rings.has(point)) return;
    const l = line[Math.max(0,k-1)], r = line[Math.min(line.length-1,k+1)];
    rings.set(point, Math.hypot(1, (r[0]-l[0])/(r[1]-l[1])));
  });
  const cuts = [...new Set(lines.flatMap(line => line.map(p => p[1])))].sort((x,y) => x-y);
  for (let i = 1; i < cuts.length; i++) {
    yield 'Rail cut';
    const z0 = cuts[i-1], z1 = cuts[i];
    const active = lines.flatMap(line => {
      const j = line.findIndex(p => p[1] >= z1);
      if (j < 1) return [];
      const [x,z] = line[j-1], [u,v] = line[j];
      const slope = (u-x)/(v-z);
      const start = rings.get(line[j-1])!, end = rings.get(line[j])!;
      return [(t: number, offset: number) =>
        x + slope*(t-z) + offset*(start + (end-start)*(t-z)/(v-z))];
    });
    function sweep(offsets: number[], width: number, y: number, colour: string, from = z0, to = z1) {
      const bands = active.flatMap(at => offsets.map(o => ({
        left: (z: number) => at(z, o-width), right: (z: number) => at(z, o+width),
      })));
      const edges = bands.flatMap(q => [q.left, q.right]);
      const rows = new Set([from,to]);
      for (const [k,f] of edges.entries()) for (const g of edges.slice(k+1)) {
        const l = f(from)-g(from), r = f(to)-g(to);
        if (l*r < 0) rows.add(from + (to-from)*l/(l-r));
      }
      const sorted = [...rows].sort((u,v) => u-v);
      for (let j = 1; j < sorted.length; j++) {
        const lo = sorted[j-1], hi = sorted[j], mid = (lo+hi)/2;
        if (hi-lo < 1e-6) continue;
        bands.sort((u,v) => u.left(mid)-v.left(mid));
        for (let k = 0; k < bands.length; k++) {
          const l = bands[k].left;
          let r = bands[k].right;
          while (k+1 < bands.length && bands[k+1].left(mid) <= r(mid)) {
            const next = bands[++k].right;
            if (next(mid) > r(mid)) r = next;
          }
          body.quad([l(lo),y,lo],[l(hi),y,hi],[r(hi),y,hi],[r(lo),y,lo],colour);
        }
      }
    }
    sweep([0],1.6,-.07,low ? '#786d5e' : '#898375');
    if (!low) for (let z = Math.floor(z0); z < z1; z++) {
      const lo = Math.max(z0,z+.39), hi = Math.min(z1,z+.61);
      if (hi > lo) sweep([0],1.28,-.03,'#65594f',lo,hi);
    }
    // The inner rail crossing moves with each measured divergence.
    // Fit the kit's 4.8 m check rails inside the two outer stock rails.
    const sorted = active.sort((l,r) => l((z0+z1)/2,0)-r((z0+z1)/2,0));
    for (let k = 1; k < sorted.length; k++) {
      const l = sorted[k-1], r = sorted[k];
      const delta = (z: number) => r(z,-gauge/2) - l(z,gauge/2);
      const u = delta(z0), v = delta(z1);
      if (u*v > 0 || u === v || v === 0) continue;
      const frog = z0+(z1-z0)*u/(u-v);
      for (const [at,side] of [[l,-1],[r,1]] as const) {
        const p = (z: number, dx: number) => [at(z,side*(gauge/2-.19)+dx),-.01,z];
        // A straight guard follows the local tangent through the frog.
        // Keep all 4.8 m even when another line adds a cut beside it.
        const half = 2.4 / Math.hypot(1, p(frog+1,0)[0] - p(frog,0)[0]);
        const lo = frog-half, hi = frog+half;
        body.quad(p(lo,-.035),p(hi,-.035),p(hi,.035),p(lo,.035),'#665e56');
      }
    }
    sweep([-gauge/2,gauge/2],.045,0,low ? '#c0b7a9' : '#d4cebf');
  }
}

// Static turnouts on one level pad. The ordinary rail sweep unions the
// ballast and stock rails. Its transverse cuts extend through every road,
// so join adjacent faces back along each straight pair of edges before
// uploading. Keep bends, frogs and changes of width as real boundaries.
export function sweepYard(...args: Parameters<typeof sweepYardSteps>) {
  return runSync(sweepYardSteps(...args));
}

export function* sweepYardSteps(body: Pick<Builder,'quad'>, lines: readonly Line[], gauge: number, high:boolean) {
  type Strip = {a:number[]; b:number[]; c:number[]; d:number[]; colour:Parameters<Builder['quad']>[4]};
  const ends=new Map<string,Strip>();
  const key=(l:number[],r:number[])=>[l[1],l[2],Math.round(l[0]*1e6),Math.round(r[0]*1e6)].join('/');
  const straight=(a:number[],b:number[],c:number[])=>Math.abs(
    (b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]))<1e-7;
  const emit=({a,b,c,d,colour}:Strip)=>body.quad(a,b,c,d,colour);
  yield* sweepRailSteps({quad(a,b,c,d,colour){
    if(a[1]===-.01) { body.quad(a,b,c,d,colour); return; }
    const start=key(a,d), prior=ends.get(start);
    if(prior) {
      ends.delete(start);
      if(straight(prior.a,a,b)&&straight(prior.d,d,c)){
        a=prior.a;
        d=prior.d;
      } else emit(prior);
    }
    ends.set(key(b,c),{a,b,c,d,colour});
  }},lines,gauge,true);
  for(const strip of ends.values())emit(strip);
  if(!high)return;
  // Common sleeper stations avoid crossing ties. One timber spans the
  // entire switch until there is daylight between the ballast shoulders.
  const ties=new Map<number,number[][]>();
  for(const road of lines)for(let i=1;i<road.length;i++){
    const [x,z]=road[i-1],[u,v]=road[i];
    const dx=(u-x)/(v-z), scale=Math.hypot(1,dx);
    for(let t=Math.ceil(z/3)*3;t<v;t+=3){
      const row=ties.get(t)??[];
      row.push([x+dx*(t-z),scale]);
      ties.set(t,row);
    }
  }
  for(const [t,row] of ties){
    row.sort(([a],[b])=>a-b);
    for(let i=0;i<row.length;i++){
      const left=row[i][0]-1.22*row[i][1];
      while(i+1<row.length && row[i+1][0]-row[i][0]<=1.6*(row[i][1]+row[i+1][1]))i++;
      const right=row[i][0]+1.22*row[i][1];
      body.quad([left,-.035,t-.12],[left,-.035,t+.12],[right,-.035,t+.12],[right,-.035,t-.12],'#4f4438');
    }
  }
}
