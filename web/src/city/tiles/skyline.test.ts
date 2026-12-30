import { BufferAttribute, BufferGeometry, Group, Mesh, OrthographicCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Skyline } from './skyline';
import { unitsPerMetre } from './upload';

function leaf(name: string, x: number, offset=12000) {
  const g = new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(new Uint16Array([
    offset,4000,0, offset+40,4000,0, offset,4040,0,
  ]),3,true));
  g.setAttribute('aStyle',new BufferAttribute(new Int8Array([-128,-7,12]),1));
  g.setIndex([0,1,2]);
  const m = new Mesh(g);
  m.name = name;
  m.position.set(x-300,-100,-10);
  m.scale.setScalar(65535/unitsPerMetre);
  m.updateMatrix();
  return m;
}

it('preserves world coordinates, signed styles and index order across a cell boundary', () => {
  const a = leaf('a',-800,11553), b = leaf('b',0,12055);
  const group = new Group().add(b,a);
  function points(m: Mesh) {
    m.updateMatrix();
    return Array.from(m.geometry.index!.array,i=>new Vector3().fromBufferAttribute(m.geometry.attributes.position,i).applyMatrix4(m.matrix));
  }
  const before = [...points(a),...points(b)];
  expect(new Skyline().pack(group)).toBe(1);
  expect(group.children).toEqual([a]);
  for (const [i,p] of points(a).entries()) expect(p.distanceTo(before[i])).toBeLessThan(1e-9);
  expect(a.geometry.index!.array).toEqual(new Uint16Array([0,1,2,3,4,5]));
  expect(a.geometry.attributes.aStyle.array).toEqual(new Int8Array([-128,-7,12,-128,-7,12]));
});

it('culls either half independently through a reversal, sharp publication and eviction', () => {
  const a = leaf('a',0), b = leaf('b',800);
  const sky = new Skyline();
  const tiles = new Map([['a',{shown:true}],['b',{shown:true}]]);
  expect(sky.pack(new Group().add(a,b))).toBe(1);
  const camera = new OrthographicCamera(-500,500,10,-10,1,100);
  function view(x: number) {
    camera.position.x=x;
    sky.update(camera,tiles,camera.position.z);
    const {start,count} = a.geometry.drawRange;
    return a.visible ? [...a.geometry.index!.array.slice(start,start+count)] : [];
  }
  expect(view(400)).toEqual([0,1,2,3,4,5]);
  expect(view(0)).toEqual([0,1,2]);
  expect(view(800)).toEqual([3,4,5]);
  expect(view(1500)).toEqual([]);
  expect(view(0)).toEqual([0,1,2]);
  tiles.get('a')!.shown=false;
  expect(view(0)).toEqual([]);
  expect(view(400)).toEqual([3,4,5]);
  tiles.get('b')!.shown=false;
  expect(view(400)).toEqual([]);
  tiles.get('a')!.shown=true;
  expect(view(400)).toEqual([0,1,2]);
  tiles.get('b')!.shown=true;
  expect(view(400)).toEqual([0,1,2,3,4,5]);
});

it('leaves oversize and nonadjacent leaves independent without claiming a draw', () => {
  const group = new Group().add(leaf('a',0,0),leaf('b',800,33600),leaf('c',2400));
  expect(new Skyline().pack(group)).toBe(0);
  expect(group.children.map(o=>o.name)).toEqual(['a','b','c']);
});

it('bounds Low tree runs while retaining both buildings across a pair and a lone row', () => {
  const sky = new Skyline();
  const group = new Group();
  const rows = [];
  const tiles = new Map<string,{shown:boolean}>();
  for (const [i,n] of [1,25,28,22,31,21].entries()) {
    for (const [k,count] of (i ? [n-1,1] : [n]).entries()) {
      const key = i+'/'+k;
      const m = leaf(key,800*k);
      m.position.z = -11600+i*800;
      m.geometry.setIndex([0,1,2,...new Array(count*39).fill(2)]);
      m.geometry.setAttribute('color',new BufferAttribute(new Uint8Array(9),3,true));
      group.add(m);
      rows.push({key,cornerTrees:new Array(count).fill([0,0,1])} as import('./packets').Row);
      tiles.set(key,{shown:true});
    }
  }
  expect(sky.pack(group,rows,true)).toBe(5);
  expect(sky.omittedTriangles).toBe(47*13);
  sky.setDay(180);
  const camera = new OrthographicCamera(-2000,2000,2000,-2000,-20000,20000);
  const view = (z: number) => {
    camera.position.z=-5465;
    sky.update(camera,tiles,z);
    return group.children.map(obj=>{
      const {index,drawRange:{start,count}} = (obj as Mesh).geometry;
      return Array.from(index!.array.slice(start,start+count));
    });
  };
  const far = view(-5300);
  expect(far[0]).toEqual([0,1,2]);
  expect(far.slice(1)).toEqual(Array(5).fill([0,1,2,3,4,5]));
  expect(view(-8500).flat()).toHaveLength(11*3+81*39);
  expect(view(-8100).flat()).toHaveLength(11*3+53*39);
  tiles.get('2/0')!.shown=false;
  expect(view(-5300)[2]).toEqual([3,4,5]);
  tiles.get('2/0')!.shown=true;
  tiles.get('2/1')!.shown=false;
  expect(view(-5300)[2]).toEqual([0,1,2]);
});
