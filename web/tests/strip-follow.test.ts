// CITY_STRIP_APP=<camera-test build with the December 29 feed> pnpm --filter web exec vitest run tests/strip-follow.test.ts
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { expect, it, vi } from 'vitest';

const app = process.env.CITY_STRIP_APP;
it.skipIf(!app || process.env.SKIP_BROWSER_TESTS === '1')(
  'City keeps the Gold cab on track when far R16 precedes both detailed rails and the strip', async () => {
    const { open } = await import(/* @vite-ignore */ new URL('../scripts/tiles/cdp.mjs',import.meta.url).href);
    const clock = readdirSync(resolve(app!, 'assets')).find(f=>/^clock-.*\.js$/.test(f));
    expect(clock).toBeDefined();
    const server = await preview({configFile:false,build:{outDir:resolve(app!)},logLevel:'error',
      preview:{host:'127.0.0.1',port:0,open:false}});
    let browser;
    try {
      browser = await open();
      const {send,evaluate} = browser;
      const until = (expr:string) => vi.waitFor(async () => expect(await evaluate('!!('+expr+')'),expr).toBe(true),
        {timeout:60000,interval:100});
      await send('Page.addScriptToEvaluateOnNewDocument',{source:`
        const fetchRow=window.fetch, detail=new Promise(r=>window.releaseDetail=r);
        window.fetch=async (...args)=>{
          if(String(args[0]?.url??args[0]).includes('/r16/ground.i16')) {
            window.detailRequested=true;
            await detail;
          }
          return fetchRow(...args);
        };`});
      await send('Page.navigate',{url:server.resolvedUrls!.local[0]+
        '?view=city&clean&perf=silent&stripTrace=1&east=1&weather=clear&q=low&speed=0.001&t=2026-12-29T14:01:37-05:00&cam=490,-3025,0,55,360'});
      await until('window.stripTest?.bridge && !stripTest.bridge.ready');
      await evaluate(`(async()=>{
        const s=stripTest, m=s.mosaic, f=s.follow;
        s.bridge.prepare=()=>new Promise((_,reject)=>window.failStrip=()=>reject(Error('offline')));
        const seek=m.seek.bind(m), frame=f.frame.bind(f);
        window.watch={seeks:0, frames:0};
        m.seek=p=>{watch.seeks++;watch.cab=!!p.cabBeyondStation;return seek(p)};
        // Observe City's own bounds predicate. Probe only the far-ground
        // alternative by excluding the independent pending-row allowance.
        f.frame=(fix,bounds,...args)=>{
          watch.frames++;
          if(fix && typeof bounds==='function'){
            const p={x:1000,z:-5900}, pending=m.pending;
            watch.pending=m.pending(fix);
            try { m.pending=()=>false; watch.bare=bounds(p); }
            finally { m.pending=pending; }
          }
          return frame(fix,bounds,...args);
        };
        const mod=await import('/assets/${clock}');
        const clock=Object.values(mod).find(o=>o?.now);
        window.trip={kind:'train',id:'marta:trip:11-48960-20261229',pathId:'marta:path:155198',tier:'scheduled'};
        window.at=async seconds=>{
          clock.baseSim=Date.parse('2026-12-29T13:36:00-05:00')+1000*seconds;
          clock.speed=0;clock.baseReal=performance.now();
          for(let n=0;n<4;n++) await new Promise(r=>requestAnimationFrame(r));
        };
        window.cars=()=>s.northCars()?.filter(c=>c.userData.trainId===trip.id)??[];
        await at(1305);f.start(trip);return true;
      })()`);
      await until('stripTest.follow.active && !stripTest.follow.framingRequested');
      await evaluate('at(1537)');
      await until('window.failStrip && stripTest.mosaic.patches.has("brookwood-station") && cars().length');
      await evaluate('at(1543)');
      // The busy board normally queues far work behind detail. Request the
      // backing explicitly so the stalled row is still pending when we fail
      // the strip, before its own 30 s read watchdog can reject it.
      await evaluate('stripTest.eastFar.ensureWest().then(()=>true)');
      await until('window.detailRequested && stripTest.eastFar.shows("r16")');
      // Find the clipped train by its real meshes, independently of the cab flag.
      const seam = await evaluate(`(async()=>{
        const s=stripTest;
        for(let t=1543;t<1560;t+=.5){
          await at(t);
          if(cars().length && !cars().some(c=>c.userData.consistIndex===0)){
            watch.seeks=watch.frames=0;
            const before=s.cityView.target();
            await at(t+.25);
            return {...watch,t,before,after:s.cityView.target(),ready:s.bridge.ready,detail:s.mosaic.areas.has('r16')};
          }
        }
        throw Error('Gold did not clip at Brookwood');
      })()`);
      expect(seam.ready || seam.detail).toBe(false);
      expect(seam.cab).toBe(true);
      expect(seam.seeks).toBeGreaterThan(0);
      expect(seam.frames).toBe(0);
      expect(Math.hypot(seam.after.x-seam.before.x,seam.after.z-seam.before.z)).toBeLessThan(.01);
      // A fresh Follow from downtown must consume the preset on a visible car.
      const fresh = await evaluate(`(async()=>{
        const s=stripTest;
        s.follow.stop();
        s.cityView.lookAt(490,-3025,{distanceM:360,tilt:55,bearing:0});
        s.follow.start(trip);
        await at(${seam.t}+.25);
        return {phase:s.follow.phase,preset:s.follow.framingRequested,z:s.cityView.target().z};
      })()`);
      expect(fresh.phase).toBe('drawn');
      expect(fresh.preset).toBe(false);
      expect(fresh.z).toBeGreaterThanOrEqual(-5700);
      expect(fresh.z).toBeLessThan(-5500);
      await evaluate('at(1560)');
      expect(await evaluate('cars().length')).toBe(0);
      expect(await evaluate('stripTest.follow.phase')).toBe('loading');
      const failed = await evaluate(`(async()=>{
        const s=stripTest, before=s.cityView.target();
        watch.frames=0;
        failStrip();
        await at(1561);
        return {...watch,before,after:s.cityView.target(),active:s.follow.active,far:s.eastFar.shows('r16')};
      })()`);
      expect(failed.frames).toBeGreaterThan(0);
      expect(failed.far && failed.pending && failed.active).toBe(true);
      expect(failed.bare).toBe(false);
      expect(Math.hypot(failed.after.x-failed.before.x,failed.after.z-failed.before.z)).toBeLessThan(.01);
      await evaluate('releaseDetail();true');
      await until('stripTest.mosaic.areas.has("r16") && cars().length && stripTest.cityView.target().z < -5700');
      expect(await evaluate('stripTest.follow.vehicle?.id===trip.id')).toBe(true);
    } finally {
      try { await browser?.close(); } finally { await server.close(); }
    }
  },180000);
