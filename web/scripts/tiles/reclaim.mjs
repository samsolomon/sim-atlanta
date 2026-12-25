import {BufferAttribute} from 'three';

// WebGL reserves the all-ones index for primitive restart.
export function upperIndex(values) {
  return values.every(i => i < 65535) ? new Uint16Array(values) : new Uint32Array(values);
}

function bytes(g) {
  return [g.index, ...Object.values(g.attributes)].reduce((n,a) => n + a.array.byteLength, 0);
}

// Each unbatched placeholder owns packed arrays. Ground and skirts precede
// generic masses, landmarks and decks follow. Keep the same vertex order,
// bounds, normals and colours so far-mode clipping and culling stay identical.
export function retireCover(entry, low) {
  const {built,mesh}=entry, g=built.geometry;
  if(entry.batch || entry.state==='full' || mesh.geometry!==g || built.genericEnd==null) return;
  if(!low && entry.state!=='hidden') return;
  const start=built.groundEnd, end=low ? built.genericEnd : start;
  const indices=g.index.array.subarray(start,end);
  let first=Infinity,last=-1;
  for(const i of indices){ first=Math.min(first,i); last=Math.max(last,i); }
  const before=bytes(g),removedTriangles=(g.index.count-indices.length)/3;
  // Remove GPU buffers before allocating a CPU replacement no larger than
  // the freed upload allowance. Never use subarrays for retained storage.
  g.dispose();
  const next=indices.slice();
  for(let i=0;i<next.length;i++) next[i]-=first;
  g.setIndex(new BufferAttribute(next,1));
  for(const [name,a] of Object.entries(g.attributes)){
    const n=a.itemSize;
    g.setAttribute(name,new BufferAttribute(a.array.slice(first*n,(last+1)*n),n,a.normalized));
  }
  built.skirtEnd=built.groundEnd=0;
  built.massEnd=built.genericEnd=next.length;
  entry.range=[0,entry.state==='far'?next.length:0];
  g.setDrawRange(...entry.range);
  return {before,after:bytes(g),removedTriangles};
}

export function retirement(ledger) {
  const retired=new Map();
  function update(host,entries,low) {
    const shared=ledger.held.get('shared');
    if(!host || !shared) return;
    const mounted=host.mounted();
    for(const {id,pinned} of host.boards){
      if(!pinned || id==='downtown' || retired.has(id) || !mounted.has(id)) continue;
      const entry=entries.get(id);
      if(!entry || entry.mesh.userData.fading) continue;
      const result=retireCover(entry,low);
      if(!result) continue;
      // Match coverage.node.ts separateBytes: one CPU and one GPU copy.
      // Low needs triangle headroom too. Credit only deleted indices.
      // Keep the original High triangle and both draw allowances.
      shared.cost.bytes-=2*(result.before-result.after);
      if(low)shared.cost.triangles-=result.removedTriangles;
      retired.set(id,result);
    }
  }
  return {retired,update};
}

// Adjacent skyline faces can repeat a vertex. Bound the search to the last
// two quads and weld only exact matches across all nine components.
function compactSkyline({p,n,c,idx}){
  const remap=new Uint32Array(p.length/3);
  let count=0;
  function matches(i,j){
    for(let k=0;k<3;k++){
      const a=3*i+k,b=3*j+k;
      if(!Object.is(p[a],p[b])||n[a]!==n[b]||c[a]!==c[b])return false;
    }
    return true;
  }
  for(let i=0;i<remap.length;i++){
    let j=count-1;
    while(j>=0 && count-j<=8 && !matches(i,j))j--;
    if(j<0 || count-j>8){
      j=count++;
      for(let k=0;k<3;k++){
        p[3*j+k]=p[3*i+k];
        n[3*j+k]=n[3*i+k];
        c[3*j+k]=c[3*i+k];
      }
    }
    remap[i]=j;
  }
  p.length=n.length=c.length=3*count;
  return {p:new Float32Array(p),n:new Int8Array(n),c:new Uint8Array(c),
    idx:upperIndex(idx.map(i=>remap[i]))};
}

// Pinned upper levels live for the same tab lifetime. Charge terrain once
// when all three arrays match. The unshared decode reservation still applies.
export function decodeUpper({relief,colors,indices,skyline},levels){
  const decoded={relief:new Float32Array(relief),colors:new Uint8Array(colors),
    indices:upperIndex(indices),skyline:compactSkyline(skyline)};
  const same=(a,b)=>a.length===b.length && a.every((x,i)=>Object.is(x,b[i]));
  const terrain=['relief','colors','indices'];
  const prior=levels.find(level=>terrain.every(key=>same(level[key],decoded[key])));
  if(prior)for(const key of terrain)decoded[key]=prior[key];
  const bytes=Object.values(decoded.skyline).reduce((n,a)=>n+a.byteLength,0)
    +(prior?0:terrain.reduce((n,k)=>n+decoded[k].byteLength,0));
  return {decoded,bytes};
}
