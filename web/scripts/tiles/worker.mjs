import {decode} from './detail.mjs';
self.onmessage=async ({data})=>{
  try {
    const {hash,bytes}=data;
    if(!/^[a-f0-9]{64}$/.test(hash))throw Error('Bad packet hash');
    const res=await fetch('/tiles/'+hash,{redirect:'error'});
    if(!res.ok)throw Error(res.statusText);
    const raw=await res.arrayBuffer();
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',raw));
    if(raw.byteLength!==bytes || Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')!==hash)
      throw Error('Packet mismatch');
    const payload=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
    const mesh=decode(payload);
    self.postMessage(mesh,Object.values(mesh).map(a=>a.buffer));
  } catch(e) { self.postMessage({error:String(e)}); }
};
