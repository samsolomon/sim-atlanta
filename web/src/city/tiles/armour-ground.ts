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
  '0/40/31':floor(1549,-6701,1551,-6699,254.85),
  '0/41/31':floor(2299,-6701,2301,-6649,249.7),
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
    const height=Math.round((patch.floor(x,z)-landOriginY)*unitsPerMetre);
    p[i+1]=Math.min(height,p[i+1]);
  }
}
