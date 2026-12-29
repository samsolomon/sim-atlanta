import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BufferAttribute, BufferGeometry, Group, Matrix4, MeshLambertMaterial, PerspectiveCamera, type InstancedMesh } from 'three';
import { expect, it, vi } from 'vitest';
import { BareCrowns, treeShape, VEIL } from '../../trees/winter';
import { cellRandom } from '../../vignette/geom';
import { expand } from './expand';
import { NearTrees, OPEN_CAP, priority, readGrove, treeCap, treeCost } from './near-trees';
import { cost, Selection } from './selection';
import { circleRecords } from './crowns';
import { Reader } from './packets';
import { decodeStyles } from './paint';
import { geometry } from './upload';

function fixture(h=18,r=6) {
  const trees: number[][] = [];
  for (let i=0; trees.length<3; i++) {
    const x = 800.5+10*i;
    if (cellRandom(x,-6650.5)>.3) trees.push([x,-56,-6650.5,h,r,trees.length]);
  }
  const {p,c,idx} = expand({roofs:[],trees});
  const g = new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(Uint16Array.from(p,(x,i)=>Math.round(40*(x-[300,-100,-7600][i%3]))),3,true));
  g.setAttribute('color',new BufferAttribute(Uint8Array.from(c),3,true));
  g.setAttribute('aStyle',new BufferAttribute(new Int8Array(p.length/3).fill(-1),1));
  g.setIndex(idx);
  return {g,trees,row:{coverage:[600,-7300,1400,-6500] as [number,number,number,number],crowns:3}};
}

it('keeps trunk feet and crown centres through indexing and rejects missing trees',()=>{
  const {g,row,trees}=fixture();
  const grove=readGrove(row,g,false);
  expect(grove.trees.map(t=>[t.x,t.y,t.z,t.h,t.r])).toEqual(trees.map(t=>t.slice(0,5)));
  expect(()=>readGrove({...row,crowns:4},g,false)).toThrow('count');
  g.attributes.color.array[34*3]=0;
  expect(()=>readGrove(row,g,false)).toThrow('trunk');
});

it('gives the larger projected crown priority and scatters the end of the ring',()=>{
  const camera=new PerspectiveCamera();
  const t={x:0,y:-56,z:-6600,h:18,r:8};
  camera.position.set(0,0,-6400);
  camera.updateMatrixWorld();
  expect(priority(t,camera)).toBeGreaterThan(priority({...t,r:4},camera));
  expect(priority(t,camera)).toBeGreaterThan(priority({...t,z:-6780},camera));
  expect(priority({...t,z:-6800},camera)).toBe(0);
});

it.each([0,1])('keeps one representation per tree at cap %i and releases its veil', cap=>{
  const {g,row}=fixture();
  const group=new Group(), mat=new MeshLambertMaterial();
  const trees=new NearTrees([readGrove(row,g,false)],group,mat,new PerspectiveCamera(),'low',cap,new Map());
  const veil=group.getObjectByName('strip winter veils') as InstancedMesh;
  const free=vi.spyOn(veil,'dispose');
  trees.setSeason(4);
  const n=3-cap;
  expect(veil.count).toBe(n);
  expect(veil.geometry.index!.count).toBe(30);
  expect(g.drawRange.count).toBe(n*9);
  expect(veil.material).toMatchObject({transparent:true,depthWrite:false,opacity:VEIL});
  trees.setSeason(195);
  expect(veil.count).toBe(0);
  expect(g.drawRange.count).toBe(n*39);
  const summer=g.attributes.color.array.slice();
  trees.setSeason(312);
  expect(g.attributes.color.array).not.toEqual(summer);
  trees.setSeason(195);
  expect(g.attributes.color.array).toEqual(summer);
  trees.setSeason(4);
  expect(g.drawRange.count).toBe(n*9);
  trees.dispose();
  expect(free).toHaveBeenCalledOnce();
  expect(group.children).toHaveLength(0);
});

it('fits City’s lowered veil to the packed tip of a short, wide tree without moving the crown top',()=>{
  const {g,row}=fixture(5,10);
  const grove=readGrove(row,g,false), t=grove.trees[0];
  const group=new Group(), mat=new MeshLambertMaterial();
  const batch=new NearTrees([grove],group,mat,new PerspectiveCamera(),'low',0,new Map());
  batch.setSeason(4);
  const veil=group.getObjectByName('strip winter veils') as InstancedMesh;
  const city=new BareCrowns(true,VEIL,1);
  city.veil.geometry.computeBoundingBox();
  veil.geometry.computeBoundingBox();
  const bounds=city.veil.geometry.boundingBox!;
  expect(veil.material).toMatchObject({opacity:VEIL});
  expect(veil.geometry.boundingBox!.min.y).toBe(bounds.min.y);
  expect(veil.geometry.boundingBox!.max.y).toBe(bounds.max.y);
  const matrix=new Matrix4();
  veil.getMatrixAt(0,matrix);
  const tip=Math.max(...Array.from(g.index!.array.slice(0,9),v=>g.attributes.position.array[3*v+1]/40-100));
  const shape=treeShape(t,1);
  expect(t.y+shape.base).toBeGreaterThan(tip);
  const placed=bounds.clone().applyMatrix4(matrix);
  expect(placed.min.y).toBeLessThan(tip);
  expect(placed.max.y).toBeCloseTo(t.y+shape.base+shape.limbH*bounds.max.y,4);
  expect((tip-placed.min.y)/matrix.elements[5]).toBeCloseTo((shape.trunkTop-shape.base)/shape.limbH,4);
  batch.dispose();
  city.dispose();
});

