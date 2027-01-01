import { expect, it } from 'vitest';
import { sweepYard } from './rail-sweep';

it('unions the shoulders at a fork and spans the switch with a single long tie',()=>{
  const start=[0,0] as const;
  const faces:number[][][]=[];
  sweepYard({quad(a,b,c,d){faces.push([a,b,c,d]);}},
    [[start,[0,36]],[start,[4,24],[8,36]]],1.435,true);
  function sections(y:number,z:number){
    return faces.filter(([a,b])=>a[1]===y && a[2]<=z && b[2]>z).map(([a,b,c,d])=>{
      const f=(z-a[2])/(b[2]-a[2]);
      return [a[0]+(b[0]-a[0])*f,d[0]+(c[0]-d[0])*f];
    });
  }
  const ties=sections(-.035,12);
  expect(ties).toHaveLength(1);
  expect(ties[0][0]).toBeCloseTo(-1.22);
  expect(ties[0][1]).toBeGreaterThan(3.2);
  expect(sections(-.035,27)).toHaveLength(2);
  expect(sections(-.07,12)).toHaveLength(1);
  expect(sections(-.07,27)).toHaveLength(2);
  for(let s=.25;s<36;s+=.5)for(const height of [0,-.07]){
    const bands=sections(height,s).sort(([x],[y])=>x-y);
    for(let i=1;i<bands.length;i++)expect(bands[i][0]).toBeGreaterThanOrEqual(bands[i-1][1]-1e-6);
  }
});
