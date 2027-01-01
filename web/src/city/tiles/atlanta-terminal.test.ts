import type { BufferAttribute } from 'three';
import { expect, it } from 'vitest';
import { northWay } from './north-way';
import { Selection } from './selection';
import { drawTerminalRails, paintTerminal, terminalClearance, terminalTriangles } from './atlanta-terminal';

it('leaves room before the High boot draw exhausts its 16-bit indices', () => {
  const ledger = new Selection('high');
  const way = northWay({tier:'high'}, 'high', {ground:()=>-90, clear:()=>true}, ledger, (1<<20)-1, true);
  try {
    const g = way.mesh.geometry;
    expect(g.index!.array).toBeInstanceOf(Uint16Array);
    expect(65535 - g.attributes.position.count).toBeGreaterThanOrEqual(700);
    const p = g.attributes.position;
    const bank = Array.from({length:p.count}, (_,i)=>i).find(i=>
      Math.hypot(p.getX(i)-835.87,p.getZ(i)+6553.06)<1 && Math.abs(p.getY(i)+89.79)<.001);
    expect(bank).toBeDefined();
    const ends = [[717.677,-76.173], [2905.605,-72.4]];
    for (const [x,y] of ends) {
      const rail = Array.from({length:p.count}, (_,i)=>i).filter(i=>
        Math.hypot(p.getX(i)-x,p.getZ(i)+6500)<1 && Math.abs(p.getY(i)-y)<.001);
      expect(rail.length).toBe(4);
      way.updateTerminal(1,()=>-75);
      expect(p.getY(rail[0])).toBeCloseTo(y);
      expect(p.getY(bank!)).toBeCloseTo(-74.79);
      way.updateTerminal(2,()=>-90);
    }
  } finally { way.dispose(); ledger.dispose(); }
});

it.each(['exit','reclaim'])('keeps the full High upload pending through a Terminal refresh after %s', reason => {
  const ledger = new Selection('high');
  const way = northWay({tier:'high'}, 'high', {ground:()=>-90, clear:()=>true}, ledger, 0, true);
  try {
    const far = way.mesh.geometry;
    const p = far.getAttribute('position') as BufferAttribute;
    p.clearUpdateRanges(); // Far was uploaded before the detail swap.
    const version = p.version;
    way.approachDetail(3,1,()=>-64);
    expect(way.mesh.geometry).not.toBe(far);
    way.poseArmour(50);
    const near = way.mesh.geometry.getAttribute('position') as BufferAttribute;
    const {start,count} = near.updateRanges[0];
    const moved = near.array.slice(start,start+count);
    expect(p.array.subarray(start,start+count)).not.toEqual(moved);

    if (reason==='reclaim') way.releaseApproach();
    way.approachDetail(0,2,()=>-75);
    way.updateTerminal(2,()=>-75);
    // A culled mesh can see another revision before Three consumes the ranges.
    way.updateTerminal(3,()=>-76);
    expect(way.mesh.geometry).toBe(far);
    expect(p.array.subarray(start,start+count)).toEqual(moved);
    expect(p.version).toBeGreaterThan(version);
    expect(p.updateRanges).toEqual([{start:0,count:p.array.length}]);

    p.clearUpdateRanges();
    way.updateTerminal(4,()=>-77);
    expect(p.updateRanges).toHaveLength(1);
    expect(p.updateRanges.every(r=>r.start>=start+count)).toBe(true);
  } finally { way.dispose(); ledger.dispose(); }
});

it('keeps the 44-triangle Clear Creek crossing on Low through R16 return', () => {
  const ledger = new Selection('low');
  const way = northWay({tier:'low'},'low',undefined,ledger,0,true);
  try {
    way.setR16(true);
    const g=way.mesh.geometry, p=g.attributes.position;
    const deck = Array.from(g.index!.array.slice(0,g.drawRange.count)).filter(i=>
      p.getX(i)>830 && p.getX(i)<890 && p.getZ(i)<-6540 && p.getZ(i)>-6590);
    expect(deck.length/3).toBe(44);
    expect(terminalTriangles.low).toBeGreaterThanOrEqual(44);
  } finally { way.dispose(); ledger.dispose(); }
});

