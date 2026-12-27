// Offline arithmetic only. Pass the optional directory of archived selection
// events to replay the construction peaks without touching the City streamer.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const [, ,file,archive]=process.argv;
const samples=readFileSync(file,'utf8').trim().split('\n').map(s=>JSON.parse(s));
const fields=['bytes','triangles','draws'];
const total=rows=>Object.fromEntries(fields.map(k=>[k,rows.reduce((n,r)=>n+r[k],0)]));
const peak=(rows,key)=>Math.max(...rows.map(r=>r[key]));
for(const tier of ['low','high']){
  const parts=[];
  for(const site of ['stack','afc']){
    const sample=mode=>{
      const rows=samples.filter(r=>r.tier===tier&&r.mode===mode&&r.site===site);
      assert.equal(rows.length,1);
      return rows[0];
    };
    const {ledger,frames,heap}=sample('packed');
    assert.ok(ledger.supports.triangles>0);
    assert.equal(frames.length,site==='afc'?6:2);
    const legacy=sample('legacy'),source=sample('source');
    for(const key of ['programs','textures','draws'])
      assert.equal(peak(frames,key),peak(legacy.frames,key));
    assert.equal(ledger.roads.triangles,source.ledger.roads.triangles);
    assert.ok(ledger.roads.bytes<source.ledger.roads.bytes);
    parts.push(...Object.values(ledger));
    console.log(tier,site,JSON.stringify({ledger,heap,legacyHeap:legacy.heap,
      sourceRoadBytes:source.ledger.roads.bytes,legacyGround:legacy.ledger.ground,
      render:Object.fromEntries(['triangles','draws','programs','textures'].map(k=>[k,peak(frames,k)]))}));
  }
  const cost=total(parts);
  console.log(tier,'resident',JSON.stringify(cost));
  if(!archive)continue;
  const events=JSON.parse(readFileSync(join(archive,tier+'-south-peak.json'),'utf8'));
  const held=events.filter(([, ,next,owners])=>[next,...owners].includes('near/r16'));
  assert.ok(held.length);
  const overlap=held.filter(([, ,next,owners])=>[next,...owners].includes('east-s1'));
  const caps=tier==='low'?[98*2**20,1500000,220]:[208*2**20,5500000,220];
  for(const [label,group] of [['R16',held],['R16+S1',overlap]]){
    if(!group.length){console.log(tier,label,'absent');continue;}
    const prices=group.map(([,price])=>total([price,cost]));
    console.log(tier,label,group.length,JSON.stringify(fields.map((key,i)=>{
      const max=peak(prices,key);
      return {key,max,spare:caps[i]-max};
    })));
  }
}
