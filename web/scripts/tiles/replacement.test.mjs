import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {joinedEdges} from './joins.mjs';
import {bindCrowns,foliage,shade} from './crowns.mjs';
import {replacement} from './replacement';

it('matches the checked experimental anchors',()=>{
  for(const f of ['city/city','city/placeholder','city/square-mosaic','square-board/sections']){
    const id='/src/'+f+'.ts';
    let code=readFileSync(new URL('../..'+id,import.meta.url),'utf8');
    expect(replacement(id,(a,b)=>{
      expect(code.split(a),a).toHaveLength(2);
      code=code.replace(a,b);
    })).toBeTruthy();
  }
});

it('rejects a single mismatched join height',()=>{
  const source=id=>{
    const west=id==='r16';
    return {meta:{bounds:{minX:west?-5:0,maxX:west?0:5,minZ:0,maxZ:5},stepM:5,cols:2},
      ground:west?[0,0,0,1]:[0,0,0,0],context:{buildings:[]}};
  };
  expect(()=>joinedEdges(source)).toThrow('Mismatched edge');
});

it('applies the latest seasonal blend at publication and on a held row',()=>{
  const part={attributes:{color:{array:new Uint8Array(117).fill(100)},position:{count:39}},userData:{crowns:[[0,39]]}};
  const g={attributes:{color:{array:new Uint8Array(117)}},userData:{}};
  const green=[];
  for(const day of [135,155,175]){
    foliage(day);
    bindCrowns(g,[part],0);
    const c=g.attributes.color.array;
    green.push(c[1]);
    expect(c[91]).toBe(100);
    const old=c.slice();
    shade(g,1);
    shade(g,0);
    expect(c).toEqual(old);
  }
  expect(green[0]).toBeLessThan(green[1]);
  expect(green[1]).toBeLessThan(green[2]);
  foliage(344);
  shade(g,0);
  expect(g.attributes.color.array[1]).toBeLessThan(green[0]);
});

it('carries the spring, autumn and winter endpoints and midpoint into an already drawn crown',()=>{
  const part={attributes:{color:{array:new Uint8Array(117).fill(100)},position:{count:39}},userData:{crowns:[[0,39]]}};
  const g={attributes:{color:{array:new Uint8Array(117)}},userData:{}};
  bindCrowns(g,[part],0);
  for(const [days,expected] of [
    [[75,97,119],[63,88,113]],[[250,270,290],[140,120,100]],[[308,326.5,345],[100,75,50]],
  ]){
    const green=days.map(day=>{
      foliage(day);
      shade(g,0);
      return g.attributes.color.array[1];
    });
    expect(green).toEqual(expected);
  }
});
