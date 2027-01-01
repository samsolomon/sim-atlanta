import { Matrix4, Vector3 } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAR_GAP, CAR_LENGTH, cq400DistantGeometry, cq400Geometry, LINE_COLORS } from '../../vignette/cq400';
import type { Line } from '../../vignette/geom';
import { armourLayout, armourRailhead } from './armour-track';

export const armourPairLength = 2*CAR_LENGTH+CAR_GAP;

const wheelBase = [-7.75,7] as const;
const berthMargin = 8;

export const armourShuntId = 'illustrative:yard:armour-shunt';
// Stagger six-car sets along the parallel storage runs, east of the final points.
// Keep the siding free for the moving pair.
const setbacks = [38,9,55,23,14,46,63,8];
export const armourParked = () => armourLayout().berths.map((line,i)=>{
  const end = line.length - setbacks[i] - CAR_LENGTH/2;
  return {
    id: 'illustrative:yard:armour-storage-'+(i+1),
    matrices: Array.from({length:6},(_,j)=>
      armourCarMatrix(line,end-(5-j)*(CAR_LENGTH+CAR_GAP),j<3 ? -1 : 1)),
  };
});

export function armourCarModel(high: boolean) {
  return high ? cq400Geometry({cab:true,u0:0,u1:.5},LINE_COLORS.blue) : cq400DistantGeometry();
}

export function indexedArmourCar(high: boolean) {
  const source = armourCarModel(high);
  // The fixture is drawn inside the North Line mesh, with the same vertex
  // colours as the lab. Shader-only role markers can share those vertices.
  source.deleteAttribute('aKind');
  const indexed = mergeVertices(source);
  source.dispose();
  return indexed;
}

/** Use the length-indexed rail at each bogie. The rotations stay with the
 * physical set during reversal, while the movement direction changes. */
export function armourCarMatrix(line: Line, centre: number, direction: 1 | -1, out = new Matrix4()) {
  function bogie(local: number) {
    const metres = centre+local*direction;
    const {x,z}=line.at(metres);
    return new Vector3(x,armourRailhead(line,metres),z);
  }
  const rear=bogie(wheelBase[0]),front=bogie(wheelBase[1]);
  const forward=new Vector3().subVectors(front,rear).normalize();
  const right=new Vector3(0,1,0).cross(forward).normalize();
  const vertical=new Vector3().crossVectors(forward,right);
  return out.makeBasis(right,vertical,forward)
    .setPosition(rear.lerp(front,-wheelBase[0]/(wheelBase[1]-wheelBase[0])));
}

export function armourPair(line: Line, metres: number) {
  const halfSpacing=(CAR_LENGTH+CAR_GAP)/2;
  return [armourCarMatrix(line,metres-halfSpacing,-1),armourCarMatrix(line,metres+halfSpacing,1)] as const;
}

export function armourPilotCars(metres = armourLayout().rimMetres) {
  return armourPair(armourLayout().pilotLine,metres);
}

// One out-and-back per four scene hours. Hold the stopped pair in its
// storage road between moves. Smooth acceleration peaks below 2 m/s.
export function armourShuntAt(ms: number) {
  const {shuntLine,rimMetres}=armourLayout();
  const eastStop=shuntLine.length-armourPairLength/2-berthMargin;
  const westStop=rimMetres+armourPairLength/2+berthMargin;
  const moveSeconds=1.5*(eastStop-westStop)/1.8;
  const cycle=4*60*60;
  const t=((ms/1000)%cycle+cycle)%cycle;
  const returned=t>moveSeconds+45;
  const progress=Math.min(1,(t-(returned ? moveSeconds+45 : 0))/moveSeconds);
  const f=progress*progress*(3-2*progress);
  return { metres: returned ? westStop+(eastStop-westStop)*f : eastStop+(westStop-eastStop)*f,
    moving: progress>0 && progress<1, eastbound: returned };
}
