export function probe(plain){
 const c=window.__studyCity,d=window.__cityDev,s=window.strip,l=s?.ledger
 const frames=[],marks=[],slices=[],long=[],cost=[],now=()=>performance.now()
 const pose=()=>({...c.target(),near:d.areas().has('r16')&&(plain||l.held.has('near/r16')),fix:window.simulatedFix?.z})
 const memory=()=>{const h=performance.memory;return {t:now(),used:h?.usedJSHeapSize,total:h?.totalJSHeapSize,limit:h?.jsHeapSizeLimit,ledger:l?.total().bytes??null}}
 const q=window.q={memory,c,d,s,l,pose,near:()=>pose().near,point:()=>true,current:plain,
  slice(x){if(q.active)slices.push({...x,end:memory()})},
  snap:()=>({...pose(),areas:[...d.areas().keys()],pending:l&&Array.from(l.pending,t=>t.id),phase:q.phase}),
  mark(name){q.phase=name;marks.push({name,t:performance.mark('kit5-'+name).startTime,...pose(),heap:memory()})},
  view(x,z,b,t,r){__setView(b,t,r,x,z)},
  begin(){q.active=true;q.mark('start');frame()},
  result(){return {readyHeap:q.readyHeap,frames,marks,slices,long,cost,firstR16:slices.find(x=>x.section==='r16')?.before??null,
   city:performance.getEntriesByType('mark').filter(m=>m.name.startsWith('r16:')).map(m=>[m.name,m.startTime])}},
  stop(){q.mark('end');q.active=false;record(observer.takeRecords());observer.disconnect()}
 }
 const record=a=>a.forEach(v=>long.push({start:v.startTime,ms:v.duration}))
 const observer=new PerformanceObserver(list=>record(list.getEntries()));observer.observe({entryTypes:['longtask']})
 const o=window.__kitObserver
 if(o){const fn=o.frame;o.frame=function(...a){if(!q.active)return fn.apply(this,a);const t=now();try{return fn.apply(this,a)}finally{cost.push([t,now()-t])}}}
 const fix=z=>window.simulatedFix={id:'study-train',tier:'scheduled',x:1000,z,cars:[{x:1000,z}],hidden:null}
 const start=()=>c.follow.start({kind:'train',id:'study-train',tier:'scheduled'})
 q.follow=()=>{fix(-7500);start();q.started=now()}
 function frame(){
  if(!q.active)return
  const t=now()
  frames.push({t,used:performance.memory?.usedJSHeapSize,...pose(),phase:q.phase,draws:d.renderer.info.render.calls,triangles:d.renderer.info.render.triangles,programs:d.renderer.info.programs?.length,textures:d.renderer.info.memory.textures,render:d.renderer.info.render.frame,active:c.follow.active})
  if(q.started&&!q.followEnd){
   const z=Math.min(-6000,-7500+(t-q.started)*.025);fix(z)
   if(plain&&z>=-6495&&!c.follow.active&&!q.retry){q.retry=true;start();q.mark('reenter')}
   if(z>=-6000)q.followEnd=t
  }
  requestAnimationFrame(frame)
 }
}
