import {expect,it} from 'vitest';
import {placePiers} from '../../../src/terrain/piers';
import {DECK_LIFT,type TransportRun} from '../../../src/terrain/transport-data';
import {columnFaults,type Column} from './columns';

// A straight 60 m deck at 300 m over flat clear ground.
const pts:[number,number][]=[[0,0],[60,0]];
const run={cls:'motorway',kind:'bridge',pts} as unknown as TransportRun;
const kit=(under:number):Column[]=>placePiers({
  decks:[{run,deckAt:()=>300+DECK_LIFT,depthM:.95,widthM:11,span:40}],ground:()=>300-under,clear:()=>true,
}).map(p=>({x:p.x,z:p.z,dx:1,dz:0}));
const faults=(columns:Column[],under:number)=>columnFaults([{run:'nb',pts,deckNavd88M:[300,300]}],columns,[],()=>300-under);

it('asks for a column wherever the kit would stand one, down to its lowest clearance',()=>{
  // 3.50 m below the survey level leaves 2.67 m under the deck, and the kit needs 2.5.
  for(const under of [3.5,3.35,6]){
    expect(kit(under).length,String(under)).toBeGreaterThan(0);
    expect(faults(kit(under),under),String(under)).toEqual([]);
    expect(faults([],under),String(under)).toHaveLength(1);
  }
  // Lower than that the kit stands none, and none is missed.
  for(const under of [3.3,2]){
    expect(kit(under)).toHaveLength(0);
    expect(faults([],under)).toEqual([]);
  }
});