it('leaves the train reserve in place at the Low spring peak',()=>{
  const selection = new Selection('low');
  expect(treeCap(selection,cost(0),900)).toBe(200);
  expect(selection.charge('fleet and host',cost(85755576,1478068,199))).toBe(true);
  expect(treeCap(selection,cost(0),900)).toBe(105);
  expect(treeCap(selection,cost(0,0,11),900)).toBe(0);
  expect(treeCap(selection,cost(0,21932),900)).toBe(0);
  expect(treeCost(900,105,'low').triangles+1478068).toBe(1499907);
  expect(treeCost(900,106,'low').triangles+1478068).toBeGreaterThan(1500000);
  expect(decodeStyles({a:{ground:'AQID',paint:'BAUG'}}).a).toEqual({
    ground:Uint8Array.of(1,2,3),paint:Uint8Array.of(4,5,6),
  });
});

it.runIf(process.env.CITY_STRIP_ROOT)('reads the tree suffix of every real Low and High mesh including lamps',async()=>{
  const root=process.env.CITY_STRIP_ROOT!;
  const reader=new Reader(async url=>new Response(Uint8Array.from(readFileSync(join(root,String(url))))));
  const signal=new AbortController().signal;
  const {strip}=await reader.open(JSON.parse(readFileSync(join(root,'pin.json'),'utf8')),signal);
  const circles=circleRecords(strip,await reader.packet(strip.overview,signal));
  let offset=0;
  for (const row of strip.rows) {
    const lists=[];
    for (const tier of ['low','high'] as const) {
      const packet=row[tier].mesh;
      const g=geometry(packet,await reader.packet(packet,signal));
      lists.push(readGrove(row,g,tier==='high').trees);
    }
    const expected=lists[0].map(()=>{
      const p=offset;
      offset+=6;
      return [circles.getUint16(p,true),circles.getUint16(p+2,true),circles.getUint8(p+4)];
    });
    expect(lists[0].map(t=>[Math.round(10*(t.x+1000)),Math.round(10*(t.z+11300)),Math.round(t.r*10)])).toEqual(expected);
    expect(lists[1].slice(0,row.crowns)).toEqual(lists[0]);
  }
},30000);

it('shares the train-safe ring with landmarks and cars, smallest crowns first',()=>{
  const {g,row}=fixture(), grove=readGrove(row,g,false);
  const group=new Group(), mat=new MeshLambertMaterial();
  const batch=new NearTrees([grove],group,mat,new PerspectiveCamera(),'low',200,new Map(),0);
  const veil=group.getObjectByName('strip winter veils') as InstancedMesh;
  batch.setSeason(4);
  const reserve=treeCost(3,200,'low').triangles;
  // Ten visible models and one car leave 804 triangles, then another
  // 400 triangles of detail leave room for just the largest tree.
  expect(batch.share(()=>10*4000+700,1000)).toBe(true);
  expect(batch.detailCount).toBe(3);
  expect(batch.share(()=>10*4000+700+400,1600)).toBe(true);
  expect(batch.detailCount).toBe(1);
  expect(grove.trees.find(t=>t.detailed)!.score).toBe(Math.max(...grove.trees.map(t=>t.score)));
  expect([veil.count,g.drawRange.count]).toEqual([2,18]);
  expect(batch.share(()=>reserve+1,1700)).toBe(false);
  expect(batch.detailCount).toBe(1);
  expect(batch.share(()=>reserve,1800)).toBe(true);
  expect([batch.detailCount,veil.count,g.drawRange.count]).toEqual([0,3,27]);
  batch.setSeason(195);
  expect([veil.count,g.drawRange.count]).toEqual([0,117]);
  expect(batch.share(()=>0,2400)).toBe(true);
  expect([batch.detailCount,veil.count,g.drawRange.count]).toEqual([3,0,0]);
  batch.dispose();
  mat.dispose();
});

it('requires spare triangles to restore a tree and holds a new admission for 500 ms',()=>{
  const {g,row}=fixture(), group=new Group(), mat=new MeshLambertMaterial();
  const batch=new NearTrees([readGrove(row,g,false)],group,mat,new PerspectiveCamera(),'low',3,new Map(),0);
  batch.setSeason(4);
  const unit=207, slack=104;
  expect(batch.share(()=>unit+slack+1,499)).toBe(false);
  expect(batch.detailCount).toBe(3);
  expect(batch.share(()=>unit+slack+1,1000)).toBe(true);
  expect(batch.detailCount).toBe(1);
  expect(batch.share(()=>unit+slack-1,2000)).toBe(true);
  expect(batch.detailCount).toBe(1);
  expect(batch.share(()=>unit,2100)).toBe(true);
  expect(batch.detailCount).toBe(2);
  expect(batch.share(()=>unit+slack+1,2599)).toBe(false);
  expect(batch.detailCount).toBe(2);
  expect(batch.share(()=>unit+slack+1,2600)).toBe(true);
  expect(batch.detailCount).toBe(1);
  batch.dispose();
  mat.dispose();
});

it('reaches past the join band only when open, thinning with depth', () => {
  const camera = new PerspectiveCamera(22, 1.6, 1, 4000);
  const at = (back: number) => { camera.position.set(0, back, -9000 + back); camera.lookAt(0, 0, -9000); camera.updateMatrixWorld(); };
  const tree = { x: 0, y: 0, z: -9000, h: 8, r: 6 };
  at(100);
  expect(priority(tree, camera)).toBe(0);
  expect(priority(tree, camera, true)).toBeGreaterThan(0);
  at(600);
  expect(priority(tree, camera, true)).toBe(0);
  expect(treeCost(5000, OPEN_CAP, 'high').triangles).toBeLessThanOrEqual(80_000);
});
