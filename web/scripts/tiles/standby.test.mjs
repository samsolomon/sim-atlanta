import {it,expect,vi} from 'vitest';
import {Mesh,MeshBasicMaterial,Scene,OrthographicCamera,PlaneGeometry} from 'three';
import {Admission,MiB} from './admission.mjs';
import {standbyTicket,stripPoint,visibleGround} from './standby.mjs';

const charge=(bytes,draws=2)=>({bytes,draws,triangles:1});
const request={cost:charge(300),resident:charge(200)};
const ticket=(l,key,share=1,dispose=()=>{})=>standbyTicket(l,key,request,10,share,dispose);
function ledger(){
  const l=new Admission('low');
  l.selectionLimit={bytes:98*MiB,draws:220};
  l.retain(l.reserve({id:'parent',pinned:true,cost:charge(98*MiB-640)}));
  return l;
}

it('clips to the viewport and fills the largest visible parent first',()=>{
  const camera=new OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=2;
  const parents=new Map(),rows=[];
  for(const [key,x] of [['edge',1.5],['center',0],['outside',3],['sharp',0]]){
    const mesh=new Mesh(new PlaneGeometry(2,2));
    mesh.position.x=x;mesh.visible=key!=='sharp';
    parents.set(key,mesh);rows.push({key,coverage:[0,0,2,2]});
  }
  const index={rows,shared:{far2:{layout:{idx:[0,0,6]}}}};
  expect(visibleGround(camera,index,parents).map(v=>[v.row.key,v.share])).toEqual([['center',1],['edge',.25]]);
});
it.each(['near/r16','strip/sharp','road'])('yields pending and published far work before %s',id=>{
  const l=ledger(),order=[];
  l.retain(l.reserve({id:'ordinary',cost:charge(0),dispose:()=>order.push('ordinary'),backed:()=>true}));
  const a=ticket(l,'a',.8,()=>order.push('a')),b=ticket(l,'b',.1,()=>order.push('b'));
  a.publish();
  expect(l.held.get('standby/a').pinned).toBeFalsy();
  expect(l.reserve({id,cost:charge(420)})).toBeTruthy();
  expect(b.signal.aborted).toBe(true);
  expect(order).toEqual(['b']);
  expect(l.reserve({id:'second',cost:charge(220)})).toBeTruthy();
  expect(order).toEqual(['b','a']);expect(l.rejected).toEqual([]);
});
it('keeps the board at 220 draws with all 36 leaves and refuses no priority work',()=>{
  const l=new Admission('low');
  l.retain(l.reserve({id:'base',cost:charge(100,148)}));
  for(let i=0;i<36;i++)l.retain(l.reserve({id:'strip/'+i,cost:charge(100)}));
  expect(ticket(l,'extra')).toBeUndefined();
  expect(l.total().draws).toBe(220);expect(l.rejected).toEqual([]);
});
it('charges the private index and protects the reserve even during upload',()=>{
  const l=ledger();
  ticket(l,'one');ticket(l,'two');
  expect(l.total().bytes).toBe(98*MiB);
  expect(ticket(l,'three')).toBeUndefined();
  expect(l.rejected).toEqual([]);
});
it('clamps the study extension while leaving City in charge south of the join',()=>{
  const mask=[0,0,100,200];
  expect(stripPoint(mask,-10,20)).toEqual({x:0,z:20});
  expect(stripPoint(mask,110,-1)).toEqual({x:100,z:0});
  expect(stripPoint(mask,110,200)).toBeUndefined();
});

