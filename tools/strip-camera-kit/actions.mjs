import {setTimeout as sleep} from 'node:timers/promises';
import {install,preload} from './page.mjs';

export class ObservationMiss extends Error {}

export async function exercise(send, ev, origin, result) {
  const {row,mode,phases} = result;
  const until = async (expr,ms=90000) => {
    const end = Date.now()+ms;
    while (Date.now()<end) {
      if (await ev(expr)) return;
      await sleep(120);
    }
    throw new ObservationMiss('Timeout waiting for '+expr);
  };
  async function settle() {
    await sleep(350);
    await until('strip.finished!=null && !strip.ledger.pending.size');
    await ev('Promise.resolve(strip.filling).then(()=>true)');
    await sleep(450);
  }
  async function view(x,z,bearing,distanceM) {
    await ev('q.c.lookAt('+x+','+z+','+JSON.stringify({bearing,tilt:53,distanceM})+'); true');
    await until('Math.hypot(q.c.target().x-('+x+'),q.c.target().z-('+z+'))<1 && !q.c.pendingTarget()');
    await settle();
  }
  async function phase(name,fn) {
    result.active=name;
    await ev('q.begin('+JSON.stringify(name)+')');
    await fn();
    await settle();
    phases.push(await ev('q.finish()'));
    delete result.active;
  }
  async function gesture(from,to,n,delay=65) {
    const touch=(type,pts)=>send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],i)=>({id:i+1,x,y}))});
    await touch('touchStart',from);
    try {
      for (let i=1;i<=n;i++) {
        await sleep(delay);
        await touch('touchMove',from.map((p,k)=>p.map((v,j)=>v+(to[k][j]-v)*i/n)));
      }
    } finally { await touch('touchEnd',[]); }
  }
  const arrive=()=>until('q.near() && !q.c.pendingTarget() && Math.hypot(q.c.target().x-1000,q.c.target().z+6400)<1',65000);
  const jump=()=>ev('q.dispatch()').then(arrive);
  const east=row==='cold' && mode!=='direct';
  await send('Page.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Network.setBypassServiceWorker',{bypass:true});
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'('+preload+')('+JSON.stringify(mode)+')'});
  const nav=await send('Page.navigate',{url:origin+'/?view=city&clean=1&east=1&tiles=candidate&speed=0&q=low&t=2026-11-20T13:20:00-05:00&cam='+
    (east?'2650,-6100,-90,53,540':'1000,-6400,180,53,1600')});
  if (nav.errorText) throw Error(nav.errorText);
  await until('Array.isArray(window.hiddenAt) && Array.isArray(window.attempts)',10000);
  // A retry held for dispatch can itself own a pending ticket.
  await until('window.strip && window.__studyCity?.follow && window.__cityDev?.areas()?.size>=10 && '+
    (east?'window.attempts?.length && __cityDev.areas().has("east-s1") && strip.ledger.held.has("near/east-s1")':
      'strip.ready && !strip.ledger.pending.size && strip.ledger.held.has("near/r16")'),120000);
  await ev('('+install+')('+JSON.stringify(mode)+')');
  result.ready=await ev('performance.now()');
  const screen=await ev('[innerWidth,innerHeight,devicePixelRatio]');
  if (screen.join()!=='384,692,2.8125') throw Error('Wrong viewport '+screen.join());
  if (!east) await settle();
  if (row==='cold') {
    await phase(mode,east?jump:arrive);
  } else if (row==='join') {
    if (mode==='coverage') {
      result.views=[];
      for (const dist of [540,800,1600,2200]) {
        await view(1000,-6450,0,dist);
        result.views.push(await ev('q.pose()'));
      }
      await view(1000,-6400,180,1600);
    }
    await phase('out',async()=>{
      await gesture([[192,570]],[[192,69.4]],45,100);
      await until('Math.abs(q.c.target().z+6850)<1',12000);
    });
    await phase('back',async()=>{
      await gesture([[192,168]],[[192,668.6]],45,100);
      await arrive();
    });
  } else if (row==='north'||row==='south') {
    const [a,b]=row==='north'?[-6400,-7900]:[-7500,-6000];
    await view(1000,a,180,1600);
    await phase(row,async()=>{
      await ev('q.follow('+a+','+b+')');
      await until('window.done',100000);
      await until('q.c.follow.active && Math.abs(q.c.target().z-('+b+'))<1',10000);
      if (row==='south') await until('q.near()',65000);
    });
    await phase('takeover',async()=>{
      await gesture([[130,346]],[[250,346]],16,55);
      await until('!q.c.follow.active',5000);
    });
    if (row==='north') {
      await view(200,-9300,180,1600);
      await phase('inside',()=>gesture([[192,570]],[[192,69.4]],45,100));
    }
  } else {
    // Real edge crossing before the two fixed camera exercises.
    await phase('out',async()=>{
      await gesture([[192,570]],[[192,69.4]],45,100);
      await until('Math.abs(q.c.target().z+6850)<1',12000);
    });
    for (const [where,x,z] of [['join',1000,-6850],['inside',200,-9300]]) {
      if (row==='orbit') {
        await view(x,where==='join'?-6450:z,0,1600);
        await phase(where,()=>ev('q.orbit()'));
      } else {
        await view(x,z,0,2100);
        const points=w=>[[192-w,346],[192+w,346]];
        const pinch=(a,b,n=24)=>gesture(points(a),points(b),n);
        await phase(where+' wide',()=>pinch(120,108));
        await phase(where+' band',async()=>{
          await pinch(108,114,12);
          await sleep(20000);
        });
        await phase(where+' tight',()=>pinch(114,120,12));
        if (mode==='coverage') await phase(where+' reverse',async()=>{
          await ev('window.release=null;window.hold=true');
          try {
            await pinch(120,108);
            await until('!!window.release',5000);
            await pinch(108,120);
          } finally { await ev('window.hold=false;window.release?.()'); }
        });
      }
    }
    if (row==='orbit') await phase('return',jump);
  }
  result.metrics=await ev('q.report()');
}
