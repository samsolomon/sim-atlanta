import { describe, it, expect } from 'vitest';
import { decode, footprint } from './detail.mjs';
import { expand } from './geometry.mjs';
import { farRow, farWindows, mergeRows } from '../../src/city/east-far';

describe('painted tile facades',()=>{
  for(const [name,x,h,style] of [['tower',480,200,19],['house',2400,6,17],['edge',1800,12,19]]){
    it(name+' keeps its four corners and wall pattern',()=>{
      const vertices=[[x-4,h,0],[x-4,h,6],[x+4,h,6],[x+4,h,0]];
      const tris=[0,1,2,0,2,3];
      const corners=footprint(vertices,tris);
      expect(corners).toHaveLength(4);
      expect(corners).toEqual(footprint(vertices,[1,2,0,2,3,0]));
      const bounds={minX:x-20,maxX:x+20,minZ:-20,maxZ:20};
      const data={area:{id:'east-s6',ox:x,oz:0,bounds,bottomY:-10,ground:{step:40,cols:2,rows:2}},
        ground:Int16Array.of(0,0,0,0),ringN:Uint8Array.of(4),y:Int16Array.of(0,h*10),
        xz:Int16Array.of(-40,0,-40,60,40,60,40,0),roof:Uint8Array.from(tris)};
      const paint=Uint8Array.of(121,90,83,92,81,70);
      const part=farRow(data,paint,bounds).masses;
      const draw=mergeRows([part]);
      farWindows(draw,[part]);
      expect([...draw.attributes.aStyle.array.slice(0,20)]).toEqual([...Array(16).fill(style),...Array(4).fill(-1)]);
      expect([...draw.attributes.color.array.slice(0,3)]).toEqual([...paint.slice(0,3)]);
      expect([...draw.attributes.color.array.slice(48,51)]).toEqual([...paint.slice(3)]);
      const source={buildings:[[vertices,0,Array.from(paint),tris]],roofs:[[vertices,[92,81,70],1.5]],trees:[[x,0,12,10,3,1]]};
      for(const packet of [{schema:1,mode:'compact',source},{schema:1,mode:'hot',mesh:expand(source)}]){
        const actual=decode(JSON.parse(JSON.stringify(packet)));
        const [count,indices]=actual.ranges;
        expect(count).toBe(part.userData.buildingEnd);
        expect(indices).toBe(30);
        for(const [attribute,array] of [['position',actual.p],['normal',actual.n],['color',actual.c]]){
          expect([...array.slice(0,count*3)]).toEqual([...part.attributes[attribute].array.slice(0,count*3)]);
        }
        expect([...actual.idx.slice(0,indices)]).toEqual([...part.index.array.slice(0,indices)]);
        expect(actual.idx.length).toBe(indices+3*(4+13));
      }
    });
  }
});

import { bindCrowns,shade } from './crowns.mjs';

it('shades the lower crown outwards and restores day without repainting roofs',()=>{
  const mesh=expand({roofs:[],trees:[[10,0,20,10,4,2]]});
  expect(mesh.idx).toHaveLength(39);
  expect(mesh.n[1]).toBeGreaterThan(0);
  expect(mesh.n[10]).toBeLessThan(0);
  const part={attributes:{color:{array:Uint8Array.of(40,40,40,60,80,100)},position:{count:2}},
    userData:{crowns:[[1,2]]}};
  const g={attributes:{color:{array:Uint8Array.from([...part.attributes.color.array,...part.attributes.color.array])}},userData:{}};
  const original=g.attributes.color.array.slice();
  bindCrowns(g,[part,part],1);
  expect([...g.attributes.color.array]).toEqual([40,40,40,100,134,167,40,40,40,100,134,167]);
  shade(g,.5);
  shade(g,0);
  expect(g.attributes.color.array).toEqual(original);
});

it('lifts only the ten crown faces of each tree and keeps the existing trunk shade',()=>{
  const day=new Uint8Array(234).fill(60);
  const part={attributes:{color:{array:day},position:{count:78}},userData:{crowns:[[0,78]]}};
  const g={attributes:{color:{array:day.slice()}},userData:{}};
  bindCrowns(g,[part],1);
  for(let i=0;i<234;i++)expect(g.attributes.color.array[i]).toBe(i%117<90?100:22);
  shade(g,0);
  expect(g.attributes.color.array).toEqual(day);
});