async function withStudy(run){
  const {createHash}=await import('node:crypto');
  const {study}=await import('./strip.mjs');
  const assets=new Map();
  function put(raw){
    const hash=createHash('sha256').update(raw).digest('hex');
    assets.set('/strip/'+hash,raw);
    return {hash,bytes:raw.byteLength};
  }
  const ix={...put(new Uint8Array(new Uint16Array([0,1,2]).buffer)),layout:{idx:['Uint16Array',0,3]}};
  const raw=new Uint16Array([12000,4000,12000,12000,4000,44000,44000,4000,12000,0,1,2]);
  const fallback={...put(new Uint8Array(raw.buffer)),layout:{p:['Uint16Array',0,9],idx:['Uint16Array',18,3]}};
  const rows=Array.from({length:36},(_,i)=>({
    key:'cell'+i,coverage:[800*i,-800,800*(i+1),0],fallback,
    terrain:fallback,coarse:{...fallback,layout:{p:fallback.layout.p}},low:{width:800,decoded:1,triangles:1},paint:{800:put(new Uint8Array([1])),192:put(new Uint8Array([i]))}
  }));
  const release=put(Buffer.from(JSON.stringify({schema:1,mask:[0,-800,28800,0],rows,shared:{far800:ix,800:ix}})));
  vi.stubGlobal('window',{});
  vi.stubGlobal('location',{search:'?tiles=candidate'});
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>({drawImage(){}})})});
  vi.stubGlobal('createImageBitmap',async()=>({close(){}}));
  vi.stubGlobal('requestAnimationFrame',callback=>queueMicrotask(callback));
  vi.stubGlobal('fetch',async url=>new Response(assets.get(url)));
  try{
    const l=new Admission('low'),camera=new OrthographicCamera(-1600,1600,400,-400,1,2000);
    camera.position.set(1600,1000,-400);camera.up.set(0,0,-1);camera.lookAt(1600,0,-400);
    study(l,release);
    const s=window.strip;
    const scene=new Scene();s.connect(scene,'low',null,camera);
    s.materials(new MeshBasicMaterial(),new MeshBasicMaterial());
    await vi.waitFor(()=>expect(s.ready).toBeTruthy());
    await run({s,l,camera,rows,scene});
  }finally{vi.unstubAllGlobals();}
}

it.each([1600,2800])('refills on mount and yields on rebuild at x=%i, including a suspended child',x=>
  withStudy(async({s,l})=>{
    const spec={id:'near/r16',cost:charge(53*MiB),resident:charge(54958036)};
    l.retain(l.reserve({id:'base',pinned:true,cost:charge(98*MiB-l.total().bytes-spec.cost.bytes-1000000)}));
    const building=l.reserve(spec);
    s.move(x,10,1600);
    await vi.waitFor(()=>expect(s.filling).toBeTruthy());
    expect(s.finished===null).toBe(x===2800);
    await s.filling;
    expect(s.standby.size).toBe(2);
    const first=s.stopped;
    l.retain(building);
    await s.filling;
    expect(s.standby.size).toBe(4);
    expect(s.stopped).toBe(first);
    expect([...s.parents.values()].filter(p=>!p.visible)).toHaveLength(4);
    l.release(spec.id);
    expect(l.reserve(spec)).toBeTruthy();
    expect(s.standby.size).toBe(2);
    expect(l.rejected.map(r=>r.id)).toEqual(x===2800?['strip-atlas']:[]);
    expect(s.standbyError).toBeUndefined();
  }));

it('rejects a prefetch that would take visible ground',()=>{
  const l=ledger(),t=ticket(l,'keep');
  t.publish();
  expect(l.reserve({id:'prefetch',speculative:true,cost:charge(500)})).toBeNull();
  expect(t.signal.aborted).toBe(false);
});

it('keeps visible standbys through motion and reuses the same sharp assignment',()=>
  withStudy(async({s,l,camera})=>{
    s.move(1600,10,1600);
    await s.filling;
    const far=s.standby.get('cell0');
    s.move(1610,10,1600);
    await s.filling;
    expect(s.standby.get('cell0')).toBe(far);
    s.move(400,-400,1600);
    expect(far.signal.aborted).toBe(false);
    await vi.waitFor(()=>expect(s.live.has('cell0')).toBe(true));
    const sharp=l.held.get('strip/cell0');
    expect(far.signal.aborted).toBe(true);
    expect(s.parents.get('cell0').visible).toBe(false);
    s.move(400,-410,1600);
    expect(l.held.get('strip/cell0')).toBe(sharp);
    camera.position.x+=40000;
    s.move(400,-420,1600);
    await s.filling;
    expect(s.standby.size).toBe(0);
  }));

it.each(['release','cancel'])('continues past a failed leaf and refills once after %s',op=>
  withStudy(async({s,l,rows})=>{
    const t=l.reserve({id:op==='cancel'?'near/other':'east-s1',cost:charge(42)});
    if(op==='release')l.retain(t);
    const real=fetch;
    let failed=0;
    vi.stubGlobal('fetch',async url=>{
      if(url.endsWith(rows[0].paint[192].hash)){failed++;throw Error('failed paint');}
      return real(url);
    });
    s.move(1600,10,1600);
    await s.filling;
    expect(failed).toBe(2);
    expect(s.standby.has('cell0')).toBe(false);
    expect(s.standby.get('cell1').published).toBe(true);
    const stopped=s.stopped;
    vi.stubGlobal('fetch',real);
    if(op==='release')l.release(t.id);else l.cancel(t);
    const once=s.filling;
    await once;
    expect(s.standby.get('cell0').published).toBe(true);
    expect(s.standbyError).toBeUndefined();
    expect(s.stopped).toBe(stopped);
    expect(s.filling).toBe(once);
  }));
