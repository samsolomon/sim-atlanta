const rows = {
  join:['out','back'], south:['south','takeover'], north:['north','takeover','inside'],
  orbit:['out','join','inside','return'], pinch:['out'], cold:[]
};
export function schedule(row,studio=false) {
  if (!Object.hasOwn(rows,row)) throw Error('Unknown row');
  if (row==='cold') return ['direct','jump','retry'];
  return ['coverage',...Array(studio?1:['join','south'].includes(row)?8:2).fill('cost')];
}
const at=(p,x,z)=>Math.hypot(p.x-x,p.z-z)<1;
const backed=g=>Array.isArray(g)&&g.every(v=>!v.parent && +v.child + +v.far===1);

export function judge({row,mode,phases,metrics,views,ready,timeout}) {
  const misses=[], gaps=[], returns=[], coverage=[];
  if (timeout) return {row,mode,misses:[timeout],gaps,returns,coverage};
  const check=(ok,label)=>{if (!ok) misses.push(label);};
  const clip=mode==='coverage';
  const expected=row==='cold'?[mode]:[...rows[row]];
  if (row==='pinch') for (const where of ['join','inside']) {
    for (const name of clip?['wide','band','tight','reverse']:['wide','band','tight']) expected.push(where+' '+name);
  }
  check(schedule(row).includes(mode) && expected.join()===phases.map(p=>p.name).join(),'incomplete phases');
  check(ready>0 && !metrics.hiddenAt.length && metrics.screen.join()==='384,692,2.8125','foreground or viewport');
  check(!metrics.failures.length && !metrics.miss,'strip error');
  check(metrics.peak.length && metrics.peak.every(p=>p.bytes<=98*1024**2 && p.triangles<=1500000 && p.draws<=220),'admission');
  if (row==='join' && clip) {
    for (const [i,d] of [540,800,1600,2200].entries()) {
      const p=views?.[i];
      check(p && p.near && !p.pending && at(p,1000,-6450) && Math.abs(p.bearing)<1 && Math.abs(p.distance-d)<1 &&
        backed(p.ground) && p.ground.every(v=>v.far) && p.ground.map(v=>v.key).sort().join()===
          (d===2200?'0/39/30,0/39/31':'0/39/31'),'north view '+d);
    }
  }
  for (const r of phases) {
    const {name:n,initial:a,last:b}=r;
    const verify=(ok,label)=>check(ok,n+' '+label);
    const times=[r.start,...r.frames,r.end];
    // The phase marker and an adjacent rAF can share a clock tick.
    // Only adjacent animation frames must advance strictly.
    verify(r.frames.length>=2 && times.every(Number.isFinite) && r.start<=r.frames[0] &&
      r.frames.at(-1)<=r.end && r.frames.every((t,i)=>!i||t>r.frames[i-1]),'missing samples');
    if (mode==='cost') {
      const deltas=times.slice(1).map((t,i)=>t-times[i]);
      gaps.push({name:n,max:Math.max(...deltas),over:deltas.filter(d=>d>250)});
      verify(gaps.at(-1).over.length===0,'gap');
    }
    verify(!b.pending && r.unbacked===0,'pending or unbacked');
    if (clip) {
      coverage.push({name:n,maxBare:r.maxBare,holes:r.holes,lost:r.lost,unbacked:r.unbacked});
      verify(r.maxBare<=5 && r.holes===0 && r.lost===0,'coverage');
      verify(backed(b.ground) && (b.ground.length || (row==='south' || row==='cold')),'settled');
    }
    if (['back','return','jump','retry','south'].includes(n)) {
      const wait=r.arrived-r.stop;
      returns.push({name:n,wait});
      verify(!a.near && b.near && r.stop>=r.start && r.arrived<=r.end && wait>=0 && wait<=10000,'R16 return');
    }
    if (['back','return','direct','jump','retry'].includes(n)) verify(at(b,1000,-6400)&&b.near,'landing');
    if (n==='jump'||n==='retry') {
      verify(a.east && at(a,2650,-6100) && !b.east,'east handoff');
      const t=metrics.attempts;
      verify(n==='jump'?t.length===1:[1,2].includes(r.atDispatch) && t.length===2 &&
        metrics.recovered>=r.stop && metrics.recovered<=r.arrived && t[1]-t[0]>=900,'S1 attempts');
    }
    if (n==='out') verify(at(a,1000,-6400)&&a.near&&at(b,1000,-6850)&&!b.near&&b.far&&b.live.length,'eviction');
    if (n==='back') verify(at(a,1000,-6850)&&a.far,'far start');
    if (n==='inside' && row==='north') verify(at(a,200,-9300)&&b.z<a.z-400&&b.live.length,'inside drag');
    if (['out','back'].includes(n)||(row==='north'&&n==='inside')) verify(r.touches===1&&r.move>0,'trusted drag');
    if (n==='south'||n==='north') {
      const south=n==='south';
      verify(at(a,1000,south?-7500:-6400)&&at(b,1000,south?-6000:-7900)&&b.follow&&r.move>0&&
        r.stop-r.start>=60000 && (south?a.far:a.near&&!b.near&&b.live.length),'follow');
    }
    if (n==='takeover') verify(a.follow&&!b.follow&&r.touches===1&&Math.hypot(b.x-a.x,b.z-a.z)>1,'takeover');
    if (row==='orbit' && ['join','inside'].includes(n)) {
      verify((n==='join'?at(a,1000,-6450):at(a,200,-9300))&&at(b,a.x,a.z)&&
        Math.abs(Math.abs(r.turn)-360)<2&&r.refresh>0&&!r.move&&(!clip||r.changes>0),'rotation');
    }
    if (row==='pinch' && n!=='out') {
      const [where,stage]=n.split(' ');
      const band=stage==='band', wide=stage==='wide', reverse=stage==='reverse';
      verify((where==='join'?at(a,1000,-6850):at(a,200,-9300)) && r.touches===(reverse?4:2) &&
        r.switches===(reverse?2:band?0:1) && (wide?b.distance>=2250:band?
          b.distance>2150&&b.distance<2250&&r.end-r.start>=20000:b.distance<=2150) &&
        (wide||band?b.live.length===36:b.live.length>0&&b.live.length<36),'pinch');
    }
  }
  return {row,mode,misses,gaps,returns,coverage};
}
