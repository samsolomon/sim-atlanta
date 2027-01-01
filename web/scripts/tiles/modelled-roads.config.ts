import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import candidate from './candidate.config';

// A study entry only. Even a dormant change under src invalidates every
// downtown transport bake. Fail closed if any integration point moves.
export default defineConfig(env=>{
  if (env.mode!=='camera-test' || process.env.CITY_STRIP_ROAD!=='1')
    throw Error('Modelled streets need a marked camera-test strip');
  const base=candidate(env);
  const path=process.env.PEACHTREE_STUDY;
  return {...base,define:{...base.define,__PEACHTREE__:path ? readFileSync(path,'utf8') : '{}'},plugins:[...base.plugins!,{
    name:'lenox-road-study', enforce:'pre',
    transform(code,id) {
      function edit(anchor:string, text:string) {
        if (code.split(anchor).length!==2) throw Error('Check road study anchor '+anchor);
        code=code.replace(anchor,text);
      }
      if (id.endsWith('/city/city.ts')) {
        edit('runs: stripBusRoads(),', "runs: stripBusRoads(quality==='high' && query.get('modelledRoads')==='1'),");
        // The normal strip floor is used without the optional Midtown join.
        edit("height: (x:number,z:number) => bridge.streetHeight.at(x,z,'ground'),",
          "height: (x:number,z:number,road) => bridge.streetHeight.at(x,z,'ground',throughRoad(road?.id)),");
        return "import {throughRoad} from '../../scripts/tiles/phipps-study';\n"+code;
      }
      if (id.endsWith('/city/tiles/ground-traffic.ts')) {
        // Camera experiment only. Keep a single car and clock through
        // each bore. One missing buried interval is a straight chord.
        edit('groundCorridors(join = false)', 'groundCorridors(join = false, bores = false)');
        edit('const roads = groundCorridors(join);', `const bores=tier==='high' &&
      new URLSearchParams(location.search).get('modelledRoads')==='1';
    const roads = groundCorridors(join, bores);`);
        edit('height(x:number,z:number) {', 'height(x:number,z:number,road) {');
        edit("strip.at(x,z,'ground')", "strip.at(x,z,'ground',throughRoad(road?.id))");
        // Surface signals at the junction cannot stop a car in a bore.
        edit('dividedJunctions(movements);', `if (bores) for (const course of movements) {
        if (course.signals && course.roads.some(r=>throughRoad(r.id))) course.signals=course.signals.filter(signal=>{
          const p=course.line.at(signal.s);
          return Math.hypot(p.x-2589,p.z+10882)>35;
        });
      }
      dividedJunctions(movements);`);
        edit('stripBusRoads():', 'stripBusRoads(bores=false):');
        edit("runs.push({ kind: 'ground', cls: part.kind, name: part.name, pts, direction });",
          "runs.push({ id:part.id, kind: 'ground', cls: part.kind, name: part.name, pts, direction });");
        for (const indent of ['    ','  ']) {
          const loop='\n'+indent+'for (const part of archive.roads) {';
          edit(loop,loop.replace('archive.roads','studyParts(archive.roads,bores)'));
        }
        return "import {studyParts,throughRoad} from '../../../scripts/tiles/phipps-study';\n"+code;
      }
      if (id.endsWith('/city/tiles/street-height.ts')) {
        edit('return this.generation;', 'return this.generation+rampRevision;');
        edit("surface: 'ground' | { deck: string } | undefined)", "surface: 'ground' | { deck: string } | undefined, lower=false)");
        const anchor='const last = this.last;';
        edit(anchor,`if (lower && x>2450 && x<2750 && z> -11050 && z< -10700) {
          const leaf=this.source.railAreas.get('0/41/26');
          const ramps=leaf && activeRamps.get(leaf);
          if (ramps) {
            const y=leaf.groundAt(x,z);
            if (y!=null) return y-approachDrop(ramps,x,z);
          }
        }
        `+anchor);
        return "import {activeRamps,approachDrop,rampRevision} from '../../../scripts/tiles/peachtree-study';\n"+code;
      }
      if (id.endsWith('/city/tiles/strip-road.ts')) {
        // Both initial upload and context restore read a fresh colour copy.
        edit('function read(spec: RoadPacket, data: ArrayBuffer)', 'function read(spec: RoadPacket, data: ArrayBuffer, study=false)');
        edit('lanes(color,aStyle,aBase);','if (study) asphaltDecks(color);\n  lanes(color,aStyle,aBase);');
        edit('readonly mesh: Mesh;', 'readonly mesh: Mesh; private studyDecks=false;');
        edit('const fields = read(spec,data);', `this.studyDecks=tier==='high' &&
          new URLSearchParams(location.search).get('modelledRoads')==='1';
        const fields = read(spec,data,this.studyDecks);`);
        edit('read(this.spec,data);','read(this.spec,data,this.studyDecks);');
        return "import { asphaltDecks } from '../../../scripts/tiles/modelled-roads';\n"+code;
      }
      if (id.endsWith('/city/tiles/bridge.ts')) {
        edit('const mask = approachMask', 'let mask = approachMask');
        edit('this.way?.approachDetail(mask,',`// Roads keep their markings while the two leaves are resident, even when Gold retires.
        if (this.runtime.selection.tier==='high' &&
          this.runtime.railAreas.has('0/41/27') && this.runtime.railAreas.has('0/42/27') && new URLSearchParams(location.search).get('modelledRoads')==='1')
          // High has no freight-cell suffix. Include dusk in the detail
          // key so a stationary accelerated clock cannot keep noon colours.
          mask |= 16 | (Math.round(this.night.value*8)<<5);
        this.way?.approachDetail(mask,`);
        edit('this.runtime.railAreas.size ? [x,z] : undefined);',
          'this.runtime.railAreas.size ? [x,z] : undefined, this.runtime.detail, Math.round(this.night.value*8)/8);');
        const hook='railDetail(x: number, z: number, distance: number) {';
        edit(hook,'private peachtreeStudy=new PeachtreeStudy();\n  '+hook+
          '\n    this.peachtreeStudy.update(this.runtime,this.way?.mesh,Math.round(this.night.value*8)/8,this.runtime.nearDay);');
        edit('this.way?.releaseApproach();','this.peachtreeStudy.clear(); this.way?.releaseApproach();');
        edit('this.runtime.dispose();','this.peachtreeStudy.clear(); this.runtime.dispose();');
        return "import { PeachtreeStudy } from '../../../scripts/tiles/peachtree-study';\n"+code;
      }
      if (!id.endsWith('/city/tiles/north-way.ts')) return;
      // Reuse the approach admission, typed arrays, material, draw, swaps
      // and disposal. A triangle needs three vertices vs two for a quad pair.
      edit('eye?: [number,number]) {','eye?: [number,number], group?, night=0) {');
      edit('function restoreFar() {', `let restoreSheets;
      function restoreFar() {
        restoreSheets?.();
        restoreSheets=undefined;`);
      edit('2*(21*size+Index.BYTES_PER_ELEMENT*length)', '2*(21*size+Index.BYTES_PER_ELEMENT*length)+savedBytes');
      edit('const triangles = record.vertices/2;', `
        let roadTriangles = 0;
        const sheet=key=>group.getObjectByName(key).material.map;
        if (high && painted && (mask&16)) drawLenoxRoads(ground,()=>roadTriangles++);
        const savedBytes=roadTriangles ? cropBytes(sheet('0/42/27').image.width,sheet('0/41/27').image.width) : 0;
        const triangles = record.vertices/2 + roadTriangles;`);
      edit('vertices + triangles*2;', 'vertices + triangles*2 + roadTriangles;');
      edit('for (; vertices<size; vertices+=4)', 'for (; vertices<size-roadTriangles*3; vertices+=4)');
      const suffix='indices.set(far.indices.subarray(northCount,far.count),count);';
      edit(suffix,`if (roadTriangles) {
        const lhs=sheet('0/41/27'), rhs=sheet('0/42/27');
        const west=roadSheet(lhs.image,night,true), east=roadSheet(rhs.image,night);
        const upload=()=>{lhs.needsUpdate=true; rhs.needsUpdate=true;};
        restoreSheets=()=>{west.restore(); east.restore(); upload();};
        appendRoads(ground,positions,normals,colours,indices,vertices,count,
          (rgb,p)=>(p[0]<3000 ? west : east).tint(rgb,p),
          ring=>{west.cover(ring); east.cover(ring);});
        upload();
        vertices+=roadTriangles*3;
        count+=roadTriangles*3;
      }
      `+suffix);
      return "import {drawLenoxRoads, appendRoads, roadSheet, cropBytes} from '../../../scripts/tiles/modelled-roads';\n"+code;
    },
  }]};
});