it('evicts four mounted far leaves before admitting a rebuilding R16 synchronously',()=>{
  const l=ledger(),removed=[];
  for(let i=0;i<4;i++){
    const t=standbyTicket(l,String(i),{cost:charge(160),resident:charge(160)},0,4-i,()=>removed.push(i));
    t.publish();
  }
  for(const entry of l.held.values())if(!entry.pinned)entry.benefit=0; // sampleView refresh
  expect(l.reserve({id:'near/r16',cost:charge(640)})).toBeTruthy();
  expect(removed).toEqual([3,2,1,0]);
  expect(l.rejected).toHaveLength(0);
});

it('keeps the stationary painted view if east-s1 cannot fit even after eviction',()=>{
  for(const speculative of [false,true]){
    const l=ledger(),removed=[];
    for(const key of ['front','back']){
      const t=ticket(l,key,1,()=>removed.push(key));
      t.publish();
    }
    expect(l.reserve({id:'east-s1',cost:charge(641),speculative})).toBeNull();
    expect(removed).toEqual([]);
    expect(l.held.size).toBe(3);
  }
});

it('recovers speculation when only reclaimable ground exceeds the recovery threshold',()=>{
  const l=new Admission('low');
  l.retain(l.reserve({id:'base',cost:charge(79*MiB)}));
  standbyTicket(l,'far',{cost:charge(2*MiB),resident:charge(2*MiB)},0,1,()=>{}).publish();
  l.speculative=false;
  l.start(new Set());
  expect(l.speculative).toBe(true);
});

it('preserves cancellation reasons through the space watcher',()=>
  withStudy(async({l})=>{
    l.cancel(l.reserve({id:'row',cost:charge(24)}),'withdrawn');
    expect(l.rejected.at(-1).reason).toBe('withdrawn');
  }));

it('retries a carried fetch once if it fails after the newer view skipped it',()=>
  withStudy(async({s,rows})=>{
    const real=fetch;
    let resume,attempts=0;
    const gate=new Promise(resolve=>{resume=resolve;});
    vi.stubGlobal('fetch',async url=>{
      if(url.endsWith(rows[0].paint[192].hash)&&++attempts<=2){
        await gate;
        throw Error('late failure');
      }
      return real(url);
    });
    s.move(1600,10,1600);
    const old=s.filling;
    await vi.waitFor(()=>expect(attempts).toBe(1));
    s.move(1610,10,1600);
    await s.filling;
    expect(s.standby.get('cell0').published).toBe(false);
    resume();
    await old;
    await s.filling;
    expect(attempts).toBe(3);
    expect(s.standby.get('cell0').published).toBe(true);
    expect(s.standbyError).toBeUndefined();
  }));

it('keeps the common child and atlas through a change of priority and a slot reuse',()=>
  withStudy(async({s,l})=>{
    const move=async(x,n)=>{
      s.move(x,-400,1600);
      await vi.waitFor(()=>expect(s.finished).toBeTruthy());
      expect(s.live.size).toBe(n);
      expect(s.failures).toEqual([]);
    };
    await move(790,2);
    const child=l.held.get('strip/cell1'),pool=l.held.get('strip-atlas'),index=l.held.get('strip-index/800');
    await move(810,2);
    expect(l.held.get('strip/cell1')).toBe(child);
    await move(1200,1);
    expect(l.held.get('strip/cell1')).toBe(child);
    expect(s.live.get('cell1')).toBe(1);
    await move(1590,2);
    expect(s.live.get('cell2')).toBe(0);
    expect(l.held.get('strip-atlas')).toBe(pool);
    expect(l.held.get('strip-index/800')).toBe(index);
  }));

it('shows a far replacement before retiring the last visible sharp child',()=>
  withStudy(async({s,l})=>{
    s.move(400,-400,1600);
    await vi.waitFor(()=>expect(s.live.has('cell0')).toBe(true));
    await s.filling;
    const old=l.held.get('strip/cell0'),dispose=old.dispose;
    let covered=false;
    old.dispose=()=>{covered=s.standby.get('cell0')?.published===true;dispose();};
    s.move(400,10,1600);
    expect(s.live.has('cell0')).toBe(true);
    await vi.waitFor(()=>expect(s.finished).toBeTruthy());
    expect(covered).toBe(true);
    expect(s.live.size).toBe(0);
    expect(s.parents.get('cell0').visible).toBe(false);
    expect(l.held.has('strip-atlas')).toBe(false);
  }));

