// These functions run in the disposable tab. Keep projection off the cost path.
export function preload(mode) {
  window.hiddenAt = [];
  const visible = () => { if (document.hidden) hiddenAt.push(performance.now()); };
  visible();
  document.addEventListener('visibilitychange', visible);
  window.attempts = [];
  const original = window.fetch;
  window.fetch = async function(input, ...args) {
    const path = new URL(input.url ?? input, location.href).pathname;
    const s1 = path.endsWith('/scene/placeholder/far/east-s1.bin.gz');
    if (s1) {
      attempts.push(performance.now());
      if (mode === 'retry' && attempts.length === 1) return new Response('', {status:503});
      // Busy startup can finish after the retry timer. Do not let the far
      // form publish before the request whose handover we are testing.
      if (mode === 'retry' && !window.dispatched) {
        await new Promise(resolve=>{
          const timer=setTimeout(resolve,4000);
          window.resumeS1=()=>{ clearTimeout(timer); resolve(); };
        });
      }
    }
    const response = await original.call(this, input, ...args);
    if (s1 && response.ok) window.recovered=performance.now();
    if (window.hold && path.startsWith('/strip/') && !window.release) {
      await new Promise(resolve => { window.release = resolve; });
    }
    return response;
  };
}

export function install(mode) {
  const c = window.__studyCity, d = window.__cityDev, s = window.strip, l = s.ledger;
  const clip = mode === 'coverage';
  const near = () => d.areas().has('r16') && l.held.has('near/r16');
  const pose = () => ({...c.target(), distance:c.distance(), bearing:c.camera().bearing,
    near:near(), far:d.eastFar.shows('r16'), pending:c.pendingTarget(), live:[...s.live.keys()],
    east:d.areas().has('east-s1') && l.held.has('near/east-s1'), follow:c.follow.active,
    ground:clip ? s.groundCheck() : undefined});
  let r, last, previous, overview = s.wanted?.length === 36;
  // move clears the current error map. Latch the first error even on a
  // cost load, where no later projection can reveal a failed standby.
  let firstMiss=s.standbyError;
  for (const name of ['move','refresh']) {
    const fn = s[name];
    s[name] = (...args) => {
      firstMiss ??= s.standbyError;
      if (r) r[name]++;
      if (name === 'move' && overview !== args[2]) {
        overview = args[2];
        if (r) r.switches++;
      }
      return fn(...args);
    };
  }
  document.addEventListener('pointerdown', e => {
    if (r && e.isTrusted && e.pointerType === 'touch' && e.target.tagName === 'CANVAS') r.touches++;
  }, true);
  function sample() {
    firstMiss ??= s.standbyError;
    if (!r) return;
    const t = performance.now();
    r.frames.push(t);
    const bearing = c.camera().bearing;
    r.turn += (bearing-last+540)%360-180;
    last = bearing;
    if (r.name === 'back' && Math.hypot(c.target().x-1000,c.target().z+6400)<1) r.stop ??= t;
    if (r.stop != null && near() && !c.pendingTarget() && Math.hypot(c.target().x-1000,c.target().z+
        (r.name==='south'?6000:6400))<1) r.arrived ??= t;
    if (['jump','retry'].includes(r.name) && !d.areas().has('east-s1') &&
        !d.eastFar.shows('east-s1') && !c.placeholderVisible('east-s1')) r.unbacked++;
    if (clip) {
      if (['out','back','north','south'].includes(r.name) && !near() && !d.eastFar.shows('r16')) r.unbacked++;
      const ground = s.groundCheck();
      let bare = 0;
      for (const v of ground) {
        if (+v.parent + +v.child + +v.far !== 1) r.holes++;
        if (v.parent) {
          bare += v.share*100;
          if (previous.some(p=>p.key===v.key && p.far)) r.lost++;
        }
      }
      if (bare > r.maxBare) { r.maxBare=bare; r.worst=ground; }
      if (bare>5) r.overLimit.push([t,bare]);
      if ((r.holes || r.lost || r.unbacked) && !r.firstBad) r.firstBad={t,previous,pose:pose()};
      if (ground.length!==previous.length ||
          ground.some((v,i)=>v.key!==previous[i].key || Math.abs(v.share-previous[i].share)>1e-5)) r.changes++;
      previous = ground;
    }
  }
  function frame() { sample(); requestAnimationFrame(frame); }
  requestAnimationFrame(frame);
  window.q = {pose, near, c, s,
    begin(name) {
      const initial = pose();
      previous = initial.ground;
      last = initial.bearing;
      r = {name,initial,frames:[],turn:0,move:0,refresh:0,touches:0,switches:0,changes:0,
        maxBare:0,overLimit:[],holes:0,lost:0,unbacked:0,start:performance.now()};
    },
    finish() {
      const result = {...r,end:performance.now(),last:pose()};
      r = null;
      return result;
    },
    dispatch() {
      r.stop = performance.now();
      if (r.name==='retry') r.atDispatch=attempts.length;
      c.lookAt(1000,-6400,{bearing:180,tilt:53,distanceM:1600});
      window.dispatched=true;
      window.resumeS1?.();
    },
    follow(start,end) {
      window.simulatedFix = {id:'study-train',tier:'scheduled',x:1000,z:start,cars:[{x:1000,z:start}],hidden:null};
      c.follow.start({kind:'train',id:'study-train',tier:'scheduled'});
      const at = performance.now();
      function advance() {
        const u = Math.min(1,(performance.now()-at)/60000);
        simulatedFix.z = simulatedFix.cars[0].z = start+u*(end-start);
        if (u<1) requestAnimationFrame(advance);
        else {
          r.stop=performance.now();
          if (near() && !c.pendingTarget() && Math.hypot(c.target().x-1000,c.target().z-end)<1) r.arrived=r.stop;
          window.done=true;
        }
      }
      advance();
    },
    orbit() {
      const start = performance.now();
      let turn = 0;
      return new Promise(resolve => {
        function step(t) {
          const next = Math.min(360,Math.max(0,(t-start)*.03));
          c.rotate(next-turn);
          turn=next;
          if (turn<360) requestAnimationFrame(step);
          else resolve(true);
        }
        requestAnimationFrame(step);
      });
    },
    report() {
      return {hiddenAt,attempts,recovered:window.recovered,screen:[innerWidth,innerHeight,devicePixelRatio],
        failures:s.failures,miss:firstMiss??s.standbyError,peak:s.peak.map(e=>e[1]),at:performance.now(),
        programs:d.renderer.info.programs.length,textures:d.renderer.info.memory.textures};
    }
  };
}
