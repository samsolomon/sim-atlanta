// An unchanged selection can already be complete, or still be in flight.
export function stopDelay(requested,stopped,finished){
  return finished==null?null:Math.max(0,finished-Math.max(requested,stopped));
}
