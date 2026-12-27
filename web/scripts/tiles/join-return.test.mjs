import assert from 'node:assert/strict';
import { test } from 'vitest';
import { checkReturn } from './join-return.mjs';

test('an outbound S1 validation and an accepted return charge cannot hide a refused return',()=>{
  const events = Array(2).fill({id:'near/east-s1',s2:true});
  const actual = [{id:'east-s1'},{id:'east-s2'}];
  const leg = {eventStart:1,validationStart:2,mounted:false,pending:false,target:{x:2000,z:-6900}};
  const check = () => checkReturn('low',events,actual,leg);
  assert.throws(check,/validation on reverse/);
  actual.push({id:'east-s1'});
  assert.throws(check,/mount on reverse/);
  leg.mounted = true;
  leg.target.z = -6400;
  assert.throws(check,/camera did not return/);
  leg.target.z = -6900;
  check();
});
