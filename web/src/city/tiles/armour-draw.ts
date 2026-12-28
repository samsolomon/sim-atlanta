import { Matrix4, Mesh, type BufferGeometry } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder } from '../../vignette/geom';
import { buildArmourShopShell } from '../../models/landmarks/armour-shop';
import { drawArmourBuffer } from '../../models/landmarks/armour-yard';
import { armourBerths, armourPilotLine, armourRailhead, armourRimMetres, armourShuntLine, armourWorld } from './armour-track';
import { LOW_PARKED_PAIRS, armourPair, armourParked, armourShuntAt, armourShuntId, indexedArmourCar } from './armour-stock';
import { landOriginY } from './upload';

export type ArmourOptions = { tier: 'low' | 'high'; pilot?: boolean };

export function armourCost({tier,pilot}: ArmourOptions) {
  if (pilot) return tier==='high' ? {bytes:256*1024,triangles:2250} : {bytes:128*1024,triangles:800};
  return tier==='high' ? {bytes:1572864,triangles:27000} : {bytes:655360,triangles:6200};
}

export function armourGeometry(options: ArmourOptions) {
  const distant=indexedArmourCar(false);
  let detailed=!options.pilot && options.tier==='high' ? indexedArmourCar(true) : undefined;
  const parked=(options.pilot ? [] : armourParked.slice(0,options.tier==='low' ? LOW_PARKED_PAIRS : 4))
    .map((berth,i)=>({id:berth.id,matrices:armourPair(berth.line,berth.centre),geometry:i===1 && detailed ? detailed : distant}));
  const moving={id:armourShuntId,matrices:armourPair(options.pilot ? armourPilotLine : armourShuntLine,
    options.pilot ? armourRimMetres : armourShuntAt(0).metres),geometry:distant};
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
    for(const line of [...armourBerths,armourShuntLine]) {
      const at=line.length-.48;
      drawArmourBuffer(stops,line,at,false,armourRailhead(line,at),false);
    }
    const geometry=stops.geometry();
    structure.push({geometry:mergeVertices(geometry),matrix:new Matrix4(),light:false});
    geometry.dispose();
  }
  const sets=[moving,...parked];
  const components=[...sets.flatMap(set=>set.matrices.map(()=>set.geometry)),...structure.map(part=>part.geometry)];
  return {
    sets,moving,structure,
    vertices:components.reduce((n,g)=>n+g.attributes.position.count,0),
    indices:components.reduce((n,g)=>n+g.index!.count,0),
    releaseStatic() {
      for(const part of structure) part.geometry.dispose();
      structure.length=0;
      sets.length=0;
      detailed?.dispose();
      detailed=undefined;
    },
    dispose() { distant.dispose(); },
  };
}
