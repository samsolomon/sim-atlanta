import { BufferAttribute, BufferGeometry } from 'three';
import type { Row } from '../../../src/city/tiles/packets';

const linear = Uint8Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return Math.round(255 * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4));
});

// The v1 ground and facade coordinates have the same scale but different
// origins. Use one facade draw, including the ground, without a texture.
export function painted(row: Row, ground: BufferGeometry, sky: BufferGeometry | undefined,
    image: Uint8ClampedArray, width: number) {
  const land = ground.attributes.position.count;
  const count = land + (sky?.attributes.position.count ?? 0);
  const p = new Uint16Array(3*count), n = new Int8Array(3*count), c = new Uint8Array(3*count);
  const style = new Int8Array(count).fill(-1), base = new Int16Array(count).fill(1);
  const pos = ground.attributes.position.array;
  const [x,z,right,bottom] = row.coverage;
  if (image.length !== width*width*4) throw Error('Invalid ground paint');
  for (let i = 0; i < land*3; i += 3) {
    const u = pos[i], v = pos[i+2], y = pos[i+1] - 8952;
    if (u > (right-x)*40 || v > (bottom-z)*40 || y < 0) throw Error('Invalid ground vertex');
    p[i] = u + 12000; p[i+1] = y; p[i+2] = v + 12000;
    const a = Math.min(width-1, Math.floor(u*width/((right-x)*40)));
    const b = Math.min(width-1, Math.floor(v*width/((bottom-z)*40)));
    const pixel = 4*(a + width*b);
    for (let j = 0; j < 3; j++) c[i+j] = linear[image[pixel+j]];
  }
  n.set(ground.attributes.normal.array);
  const first = ground.index!;
  const idx = new (count >= 65535 ? Uint32Array : Uint16Array)(first.count + (sky?.index?.count ?? 0));
  idx.set(first.array);
  if (sky) {
    p.set(sky.attributes.position.array, land*3);
    n.set(sky.attributes.normal.array, land*3);
    c.set(sky.attributes.color.array, land*3);
    style.set(sky.attributes.aStyle.array, land);
    base.set(sky.attributes.aBase.array, land);
    for (let i = 0; i < sky.index!.count; i++) idx[first.count+i] = land + sky.index!.array[i];
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(p,3,true));
  g.setAttribute('normal', new BufferAttribute(n,3,true));
  g.setAttribute('color', new BufferAttribute(c,3,true));
  g.setAttribute('aStyle', new BufferAttribute(style,1));
  g.setAttribute('aBase', new BufferAttribute(base,1));
  g.setIndex(new BufferAttribute(idx,1));
  g.userData.groundCount = first.count;
  return g;
}

export function pixels(bitmap: ImageBitmap) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = bitmap.width;
  try {
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    return ctx.getImageData(0,0,bitmap.width,bitmap.width).data;
  } finally { canvas.width = canvas.height = 0; }
}

// Same 10 m interiors and 5 m seams as the overlap study. The two grid
// shapes are shared across the southern leaves. No T junction at a sharp edge.
export function joinGrid(width: number) {
  if (width !== 800 && width !== 500) throw Error('Wrong cover span');
  const cols = width/5, rows = 160;
  const map = new Int32Array((cols+1)*(rows+1)).fill(-1);
  const take: number[] = [], faces: number[] = [];
  function vertex(u: number,v: number) {
    const i = v*(cols+1)+u;
    if (map[i] < 0) map[i] = take.push(i)-1;
    return map[i];
  }
  for (let v=0; v<rows; v+=2) for (let u=0; u<cols; u+=2) {
    const a=vertex(u,v), b=vertex(u,v+2), c=vertex(u+2,v+2), d=vertex(u+2,v);
    if (u && v && u+2<cols && v+2<rows) faces.push(a,b,c,a,c,d);
    else {
      const mid = vertex(u+1,v+1);
      const side = (i: number,j: number,x: number,y: number,border: boolean) => {
        if (!border) { faces.push(i,j,mid); return; }
        const k = vertex(x,y);
        faces.push(i,k,mid,k,j,mid);
      };
      side(a,b,u,v+1,!u);
      side(b,c,u+1,v+2,v+2===rows);
      side(c,d,u+2,v+1,u+2===cols);
      side(d,a,u+1,v,!v);
    }
  }
  return {take:Uint16Array.from(take),index:new BufferAttribute(Uint16Array.from(faces),1)};
}

export function thin(ground: BufferGeometry, grid: ReturnType<typeof joinGrid>) {
  for (const key of ['position','normal']) {
    const src = ground.attributes[key].array;
    const dst = src.slice(0,grid.take.length*3);
    for (let i=0;i<grid.take.length;i++) {
      const k = grid.take[i]*3;
      if (k+2>=src.length) throw Error('Truncated cover grid');
      dst.set(src.subarray(k,k+3),i*3);
    }
    ground.setAttribute(key,new BufferAttribute(dst,3,true));
  }
  ground.deleteAttribute('uv');
  ground.setIndex(grid.index);
}
