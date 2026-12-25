import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {it,expect} from 'vitest';
import {applyLids} from '../../../src/terrain/lids';
import {applyRampDecks} from '../../../src/terrain/ramp-decks';
import {capitolTunnelGround} from '../../../src/terrain/capitol-tunnel';
import {southConnectorTransport} from '../../../src/square-board/south-connector-decks';
import {GroundGrid} from '../../../src/terrain/grid';
import {buildRoadStudy} from './adapter';
import {ownerSnapshot,ownersShipped} from '../../../src/terrain/connector-corridor';

it('compares fresh Connector and I-20 meshes, paint operations and pier matrices',async()=>{
  const path=process.env.ROAD_PARITY!;
  expect(ownersShipped).toBe(true);
  const results: Record<string,string>={};
  const digest=(input:string|Buffer)=>createHash('sha256').update(input).digest('hex');
  const log=globalThis as {__wallRuns?: unknown[]};
  results.owners=digest(JSON.stringify(ownerSnapshot()));
  for(const tier of ['low','high'] as const) for(const downtown of [true,false]){
    const name=tier+' '+(downtown?'Connector':'I-20');
    const paint=createHash('sha256'), mesh=createHash('sha256');
    const dir='public/data/scene/'+(downtown?'downtown':'square-board/south-band')+'/';
    const json=(name:string)=>JSON.parse(readFileSync(dir+name,'utf8'));
    const manifest=json('ground.json');
    const bytes=Uint8Array.from(readFileSync(dir+'ground.i16')).buffer;
    const grid=new GroundGrid(manifest,downtown?bytes:capitolTunnelGround(manifest,bytes));
    const city=downtown?applyLids(applyRampDecks(json('vignette.json'))):southConnectorTransport(json('context.json'));
    log.__wallRuns=[];
    const study=buildRoadStudy(city,grid,tier);
    try {
      const ctx=new Proxy({} as CanvasRenderingContext2D,{
        get:(_,k)=>(...args:unknown[])=>{paint.update(JSON.stringify([k,args]));},
        set:(_,k,v)=>{paint.update(JSON.stringify([k,v]));return true;},
      });
      study.paint(ctx,tier==='low'?1:.5);
      await expect.poll(()=>study.piers.mesh.count,{timeout:10000}).toBeGreaterThan(1);
      results[name+' supports']=digest(Buffer.from(study.piers.mesh.instanceMatrix.array.buffer));
      expect(study.transport.group.children.length).toBeGreaterThan(0);
      for(const child of study.transport.group.children) {
        const g=(child as import('three').Mesh).geometry;
        mesh.update(child.name);
        for(const attr of Object.values(g.attributes))mesh.update(Buffer.from(attr.array.buffer));
        if(g.index)mesh.update(Buffer.from(g.index.array.buffer));
      }
      expect(log.__wallRuns.length).toBeGreaterThan(0);
      results[name+' walls']=digest(JSON.stringify(log.__wallRuns));
      results[name+' paint']=paint.digest('hex');
      results[name+' mesh']=mesh.digest('hex');
      console.log(name,log.__wallRuns.length,'wall runs');
    } finally {study.dispose();}
  }
  const result=JSON.stringify(results,null,2);
  if(process.env.ROAD_CONTROL==='1')writeFileSync(path,result);
  else expect(result).toBe(readFileSync(path,'utf8'));
});
