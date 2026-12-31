import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {expect,it,vi} from 'vitest';
import {buildArea} from '../../src/city/placeholder';
import {decodeEastFar} from '../../src/city/east-far-data';
import {paintCover as shipped} from '../../src/city/tiles/paint';
import {paintCover} from './cover';

const styles=vi.hoisted(()=>({}));
vi.mock('virtual:tile-look',()=>({default:{coverage:{styles}}}));
vi.mock('./session',()=>({enabled:true}));

it.each(['r16','east-s1'])('camera kit paints the same rim, walls and decks as City on %s',id=>{
  const raw=gunzipSync(readFileSync('public/data/scene/placeholder/far/'+id+'.bin.gz'));
  const {area:data}=decodeEastFar(Uint8Array.from(raw).buffer);
  const {cols,rows}=data.area.ground;
  const ground=Buffer.alloc(cols*rows*3,220);
  styles[id]={ground:ground.toString('base64')};
  for(const normals of [true,false]){
    const {geometry:g}=buildArea(data,normals);
    expect(g.userData.rim.tint.length).toBe(14);
    paintCover(g,data,normals);
    const study=g.attributes.color.array.slice();
    shipped(g,data,normals,{ground});
    expect(Buffer.compare(study,g.attributes.color.array)).toBe(0);
    g.dispose();
  }
});
