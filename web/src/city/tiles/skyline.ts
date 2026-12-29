import { Color } from 'three';
import { cellRandom } from '../../vignette/geom';
import { farCrown } from '../../landscape/far-crown';
import type { Row } from './packets';
import { BufferAttribute, BufferGeometry, Frustum, Matrix4, Mesh, type Camera, type Group, type TypedArrayConstructor } from 'three';
import { unitsPerMetre } from './upload';

function half(mesh: Mesh) {
  mesh.updateMatrix();
  mesh.geometry.computeBoundingSphere();
  return { key: mesh.name, sphere: mesh.geometry.boundingSphere!.clone().applyMatrix4(mesh.matrix),
    count: mesh.geometry.index!.count };
}

// Both leaf origins lie on the same 25 mm grid. Move the common origin to
// the westernmost vertex, since buildings can extend outside their own cell.
function join(left: Mesh, right: Mesh) {
  const a = left.geometry, b = right.geometry;
  const n = a.attributes.position.count;
  if (n + b.attributes.position.count >= 65535) return;
  const shift = (right.position.x-left.position.x)*unitsPerMetre;
  if (!Number.isInteger(shift)) return;
  let min = Infinity, max = -Infinity;
  for (const g of [a,b]) {
    const x = g.attributes.position.array;
    for (let i=0;i<x.length;i+=3) {
      const u = x[i]+(g===a ? 0 : shift);
      min = Math.min(min,u);
      max = Math.max(max,u);
    }
  }
  if (max-min>65535) return;
  const merged = new BufferGeometry();
  for (const [key,attr] of Object.entries(a.attributes)) {
    const other = b.attributes[key];
    const data = new (attr.array.constructor as TypedArrayConstructor)(attr.array.length+other.array.length);
    data.set(attr.array);
    data.set(other.array,attr.array.length);
    if (key==='position') {
      for (let i=0;i<data.length;i+=3) data[i] += (i<attr.array.length ? 0 : shift)-min;
    }
    merged.setAttribute(key,new BufferAttribute(data,attr.itemSize,attr.normalized));
  }
  const first = half(left), second = half(right);
  const index = new Uint16Array(first.count+second.count);
  index.set(a.index!.array);
  for (let i=0;i<second.count;i++) index[first.count+i] = n+b.index!.array[i];
  merged.setIndex(new BufferAttribute(index,1));
  left.geometry = merged;
  left.position.x += min/unitsPerMetre;
  left.name = 'skyline/'+first.key+'+'+second.key;
  // A combined sphere can reject a leaf the original sphere admitted.
  left.frustumCulled = false;
  right.removeFromParent();
  a.dispose();
  b.dispose();
  return { mesh:left, first, second };
}

export class Skyline {
  private pairs: NonNullable<ReturnType<typeof join>>[] = [];
  private frustum = new Frustum();
  private projection = new Matrix4();

  // Called before land meshes join the detached group. Unpaired leaves
  // keep Three's normal culling and the runtime's name-based replacement.
  pack(group: Group, rows: Row[] = []) {
    const leaves = group.children.slice() as Mesh[];
    leaves.sort((a,b)=>a.position.z-b.position.z || a.position.x-b.position.x);
    for (let i=0;i+1<leaves.length;i++) {
      const a = leaves[i], b = leaves[i+1];
      if (a.position.z!==b.position.z || b.position.x-a.position.x!==800) continue;
      const pair = join(a,b);
      if (pair) {
        this.pairs.push(pair);
        i++;
      }
    }
    const bind = (mesh: Mesh, key: string, end: number) => {
      const trees = rows.find(r=>r.key===key)?.cornerTrees;
      if (!trees?.length) return;
      const start = end - 39*trees.length;
      if (start < 0) throw Error('Invalid skyline tree range');
      this.corners.push({mesh, trees, start});
    };
    for (const obj of group.children) {
      const mesh = obj as Mesh;
      const pair = this.pairs.find(p=>p.mesh===mesh);
      if (pair) bind(mesh,pair.first.key,pair.first.count);
      bind(mesh,pair?.second.key ?? mesh.name,mesh.geometry.index!.count);
    }
    return this.pairs.length;
  }

  private corners: { mesh: Mesh; trees: NonNullable<Row['cornerTrees']>; start: number }[] = [];
  private day = -1;

  // Match NearTrees' shade slots. In winter the overview supplies the
  // translucent ground circles, so shade bare crowns towards the ground.
  setDay(day: number) {
    if (this.day===day) return;
    this.day = day;
    const colour = new Color();
    for (const {mesh, trees, start} of this.corners) {
      const rgb = mesh.geometry.attributes.color;
      const ix = mesh.geometry.index!.array;
      trees.forEach(([x,z,slot],i)=>{
        const style = farCrown(cellRandom(x,z),day,slot);
        colour.set(style.colour);
        if (style.opacity<1) colour.lerp(new Color(0xaaa496),1-style.opacity);
        for (let j=0;j<30;j++) {
          const v = 3*ix[start+39*i+j], shade = 255*(j%6<3 ? .95 : .55);
          rgb.array[v] = Math.round(colour.r*shade);
          rgb.array[v+1] = Math.round(colour.g*shade);
          rgb.array[v+2] = Math.round(colour.b*shade);
        }
      });
      rgb.needsUpdate = true;
    }
  }

  // Skyline meshes never cast into the sun map. Test the two original
  // spheres against the main camera independently on every rendered frame.
  update(camera: Camera, tiles: ReadonlyMap<string,{shown:boolean}>) {
    camera.updateMatrixWorld();
    this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projection,camera.coordinateSystem,camera.reversedDepth);
    for (const {mesh,first,second} of this.pairs) {
      const a = tiles.get(first.key)!.shown && this.frustum.intersectsSphere(first.sphere);
      const b = tiles.get(second.key)!.shown && this.frustum.intersectsSphere(second.sphere);
      mesh.visible = a || b;
      mesh.geometry.setDrawRange(a ? 0 : first.count,(a ? first.count : 0)+(b ? second.count : 0));
    }
  }
}
