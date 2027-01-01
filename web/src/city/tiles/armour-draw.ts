import { drawFan } from './armour-fan';
import { Matrix4, Mesh, type BufferGeometry } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder } from '../../vignette/geom';
import { buildArmourShopShell } from '../../models/landmarks/armour-shop';
import { drawArmourBuffer, silhouette } from '../../models/landmarks/armour-yard';
import { armourLayout, armourRailhead, armourWorld, drawArmourTrack } from './armour-track';
import { armourPair, armourParked, armourShuntAt, armourShuntId, indexedArmourCar } from './armour-stock';
import { landOriginY } from './upload';

export type ArmourOptions = { tier: 'low' | 'high'; pilot?: boolean };

export function armourCost({tier,pilot}: ArmourOptions) {
  if (pilot) return tier==='high' ? {bytes:256*1024,triangles:2250} : {bytes:128*1024,triangles:800};
  return tier==='high' ? {bytes:1572864,triangles:27000} : {bytes:704000,triangles:8100};
}

export function armourGeometry(options: ArmourOptions) {
  const {berths,pilotLine,rimMetres,shuntLine}=armourLayout();
  const distant=indexedArmourCar(false);
  const high=options.tier==='high';
  let shell: BufferGeometry | undefined;
  if(!options.pilot) {
    const cars=new Builder();
    silhouette(cars,new Matrix4(),true);
    const raw=cars.geometry();
    shell=mergeVertices(raw);
    raw.dispose();
  }
  const parked=(options.pilot ? [] : armourParked()).map(set=>({
    ...set,geometry:shell ?? distant,cab:high ? distant : undefined,
  }));
  const moving={id:armourShuntId,matrices:armourPair(options.pilot ? pilotLine : shuntLine,
    options.pilot ? rimMetres : armourShuntAt(0).metres),geometry:distant};
  const structure:{geometry: BufferGeometry; matrix:Matrix4; light:boolean}[]=[];
  if (!options.pilot) {
    const site=buildArmourShopShell(true,true);
    const [x,z]=armourWorld([0,0]);
    const matrix=new Matrix4().makeRotationY(-Math.atan2(.1522215,.9883464)).setPosition(x,landOriginY+249.6,z);
    for (const [i,child] of site.group.children.entries()) {
      if (!(child instanceof Mesh)) continue;
      const geometry=child.geometry as BufferGeometry;
      geometry.deleteAttribute('aSurface');
      structure.push({geometry:mergeVertices(geometry),matrix,light:i===1});
      geometry.dispose();
      child.material.dispose();
    }
    const stops=new Builder();
    for(const line of [...berths,shuntLine]) {
      const at=line.length-.48;
      drawArmourBuffer(stops,line,at,false,armourRailhead(line,at),false);
    }
    drawArmourTrack(stops,high,false);
    drawFan(stops,high);
    const geometry=stops.geometry();
    structure.push({geometry:mergeVertices(geometry),matrix:new Matrix4(),light:false});
    geometry.dispose();
  }
  const sets=[{...moving,cab:undefined},...parked].map(set=>({
    ...set, cars:set.matrices.map((_,i)=>set.cab && (i===0 || i===set.matrices.length-1) ? set.cab : set.geometry),
  }));
  const components=[...sets.flatMap(set=>set.cars),...structure.map(part=>part.geometry)];
  return {
    sets,moving,structure,
    vertices:components.reduce((n,g)=>n+g.attributes.position.count,0),
    indices:components.reduce((n,g)=>n+g.index!.count,0),
    releaseStatic() {
      for(const part of structure) part.geometry.dispose();
      structure.length=0;
      sets.length=0;
      shell?.dispose();
    },
    dispose() { distant.dispose(); },
  };
}
