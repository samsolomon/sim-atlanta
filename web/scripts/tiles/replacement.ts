/** Only the isolated Vite build reaches these checked anchors. */
export function replacement(id:string,replace:(a:string,b:string)=>void){
  if(id.endsWith('/city/placeholder.ts')){
    replace('if (placeholderOff) return null;',`if (tilesEnabled) return decodePlaceholder(await bakeBytes(bundled(file)));
  if (placeholderOff) return null;`);
    replace('  const day = material.color.clone();',`  if(tilesEnabled){
    material.vertexColors=true;
    material.side=THREE.DoubleSide;
    material.color.set(0xffffff);
    o.reducedMotion=true;
  }
  const day = material.color.clone();`);
    replace('  return { geometry, skirtEnd, groundEnd, massEnd: k, genericEnd };',`  paintCover(geometry,d,normals);
  return { geometry, skirtEnd, groundEnd, massEnd: k, genericEnd };`);
    replace('        geometry.setIndex(index);','        geometry.setIndex(index); batchPaint(geometry,builts);');
    replace('material.color.copy(day).lerp(NIGHT_COLOR, night);','if(!tilesEnabled)material.color.copy(day).lerp(NIGHT_COLOR, night);');
    return "import {bundled,batchPaint,paintCover} from '../../scripts/tiles/cover';";
  }
  if(id.endsWith('/city/city.ts')){
    replace('  const DATA = `${BASE}/data`;','  if(tilesEnabled)options={...options,whiteModel:false};\n  const DATA = `${BASE}/data`;');
    replace('? new StreamCity({','? new (tilesEnabled?LayerSelection:StreamCity)({ retry:()=>mosaic.rerun(),');
    // Let Three collect the scene lights before its first depth pass. Without
    // City's white opening the first caster otherwise sees an empty light set.
    replace('    if (renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate) perf.shadowUpdate();',`    const deferDepth=tilesEnabled&&!firstFrame&&renderer.shadowMap.enabled&&renderer.shadowMap.needsUpdate;
    if(deferDepth)renderer.shadowMap.needsUpdate=false;
    if (renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate) perf.shadowUpdate();`);
    replace('    whiteModel?.after();','    if(deferDepth)renderer.shadowMap.needsUpdate=true;\n    whiteModel?.after();');
    replace("eastEvicts: ['r16', 'summerhill-north', ...square.eastRows],",
      "eastEvicts: tilesEnabled?undefined:['r16', 'summerhill-north', ...square.eastRows],");
    replace('whiteIn: id => mosaic.whiteStands.has(id as never),',
      'whiteIn: id => tilesEnabled?!!placeholder&&[...placeholder.ids].includes(id):mosaic.whiteStands.has(id as never),');
    // Independent near islands leave empty Z slices between them. The plinth
    // supports the whole coloured board, including those backed slices.
    replace('return square!.mosaicPlinth(rects, terrain!.bottomY);',`return square!.mosaicPlinth(tilesEnabled
      ? [...rects,...Object.entries(square!.boardBounds).filter(([id])=>mosaic!.loads(id as never)).map(([,bounds])=>bounds)]
      : rects, terrain!.bottomY);`);
    replace('      parkAreas.delete(id);','      leave(id); parkAreas.delete(id);');
    replace('    area.setSeason(day);','    area.setSeason(day); if(tilesEnabled)record(id,area,day);');
    replace('    sliceInput.dayOfYear = skyDay = day;','    sliceInput.dayOfYear = skyDay = day; foliage(day);');
    replace('      if (dark > 0) {\n        ink.uniforms.uMarkCount.value', '      if (!tilesEnabled && dark > 0) {\n        ink.uniforms.uMarkCount.value');
    replace('    const date = local(new Date(options.clockMs()));','    const date = local(new Date(window.tileTestClock??options.clockMs()));');
    replace('      const date = local(now), day = sceneryDay(date.doy);','      const date = local(window.tileTestClock ? new Date(window.tileTestClock) : now), day = sceneryDay(date.doy);');
    replace('    (window as unknown as Record<string, unknown>).__cityDev = {',`
    if(tilesEnabled)window.setTileDate=(iso:string)=>{
      window.tileTestClock=Date.parse(iso);
      const now=local(new Date(window.tileTestClock));
      setHoliday(now); setGardenLightsDate(now); applySceneSeason(sceneryDay(now.doy));
    };
    (window as unknown as Record<string, unknown>).__cityDev = {`);
    replace('  const early = await Promise.race([placeholderLoad.then',`  if(tilesEnabled)await Promise.all([placeholderLoad,southPlaceholder,eastPlaceholder]);
  const early = await Promise.race([placeholderLoad.then`);
    return "import {LayerSelection,leave,record} from '../../scripts/tiles/selection'; import {foliage} from '../../scripts/tiles/crowns.mjs';";
  }
  if(id.endsWith('/city/square-mosaic.ts')){
    replace('if (!this.patches.has(id) && calls(id)) lastRow =','if (!independent(id) && !this.patches.has(id) && calls(id)) lastRow =');
    replace('if (this.areas.has(this.stem(id)) && (now || this.headingFor(id)))','if ((independent(id)||this.areas.has(this.stem(id))) && (now || this.headingFor(id)))');
    replace('const parentIn = this.areas.has(southRows','const parentIn = tilesEnabled || this.areas.has(southRows');
    replace('private northBarred() { return this.east','private northBarred() { return !tilesEnabled && this.east');
    // R16 needs the station's joined structures, but never a chain of intervening sections.
    replace('const row = midtownRows.slice(0, lastRow + 1).find',`const row = tilesEnabled&&!this.fullBoard&&lastRow>=midtownRows.indexOf('brookwood-station')
        && !midtownRows.slice(0,midtownRows.indexOf('brookwood-station')).some(id=>
          !this.areas.has(id)&&(inside(bounds[id],target.x,target.z,100)||sought(id)))
        ? (['brookwood-station','r16'] as const).find(id=>!this.areas.has(id)&&midtownRows.indexOf(id)<=lastRow)
        : midtownRows.slice(0, lastRow + 1).find`);
    replace('      const load: Promise<void> = addSection(direction,','      const load: Promise<void> = section(direction,()=>addSection(direction,');
    replace('ready: built => this.beforeMount?.(built),','ready: async built => {validateBuilt(built,dropped);await this.beforeMount?.(built);validateBuilt(built,dropped,true);},');
    replace('eastRows: this.east, turn }).then(added => {','eastRows: this.east, turn }),dropped).then(added => {');
    replace('this.loading.delete(direction); this.inflight.delete(load);',
      'this.loading.delete(direction); this.inflight.delete(load); if(!signal.aborted&&retryAfterRelease(direction))queueMicrotask(()=>this.latest?.());');
    return "import {independent,section,validateBuilt,retryAfterRelease} from '../../scripts/tiles/selection';";
  }
  if(id.endsWith('/square-board/sections.ts')){
    replace('if (!square && !standsFree(direction) && !mounted.has',`if (!square && !(independent(direction)||(tilesEnabled&&direction==='brookwood-station')) && !standsFree(direction) && !mounted.has`);
    replace('if (dependant) throw Error(', 'if (dependant && !independent(dependant)) throw Error(');
    replace('const host = mounted.get(other) as TrafficArea | undefined;', 'const host = neighbor(id,other,mounted.get(other)) as TrafficArea | undefined;');
    replace('const city = (isWhiteRow(id)', 'const city = ownerFloors(id,(isWhiteRow(id)');
    replace('}, mapped);', '}, mapped));');
    return "import {independent,neighbor,ownerFloors} from '../../scripts/tiles/selection';";
  }
}