it('excludes trunks on the bed, both creeks and the rounded South Fork', () => {
  for (const [x,z] of [[717.68,-6500],[2905.6,-6500],[836,-6617],[894,-6558],[1746,-6869],[2744,-6814]])
    expect(terminalClearance(x,z,2)).toBe(true);
  expect(terminalClearance(1730,-7000,2)).toBe(false);
});

it.each([true,false])('seats the span on both banks and clears a crest between samples (High %s)', high => {
  const bed:number[][]=[], rail:number[][]=[], cap:number[][]=[];
  const ground=(x:number)=>-82+Math.max(0, .3-Math.abs(x-725)*.15)+(x>860 ? 1 : 0);
  drawTerminalRails((a,b,c,d,colour,edge)=>{
    if (colour==='#7a746a') bed.push(a,b,c,d);
    if (edge!==undefined) rail.push(a,b,c,d);
    if (edge===undefined && colour===(high?'#a69b8c':'#484542')) cap.push(a,b,c,d);
  },ground,high);
  expect(cap).toHaveLength(8);
  for (const [x,y] of cap) {
    expect(y).toBeCloseTo(ground(x)+.21);
    if (high) expect(rail.some(([u,h])=>Math.abs(x-u)<.1 && Math.abs(h-y)<.001)).toBe(true);
  }
  if (!high) return;
  const [[x,y],,,[u,v]]=bed.slice(4);
  expect(y+(v-y)*(725-x)/(u-x)).toBeGreaterThan(ground(725));
});

it('continues the High sleeper rhythm across both abutments and the span', () => {
  const ties:number[]=[];
  const ends:number[][][]=[];
  let triangles=0;
  drawTerminalRails((a,b,c,d,colour,edge,join)=>{
    triangles+=2;
    if (colour==='#523f33') ties.push((a[0]+c[0])/2);
    if (edge===undefined) return;
    if (join) {
      for (const [i,point] of [a,b].entries()) for (let k=0;k<3;k++)
        expect(point[k]).toBeCloseTo(ends[edge][i][k],7);
    }
    ends[edge]=[d,c];
  },(x,z)=>Math.sin(x/7)+z/100,true);
  expect(triangles).toBeLessThanOrEqual(terminalTriangles.high);
  const crossing=ties.filter(x=>x>825 && x<900).sort((a,b)=>a-b);
  expect(crossing[0]).toBeLessThan(826);
  expect(crossing.at(-1)).toBeGreaterThan(899);
  for (let i=1;i<crossing.length;i++) expect(crossing[i]-crossing[i-1]).toBeLessThan(1);
});

it('paints the same channel and banks across sharp and parent chart edges', () => {
  function intersections(left:number,right:number,size:number,seam:number,low:boolean) {
    let points:number[][]=[], colour='';
    const cuts:string[]=[];
    const ctx={
      save(){},restore(){},rect(){},clip(){},closePath(){},stroke(){},
      createLinearGradient(){return {addColorStop(t:number,c:string){if(t===1) colour=c;}};},
      beginPath(){points=[];},
      moveTo(){},
      lineTo(x:number,y:number){
        points.push([left+(x-.5)*(right-left)/(size-1),-7300+(y-.5)*800/(size-1)]);
      },
      fill(){
        for (let i=0;i<points.length;i++) {
          const [x,z]=points[i], [u,v]=points[(i+1)%points.length];
          if (Math.min(x,u)<seam && seam<=Math.max(x,u))
            cuts.push(colour+' '+(z+(v-z)*(seam-x)/(u-x)).toFixed(4));
        }
      },
    };
    paintTerminal(ctx as unknown as CanvasRenderingContext2D,[left,-7300,right,-6500],0,0,size,low);
    return cuts;
  }
  for (const seam of [600,1400,2200,3000]) {
    const parent=intersections(seam-800,seam,192,seam,true);
    expect(parent).toHaveLength(6); // two edges each for water, sand and shade
    for (const size of [192,512,1024])
      expect(intersections(seam,Math.min(3500,seam+800),size,seam,false)).toEqual(parent);
  }
});