it('hands the only R16 slot to the new nearest child before waiting for its sibling',()=>
  withStudy(async({s,l})=>{
    l.retain(l.reserve({id:'near/r16',cost:charge(53*MiB)}));
    s.move(2390,10,1600);
    await vi.waitFor(()=>expect([...s.live.keys()]).toEqual(['cell2']));
    s.move(2410,10,1600);
    await vi.waitFor(()=>expect([...s.live.keys()]).toEqual(['cell3']));
    expect(s.standby.get('cell2')?.published).toBe(true);
    l.release('near/r16');
    await vi.waitFor(()=>expect(s.live.size).toBe(2));
  }));

it('only hands the shared index to Three for deletion on final disposal',()=>
  withStudy(async({s,scene})=>{
    s.move(790,-400,1600);
    await vi.waitFor(()=>expect(s.live.size).toBe(2));
    const [a,b]=scene.children.filter(c=>c.isGroup).map(c=>c.children[0].geometry);
    const index=a.index,removed=[];
    expect(index).toBeTruthy();
    expect(b.index).toBe(index);
    for(const g of [a,b])g.addEventListener('dispose',()=>removed.push(g.index));
    s.move(1200,-400,1600);
    await vi.waitFor(()=>expect(s.live.size).toBe(1));
    expect(removed).toEqual([null]);
    s.move(1200,100,1600);
    await vi.waitFor(()=>expect(s.live.size).toBe(0));
    expect(removed).toEqual([null,index]);
  }));

it('never treats the disposed City scene as backing for a Graphics rebuild', () =>
  withStudy(async ({s,camera}) => {
    expect(s.point(400,-400)).toEqual({x:400,z:-400});
    s.connect(new Scene(),'high',null,camera);
    expect(s.ready).toBeFalsy();
    expect(s.point(400,-400)).toBeUndefined();
    expect(s.height(400,-400)).toBeUndefined();
    expect(s.failures).toHaveLength(1);
  }));

it.each([false,true])('backs every visible leaf while switching from overview=%s',overview=>
  withStudy(async({s,l})=>{
    s.move(400,-400,overview);
    await vi.waitFor(()=>expect(s.finished).toBeTruthy());
    await s.filling;
    const holes=[];
    const release=l.release.bind(l);
    l.release=(...args)=>{
      const result=release(...args);
      for(let i=0;i<4;i++)if(s.parents.get('cell'+i).visible)holes.push([args[0],i]);
      return result;
    };
    s.move(400,-400,!overview);
    await vi.waitFor(()=>expect(s.finished).toBeTruthy());
    await s.filling;
    expect(s.failures).toEqual([]);
    expect(s.live.size).toBe(overview?1:36);
    expect(holes).toEqual([]);
    expect(s.peak.every(([,p])=>p.bytes<=98*MiB&&p.draws<=220)).toBe(true);
  }));

it.each(['reverse','pressure'])('keeps the overview visible through %s during replacement',scenario=>
  withStudy(async({s,l})=>{
    s.move(400,-400,true);
    await vi.waitFor(()=>expect(s.live.size).toBe(36));
    if(scenario==='pressure'){
      const remaining=220-l.total().draws;
      l.retain(l.reserve({id:'other',pinned:true,cost:charge(10,remaining)}));
    }
    const holes=[],release=l.release.bind(l);
    let reversed=false;
    l.release=(...args)=>{
      const result=release(...args);
      for(let i=0;i<4;i++)if(s.parents.get('cell'+i).visible)holes.push([args[0],i]);
      if(scenario==='reverse'&&!reversed&&args[0].startsWith('strip/')&&s.standby.size){
        reversed=true;
        queueMicrotask(()=>s.move(400,-400,true));
      }
      return result;
    };
    s.move(400,-400,false);
    await vi.waitFor(()=>expect(s.finished).toBeTruthy());
    await s.filling;
    expect(reversed).toBe(scenario==='reverse');
    expect(holes).toEqual([]);
    expect(s.live.size).toBe(reversed?36:1);
    expect(s.failures).toEqual([]);
    expect(s.handoverMisses??[]).toEqual([]);
  }));
