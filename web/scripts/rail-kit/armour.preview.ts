import * as THREE from 'three';
import { Builder, compactAttributes } from '../../src/vignette/geom';
import { drawLead, drawYard, ladder, parked } from './armour';
import type { Fixture } from './preview';

const armour: Fixture = (params,low,night) => {
  const yard = ladder(params.has('mirror') ? -1 : 1);
  const floor = new Builder(), steel = new Builder();
  floor.box(62,.5,550,0,-.43,-210,'#a49681');
  for (const x of [-14,14]) {
    floor.box(4,.08,550,x,-.14,-210,'#c6ba9f');
    floor.box(9,.15,550,x*1.65,-.105,-210,'#74855f');
  }
  const material = new THREE.MeshLambertMaterial({vertexColors:true});
  function mesh(b: Builder,name: string) {
    const m = new THREE.Mesh(compactAttributes(b.geometry({byteNormals:true})),material);
    m.castShadow = m.receiveShadow = true;
    m.name = name;
    return m;
  }
  const lamps = new Builder();
  const meshes: THREE.Mesh[] = [mesh(floor,'Study apron')];
  drawLead(steel,low);
  if (!params.has('before')) {
    drawYard(steel,yard,low);
    for (const x of [-10,10]) for (const z of [-60,-190,-320,-430]) {
      steel.box(.26,14.18,.26,x,6.91,z,'#606368');
      steel.box(.65,.48,3,x,14,z,'#464d56');
      for (const dz of [-1,0,1]) lamps.box(.56,.16,.77,x,13.7,z+dz,'#fff0d1');
    }
    const light = new THREE.Mesh(compactAttributes(lamps.geometry({byteNormals:true})),
      new THREE.MeshBasicMaterial({vertexColors:true}));
    light.name = 'Yard lamps';
    light.visible = !!night.value;
    meshes.push(mesh(steel,'Armour ladder'), light, ...parked(yard,night));
  } else meshes.push(mesh(steel,'Study lead'));
  return {title:'Armour Yard · Illustrative parked trains',meshes,
    setNight(on) { for (const mesh of meshes) if (mesh.name === 'Yard lamps') mesh.visible = on; }};
};
export default armour;
