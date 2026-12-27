// The kit counts bare ground as bad only above 5%. Require zero in this study.
export function assertCoverage({phase,peakBare,bad,frames}){
  if(peakBare!==0||bad!==0||!frames.length||frames.some(f=>f.bare!==0||f.holes!==0))
    throw Error(`Coverage failure in ${phase}: peak bare ${peakBare}%, bad frames ${bad}`);
}

// Injected in the frozen camera-test tab only. Do not import a second Three.
export function installOverlap(packet,tier) {
  const s=window.strip,l=s.ledger,c=window.__studyCity,d=window.__cityDev;
  const id='ga400',near='near/r16',fields=['bytes','triangles','draws'];
  const frames=[],events=[],limits=fields.map(k=>l.limit(k));
  const charge={bytes:(tier==='low'?53:118)*2**20,triangles:tier==='low'?800000:1600000,draws:110};
  const spec=merged=>({bytes:2*packet.bytes,triangles:packet.triangles,
    draws:merged?packet.batches.length:packet.batches.reduce((n,b)=>n+b.groups.length,0)});
  const states=()=>[...l.held.keys(),...[...l.pending].map(t=>'+'+t.id)];
  const present=()=>l.held.has(near)||[...l.pending].some(t=>t.id===near);
  const backing=()=>d.areas().has('east-s1')?'near':d.eastFar.shows('east-s1')?'far':
    c.placeholderVisible('east-s1')?'placeholder':'absent';
  const headroom=cost=>fields.map((k,i)=>limits[i]-cost[k]);
  const project=(...costs)=>headroom(l.total(costs.map(cost=>({cost}))));
  let phase='',raw,uploaded=0,meshes=[],last,peakBare=0,bad=0,firstBad;
  const coverUploads=new WeakMap();
  const gl=d.renderer.getContext(),send=gl.bufferData.bind(gl);
  gl.bufferData=function(target,src,...args){
    if(raw&&src?.buffer===raw)uploaded+=src.byteLength;
    const entry=coverUploads.get(src?.buffer);
    if(entry)entry.uploaded+=src.byteLength;
    return send(target,src,...args);
  };
  for(const key of ['reserve','retain','release','cancel']){
    const fn=l[key].bind(l);
    l[key]=function(arg,...args){
      const value=fn(arg,...args);
      const name=arg?.id??arg;
      if(phase)events.push({t:performance.now(),phase,key,name,ok:key==='reserve'?!!value:undefined,
        total:l.total(),owners:states(),s1:backing(),request:key==='reserve'?arg.cost:undefined});
      return value;
    };
  }
  function release(){
    l.release(id);
    if(meshes.length||raw)throw Error('Road release did not finish');
  }
  const armed=new Map(),coverBytes=new Map();
  const source=s.parents.values().next().value;
  function bind(mesh,layout,buffer){
    const g=new source.geometry.constructor();
    const Attribute=source.geometry.attributes.position.constructor;
    for(const [key,[type,offset,n,width,norm]] of Object.entries(layout)){
      const attr=new Attribute(new window[type](buffer,offset,n),width,norm);
      if(key==='index')g.setIndex(attr);else g.setAttribute(key,attr);
    }
    mesh.geometry=g;
    return g;
  }
  // Only fixed, previously projected destinations. Charge the incoming cover
  // before dispatch, while the previous view and detail are still present.
  async function prepare(keys){
    for(const key of keys){
      if(s.live.has(key)||s.standby.has(key))continue;
      const spec=packet.covers[key],name='standby/'+key;
      const cost={bytes:2*spec.bytes,triangles:spec.triangles,draws:1};
      const parent=s.parents.get(key);
      if(project(cost).some(v=>v<0))throw Error('Cover cannot fit '+key);
      let mesh;
      function dispose(){
        armed.delete(key);coverBytes.delete(key);
        s.standby.delete(key);
        parent.visible=!s.live.has(key);
        if(mesh){mesh.removeFromParent();mesh.geometry.dispose();}
      }
      const token=l.reserve({id:name,cost,pinned:true,dispose});
      if(!token)throw Error('Cover refused '+key);
      try{
        const r=await fetch('/'+spec.file,{signal:AbortSignal.timeout(7000)});
        const data=await r.arrayBuffer();
        if(!r.ok||data.byteLength!==spec.bytes)throw Error('Cover missing '+key);
        mesh=parent.clone(false);
        bind(mesh,spec.layout,data);
        mesh.name='Coloured ground '+key;
        if(!l.retain(token))throw Error('Lost cover');
        const entry={bytes:data.byteLength,uploaded:0};
        coverUploads.set(data,entry);coverBytes.set(key,entry);
        // Publish before requesting the camera. A prune from the departing
        // pose may run while R16 builds. Keep the destination pinned until
        // it is projected or a live child takes over.
        mesh.visible=true;s.scene.add(mesh);
        parent.visible=false;
        token.standby=true;token.backed=()=>true;
        armed.set(key,()=>{token.pinned=false;armed.delete(key);});
        s.standby.set(key,{published:true,release(){
          if(armed.has(key)&&!s.live.has(key))return;
          if(l.held.get(name)===token)l.release(name);
        }});
      }catch(err){l.cancel(token);throw err;}
    }
  }
  function unpin(){
    if(!armed.size)return;
    for(const v of s.groundCheck())armed.get(v.key)?.();
  }
  const refresh=s.refresh,move=s.move;
  s.refresh=(...args)=>{unpin();return refresh(...args);};
  s.move=(...args)=>{unpin();return move(...args);};
  async function mount(merged){
    if(present())throw Error('Detail before R16 retirement');
    const cost=spec(merged);
    if(project(cost).some(x=>x<0))return false;
    const dispose=()=>{
      for(const m of meshes){m.removeFromParent();m.geometry.dispose();}
      meshes=[];raw=null;uploaded=0;
    };
    const token=l.reserve({id,cost,pinned:true,dispose});
    if(!token)return false;
    try{
      const r=await fetch('/ga400.bin',{signal:AbortSignal.timeout(7000)});
      if(!r.ok)throw Error('Road packet '+r.status);
      raw=await r.arrayBuffer();
      if(raw.byteLength!==packet.bytes||present())throw Error('Stale or incomplete packet');
      for(const {site,layout,groups} of packet.batches){
        const mesh=source.clone(false),g=bind(mesh,layout,raw);
        mesh.name='GA 400 '+site;
        mesh.position.set(0,0,0);mesh.scale.setScalar(1);
        mesh.visible=true;mesh.frustumCulled=false;
        if(!merged){
          mesh.material=groups.map(({start,count},i)=>{
            g.addGroup(start,count,i);
            return source.material;
          });
        }
        meshes.push(mesh);s.scene.add(mesh);
      }
      if(!l.retain(token))throw Error('Lost packet reservation');
      return true;
    }catch(e){dispose();l.cancel(token);throw e;}
  }
  function sample(){
    requestAnimationFrame(sample);
    if(!phase)return;
    const t=performance.now(),info=d.renderer.info,total=l.total();
    const ground=s.groundCheck();
    const bare=ground.reduce((n,v)=>n+(v.parent?v.share*100:0),0);
    const holes=ground.filter(v=>+v.parent + +v.far + +v.child!==1).length;
    peakBare=Math.max(peakBare,bare);
    if(bare>5||holes){bad++;firstBad??={t,ground,pose:c.target()};}
    frames.push({phase,t,cover:[...coverBytes.values()].reduce((a,b)=>a+b.bytes,0),coverUploaded:[...coverBytes.values()].reduce((a,b)=>a+b.uploaded,0),gap:last?t-last:0,bare,holes,s1:backing(),owners:states(),total,free:headroom(total),
      heap:performance.memory.usedJSHeapSize,programs:info.programs.length,textures:info.memory.textures,
      triangles:info.render.triangles,draws:info.render.calls,decoded:raw?.byteLength??0,uploaded});
    last=t;
  }
  requestAnimationFrame(sample);
  window.probe={mount,release,begin(name){phase=name;last=performance.now();peakBare=bad=0;firstBad=null;},
    async move(x,z,bearing=180,distanceM=1600){
      const keys=x===200?['0/38/28','0/38/27','0/38/29']:x===3110?['0/42/30','0/41/30']:
        distanceM===2200?['0/39/31','0/39/30']:['0/39/31'];
      if(!packet.control)await prepare(keys);
      release();
      c.lookAt(x,z,{bearing,tilt:53,distanceM});
      unpin();
      return true;
    },
    finish(){
      const snapshot={phase,armed:[...armed.keys()],frames:frames.splice(0),events:events.splice(0),peakBare,bad,firstBad,
        target:c.target(),pending:c.pendingTarget(),held:states(),s1:backing(),ground:s.groundCheck(),
        failures:s.failures,geometry:s.priceBytes(s.scene,true),total:l.total(),limits,
        fullR16Extra:present()?null:project(charge),detailExtra:raw?null:project(spec(false)),
        prices:[spec(false),spec(true)]};
      phase='';
      return snapshot;
    }};
}
