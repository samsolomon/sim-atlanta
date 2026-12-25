// Only the comparison build installs this on its own selection ledger.
// Wake the suspended slot, not a fresh selection. The move that supersedes
// it cancels the waiter synchronously, before the old generation can resume.
export function handoff(ledger){
  const row='near/r16';
  const present=()=>ledger.held.has(row)||[...ledger.pending].some(t=>t.id===row);
  let wake, north=false, yielding=false;
  for(const name of ['release','cancel','retain']){
    const original=ledger[name].bind(ledger);
    ledger[name]=(...args)=>{
      const result=original(...args);
      wake?.();
      return result;
    };
  }
  return {
    present,
    move(z,join){
      wake?.(true);
      // Require 20 m into the strip to change priority. Restore the
      // original row as soon as the camera comes back onto its footprint.
      north=z<=join-20||(north&&z<join);
      if(!north)yielding=false;
    },
    request(blocked){
      if(north&&blocked)yielding=true;
    },
    get yielding(){return yielding;},
    wait(id,stopped){
      return new Promise(resolve=>{
        let timer;
        const overlap=present();
        wake=(cancel=false)=>{
          if(!cancel&&(overlap?present():!ledger.retryable(id)))return;
          clearTimeout(timer);
          wake=undefined;
          resolve(!cancel);
        };
        // A mounted row can leave much later. Keep a single continuation
        // until release or the next move. Other tickets retain their deadline.
        if(!overlap)timer=setTimeout(()=>wake?.(true),Math.max(0,stopped+3000-performance.now()));
        wake();
      });
    }
  };
}

export function omitted(ledger,items){
  for(const {request} of items)ledger.rejected.push({
    id:request.id,reason:'overlap',bytes:request.cost.bytes,generation:ledger.generation
  });
  return items.length;
}
