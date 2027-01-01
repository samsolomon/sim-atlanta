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

it('installs the initial S1 exception in the real east-far busy gate', async () => {
  const {mkdtempSync,rmSync,writeFileSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const {vi}=await import('vitest');
  const dir=mkdtempSync(join(tmpdir(),'strip-preview-'));
  try {
    vi.stubEnv('I285_TILES',dir);
    vi.stubEnv('I285_STRIP',dir);
    writeFileSync(join(dir,'strip.json'),'{}');
    writeFileSync(join(dir,'look.json'),'{"coverage":{"separateBytes":1,"separateDraws":1}}');
    const config=(await import('./strip.config')).default({command:'serve',mode:'test'});
    const plugin=config.plugins.find(p=>p.name==='strip-study');
    const camera=(await import('./strip.config')).default({command:'build',mode:'camera-test'});
    const city='/src/city/city.ts';
    const app=readFileSync(new URL('../..'+city,import.meta.url),'utf8');
    expect(camera.plugins.find(p=>p.name==='strip-study').transform(app,city)).toContain('simulatedFix');
    const id='/src/city/east-far.ts';
    const source=readFileSync(new URL('../..'+id,import.meta.url),'utf8');
    const output=plugin.transform(source,id);
    // Candidate uses the timing hooks directly. The comparison runs them
    // after replacing the held entry and adding its sharp map.
    const {stripTiming}=await import('./timing');
    const timing=stripTiming();
    expect(timing.transform(source,id).match(/far-published/g)).toHaveLength(2);
    const study=(await import('./strip.config')).default({command:'build',mode:'production'});
    const comparison=study.plugins.find(p=>p.name==='tile-comparison').transform(source,id);
    expect(comparison).toContain("!(id === 'r16' && (preparing || waitR16))) ?? wanted.find");
    expect(comparison).toContain('deck?: typeof onFarDeck, scale?:number) {');
    expect(comparison).toContain('groundMap(farRoads(city, deck), quality, undefined, scale ?? pixels)');
    expect(comparison).toContain('farMap(city, o.quality, row, farRailRuns(city), day)');
    expect(comparison).toContain('farMap(city, o.quality, row, rail, day, pixels, viaduct?.onFarDeck)');
    expect(comparison).toContain('farMap(city,o.quality,row,rail,day,undefined,viaduct?.onFarDeck,1.5).texture');
    expect(timing.transform(plugin.transform(comparison,id),id).match(/far-published/g)).toHaveLength(2);
    expect(output.replace(/\s+/g,' ')).toContain('const opening = (window as any).strip?.takeOpening(row); if (view.busy && !early && !opening) return;');
    expect(output).not.toContain('if (view.busy && !early) return;');
  } finally {
    vi.unstubAllEnvs();
    rmSync(dir,{recursive:true,force:true});
  }
});
