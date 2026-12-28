import assert from 'node:assert/strict';

export function checkReturn(tier, events, actual, leg) {
  const s1 = events.slice(leg.eventStart).find(e=>e.id==='near/east-s1');
  assert(s1 && (tier==='high' || s1.s2),'S1 admission on reverse');
  assert(actual.slice(leg.validationStart).some(a=>a.id==='east-s1'),'S1 validation on reverse');
  assert(leg.mounted,'S1 mount on reverse');
  assert(!leg.pending && Math.abs(leg.target.x-2000)<1 && Math.abs(leg.target.z+6900)<1,
    'camera did not return to the strip');
}
