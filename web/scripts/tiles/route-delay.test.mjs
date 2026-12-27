import {it,expect} from 'vitest';
import {stopDelay} from './route-delay.mjs';

it('does not charge a previous publication to a same-selection stop',()=>{
  expect(stopDelay(1100,1000,1040)).toBe(0);
  expect(stopDelay(1100,1000,null)).toBeNull();
  expect(stopDelay(1100,1000,1130)).toBe(30);
  expect(stopDelay(1100,1110,1130)).toBe(20);
});
