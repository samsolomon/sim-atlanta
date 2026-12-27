import { expect, it } from 'vitest';
import type { Mesh } from 'three';
import fit from './fit.preview';
import armour from './armour.preview';

// Count allocated buffers once and submissions per mesh, including repeats.
function price(meshes: Mesh[]) {
  const buffers = new Set<ArrayBufferLike>();
  let bytes=0, tris=0, draws=0;
  for (const {geometry:g, visible} of meshes) {
    for (const a of [...Object.values(g.attributes), g.index]) {
      if (!a || buffers.has(a.array.buffer)) continue;
      buffers.add(a.array.buffer);
      bytes+=a.array.buffer.byteLength;
    }
    if (!visible) continue;
    draws++;
    tris+=Math.min(g.drawRange.count,g.index?.count ?? g.attributes.position.count)/3;
  }
  return [bytes,tris,draws];
}

for (const low of [true,false]) {
  it('prices allocated geometry and full study submissions, low='+low,()=>{
    let permanent = 0;
    for (const site of ['buckhead','lenox','lindbergh','armour']) {
      const fixture = site==='armour' ? armour : fit;
      const rows = [true,false].map(before=>{
        const study = fixture(new URLSearchParams('site='+site+(before?'&before':'')),low,{value:0});
        const {meshes} = study;
        study.setNight!(false);
        const day = price(meshes);
        study.setNight!(true);
        const night = price(meshes);
        const stock = meshes.filter(m=>m.userData.truth==='illustrative');
        const core = meshes.filter(m=>m.userData.parts || ['Night fittings','Armour ladder','Yard lamps'].includes(m.name));
        const detail = price(core);
        if (low && site!=='armour') expect(detail[1]).toBeLessThanOrEqual(1800);
        if(site==='armour'&&!before) {
          expect(detail[1]).toBeLessThanOrEqual(5000);
          expect(price(stock)).toEqual([672000,28048,12]);
        }
        const context = price(meshes.filter(m=>['Temporary section','Study cover','Study cut'].includes(m.name)));
        return {day,night,detail,context};
      });
      console.log(site,JSON.stringify(rows));
      expect(rows[1].night[0]).toBeGreaterThan(rows[0].night[0]);
      // Keep all new approaches in the price even though they live
      // in the replaceable road and ground meshes in the lab.
      permanent += rows[1].detail[1]+rows[1].context[1]-rows[0].context[1];
    }
    if (low) expect(permanent).toBeLessThanOrEqual(3*1800+5000);
  });
}
