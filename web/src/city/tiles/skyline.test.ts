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
    sky.update(camera,tiles);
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
