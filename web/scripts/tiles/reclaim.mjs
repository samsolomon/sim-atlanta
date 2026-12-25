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
  const before=bytes(g);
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
  return {before,after:bytes(g)};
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
      // Retain the original conservative triangle and draw allowances.
      shared.cost.bytes-=2*(result.before-result.after);
      retired.set(id,result);
    }
  }
  return {retired,update};
}
