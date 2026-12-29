import {mix,ribbons,sectionAt,type Section} from '../../../src/terrain/connector-corridor';

// The kit widens over 25 m, which reads as a kink from the air. 90 m is its own length for a lane added on I-20.
const TAPER_M=90,STEP_M=5;
const ease=(t:number)=>t*t*(3-2*t);

/** Draws each lane change the kit has already tapered on `road` out to 90 m, easing in and out so
 * that neither edge has a corner. Returns the ways it changed. Call it before the road is drawn. */
export function lengthenTapers(road:string){
  const done:{way:number;metres:number}[]=[];
  for(const r of ribbons.filter(r=>r.road as string===road)){
    const wide=r.rows.filter(q=>q.lanes);
    if(!wide.length)continue;
    // A branch joining a road also has widened rows. Its shape belongs to the join.
    if(wide.some(q=>q.joined||q.covered||q.added?.shoulder!==undefined))continue;
    const adding=wide.at(-1)===r.rows.at(-1),end=adding?r.rows.at(-1)!:r.rows[0];
    if(!end.lanes)continue;
    const metres=Math.min(r.line.length-5,TAPER_M);
    const by=(edge:'inner'|'outer')=>[end[edge][0]-end.lanes![edge][0],end[edge][1]-end.lanes![edge][1]];
    const inner=by('inner'),outer=by('outer'),added=end.added!;
    // The road before widening, with a row every few metres so that the curve is smooth.
    const plain=r.rows.map(q=>q.lanes?{s:q.s,...q.lanes}:q);
    const before={...r,rows:plain},away=(s:number)=>adding?r.line.length-s:s;
    const at=new Set(plain.map(q=>q.s));
    for(let d=0;d<=metres;d+=STEP_M){
      const s=adding?r.line.length-d:d;
      if(![...at].some(q=>Math.abs(q-s)<.5))at.add(s);
    }
    r.rows=[...at].sort((a,b)=>a-b).map((s):Section=>{
      const q=sectionAt(before,s),w=ease(Math.max(0,1-away(s)/metres));
      if(!w)return plain.find(p=>p.s===s)??q;
      const move=(p:[number,number],d:number[]):[number,number]=>mix(p,[p[0]+d[0],p[1]+d[1]],w);
      return {s,inner:move(q.inner,inner),outer:move(q.outer,outer),lanes:{inner:q.inner,outer:q.outer},
        added:added.split?added:{...added,...(added.inner?{inner:added.inner*w}:{}),...(added.outer?{outer:added.outer*w}:{})}};
    });
    done.push({way:r.id,metres:Math.round(metres)});
  }
  return done;
}
