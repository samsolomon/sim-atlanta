import { armourMasts } from '../../models/landmarks/armour-yard';
import type { P2 } from '../../vignette/geom';
import { armourWorld } from './armour-track';
import type { BufferGeometry } from 'three';
import type { GroundYield } from '../../terrain/surface';
import type { Row } from './packets';
import { landOriginY, unitsPerMetre } from './upload';

function floor(x0:number,z0:number,x1:number,z1:number,navd88:number):GroundYield {
  return {ring:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],floor:()=>landOriginY+navd88};
}

// The 50 m terrain diagonals reach into the yard from outside the mask's
// pad. The exact sharp triangles already clear it. These two coarse
// yields lower the interior support points of the intersecting faces.
const yields:Record<string,GroundYield> = {
  '0/40/31':floor(1499,-6751,1601,-6599,249.7),
  '0/41/31':floor(2249,-6751,2301,-6599,249.7),
};

export function yieldArmourCoarse(row: Pick<Row,'key'|'coverage'>, geometry:BufferGeometry) {
  const patch=yields[row.key];
  if (!patch) return;
  const [x0,z0,x1,z1]=row.coverage;
  const [[west,north],,[east,south]]=patch.ring;
  const p=geometry.attributes.position.array as Uint16Array;
  for(let i=0;i<p.length;i+=3) {
    const x=x0+p[i]/unitsPerMetre,z=z0+p[i+2]/unitsPerMetre;
    if (x<=x0 || x>=x1 || z<=z0 || z>=z1 || x<west || x>east || z<north || z>south) continue;
    // Only the five interior support points whose diagonals intersect the two
    // surveyed run-outs. Preserve the ridge on the main-line side.
    if(row.key==='0/40/31' && !(x===1500 && z===-6650 ||
      x===1550 && (z===-6700 || z===-6600) || x===1600 && (z===-6650 || z===-6750))) continue;
    const height=Math.round((patch.floor(x,z)-landOriginY)*unitsPerMetre);
    p[i+1]=Math.min(height,p[i+1]);
  }
}

// Oct 2025 aerial, estimated edges in shop metres. Retain perimeter access
// and the strip of gravel between the shop lead and the storage ladder.
const apron:P2[] = [[-318,94],[-274,12],[-221,-29],[-163,-45],[85,-53],
  [204,-90],[410,-90],[410,23],[230,24],[73,32],[-169,41],[-267,64]];
const formation:P2[] = [[-269,26],[-228,-19],[-170,-39],[90,-46],[206,-85],
  [406,-85],[406,-3],[212,-3],[122,-7],[192,8],[383,8],[383,19],
  [174,20],[75,27],[-152,29],[-224,46],[-267,60]];

export function paintArmour(ctx:CanvasRenderingContext2D, bounds:readonly number[], x:number,y:number,size:number) {
  const [left,top,right,bottom]=bounds;
  if(bottom!==-6500 || right<1500 || left>2300) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x,y,size,size);
  ctx.clip();
  const scale=(size-1)/800;
  const pixel=([u,v]:P2)=>{
    const [a,b]=armourWorld([u,v]);
    return [x+.5+(a-left)*scale,y+.5+(b-top)*scale] as const;
  };
  function fill(points:P2[],colour:string) {
    ctx.beginPath();
    for(const point of points) ctx.lineTo(...pixel(point));
    ctx.fillStyle=colour;
    ctx.fill();
  }
  // Reset the former driveway pools inside the yard. The existing sheet
  // shader reads half to full alpha as the night pool mask.
  fill(apron,'#99988e');
  fill(formation,'#898377');
  ctx.globalCompositeOperation='destination-out';
  function pool(u:number,v:number,r:number,opacity:number) {
    const [a,b]=pixel([u,v]);
    const radius=r*scale;
    const light=ctx.createRadialGradient(a,b,0,a,b,radius);
    light.addColorStop(0,'rgba(0,0,0,'+opacity+')');
    light.addColorStop(1,'transparent');
    ctx.fillStyle=light;
    ctx.fillRect(a-radius,b-radius,2*radius,2*radius);
  }
  // Destination-out multiplies overlapping masks. Keep the closest pair
  // above the ground shader’s 0.49 alpha cutoff even at the mast centres.
  ctx.beginPath();
  for(const point of apron) ctx.lineTo(...pixel(point));
  ctx.clip();
  for(const [u,v] of armourMasts) pool(u,v+(v<-50 ? 23 : -17),66,.36);
  for(const u of [-80,86]) pool(u,0,43,.38);
  ctx.restore();
}
