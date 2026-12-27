// node overlap-check.mjs LOW_DIR HIGH_DIR ARCHIVE > ledger.json
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {assertCoverage} from './overlap-page.mjs';

const [, ,low,high,archive]=process.argv;
const read=(dir,file)=>JSON.parse(readFileSync(join(dir,file+'.json')));
const fields=['bytes','triangles','draws'];
const peak=(rows,get)=>Math.max(...rows.map(get));
const maxima=rows=>fields.map(k=>peak(rows,r=>r[k]));
const phases=['s1','s1-detail','construct','north-540','north-800','north-1600','north-2200',
  'junction','junction-detail','junction-batch','inside','inside-detail','back','reverse','readmit'];
const ledger={};
for(const [tier,dir] of Object.entries({low,high})){
  const limits=tier==='low'?[98*2**20,1500000,220]:[208*2**20,5500000,220];
  const rows=read(archive,tier+'-south-peak').filter(([, ,next,held])=>[next,...held].includes('near/r16'));
  const base=maxima(rows.map(([,cost])=>cost));
  const {build,prices}=read(dir,'s1');
  const study=ledger[tier]={build,limits,prices,archive:{events:rows.length,base,
    hypothetical:prices.map(p=>fields.map((k,i)=>base[i]+p[k]))},phases:{}};
  for(const name of phases){
    const d=read(dir,name),f=d.frames,last=f.at(-1);
    assert.deepEqual(d.limits,limits);
    assert.equal(d.build,build);
    assertCoverage(d);
    assert(d.arrived&&d.result&&!d.pending&&!d.failures.length&&!d.armed.length,name);
    const all=[...f,...d.events];
    const reserve=list=>maxima(list.map(r=>r.total)).map((n,i)=>limits[i]-n);
    assert(reserve(all).every(v=>v>=0),name);
    assert(all.every(r=>!r.owners.some(k=>k.endsWith('near/r16'))||!r.owners.some(k=>k.endsWith('ga400'))));
    const construction=d.events.filter(e=>e.name==='near/r16'&&e.key==='reserve');
    if(name==='construct'||name==='back'){
      const accepted=construction.find(e=>e.ok);
      assert.equal(accepted.request.bytes,(tier==='low'?53:118)*2**20);
      assert.equal(accepted.request.triangles,tier==='low'?800000:1600000);
      assert.equal(accepted.request.draws,110);
      assert.equal(accepted.s1,'far');
      assert(f.some(r=>r.owners.includes('+near/r16')));
      if(name==='construct')assert(construction.some(e=>!e.ok&&e.s1==='near'));
    }
    const max=k=>peak(f,r=>r[k]);
    study.phases[name]={
      target:d.target,frames:f.length,peakBare:d.peakBare,settled:d.total,
      frameSpare:reserve(f),eventAndFrameSpare:reserve(all),
      render:[last.triangles,last.draws,last.programs,last.textures],
      maxRender:['triangles','draws','programs','textures'].map(max),
      geometry:Math.max(d.geometry,...d.collections.map(c=>c.geometry)),
      rawHeap:max('heap'),gcPeak:Math.max(d.afterGC,...d.collections.map(c=>c.bytes)),afterGC:d.afterGC,
      gcWindows:d.collections.map(c=>Math.round(c.end-c.t)),maxGap:Math.round(max('gap')),
      over50:f.filter(r=>r.gap>50).length,
      road:[last.decoded,last.uploaded],cover:[max('cover'),max('coverUploaded')],
      simultaneous:peak(f,r=>r.cover+r.coverUploaded+r.decoded+r.uploaded),
      fullR16Extra:d.fullR16Extra,detailExtra:d.detailExtra,construction,
    };
  }
  const p=study.phases;
  for(const row of Object.values(p)){
    assert(row.maxRender[2]<=98);
    assert(row.gcPeak<=(tier==='low'?400:460)*2**20);
    if(tier==='low')assert(row.geometry<=210*2**20&&row.afterGC<=370*2**20);
  }
  for(const name of ['s1-detail','junction-detail','junction-batch','inside-detail','readmit']){
    const before=p[name==='readmit'?'reverse':name.split('-')[0]],after=p[name];
    assert.deepEqual(after.render.slice(2),before.render.slice(2));
    assert(after.road[1]>0&&after.road[0]*2===prices[0].bytes);
    const price=prices[name==='s1-detail'||name==='junction-detail'?0:1];
    for(const key of fields)assert.equal(after.settled[key]-before.settled[key],price[key]);
    assert.equal(after.render[1]-before.render[1],price.draws);
    assert.equal(after.render[0]-before.render[0],price.triangles);
  }
}
console.log(JSON.stringify(ledger,null,2));
