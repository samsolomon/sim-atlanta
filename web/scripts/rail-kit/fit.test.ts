import { expect, it } from 'vitest';
import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { CAR_FLOOR, CAR_LENGTH, CAR_WIDTH } from '../../src/vignette/cq400';
import { study } from './buckhead.preview';
import { lenox, studySite } from './lenox.preview';
import { medianStation } from './station-forms';
import { boardingEdges } from './access';
import { ladder, trainLength } from './armour';
import armour from './armour.preview';
import fit from './fit.preview';
import { trackPort, gauge } from './turnout';

function hit(mesh: Mesh, x:number, z:number, y=25, dy=-1) {
  mesh.updateMatrixWorld();
  return new Raycaster(new Vector3(x,y,z),new Vector3(0,dy,0)).intersectObject(mesh);
}
function top(m:Mesh, x:number, z:number, y=25) {
  return hit(m,x,z,y)[0]?.point.y;
}

it('rejects non-finite or fouled berths including the spare road',()=>{
  expect(()=>ladder(1,undefined,7)).toThrow(/exclusion/);
  expect(()=>ladder(1,undefined,11)).toThrow(/berth/);
  for (const length of [NaN,Infinity,157.8]) expect(()=>ladder(1,[310,180,length])).toThrow(/berth/);
});

for (const low of [true,false]) {
  function station(site:string, before=false) {
    return fit(new URLSearchParams('site='+site+(before?'&before':'')), low, {value:0});
  }
  for (const site of ['buckhead','lenox','lindbergh'] as const) {
    it('keeps six bodies inside physical, unassigned lips at '+site+' low='+low,()=>{
      const mesh = station(site).meshes.find(m=>m.userData.parts)!;
      const edges = boardingEdges(site);
      expect(mesh.userData.edges).toEqual(edges);
      expect(edges.length).toBe(site==='lindbergh'?3:2);
      for (const edge of edges) {
        expect(edge.service).toBeNull();
        expect(edge.end-edge.start).toBeGreaterThan(trainLength);
        expect(Math.abs(edge.x-edge.track)-CAR_WIDTH/2).toBeCloseTo(.13);
        for (const z of [edge.start+.1,-trainLength/2,1,trainLength/2,edge.end-.1]) {
          expect(top(mesh,edge.x+.02*edge.side,z,2)).toBeCloseTo(CAR_FLOOR,1);
          expect(top(mesh,edge.x-.02*edge.side,z,2)).toBeUndefined();
        }
      }
    });
  }
  it('shows the night fittings past their housings from the study cameras, low='+low,()=>{
    // Targets, eye directions and orbit from the matched sheets.
    function visible(site:string, target:number[], direction:number[], point:number[]) {
      const study = station(site);
      study.setNight!(true);
      for (const m of study.meshes) m.updateMatrixWorld();
      const eye = new Vector3().fromArray(direction).setLength(150).add(new Vector3().fromArray(target));
      const ray = new Raycaster(eye,new Vector3().fromArray(point).sub(eye).normalize());
      const first = ray.intersectObjects(study.meshes.filter(m=>m.visible))[0];
      expect(first?.object.name).toBe('Night fittings');
      expect(first.point.distanceTo(new Vector3().fromArray(point))).toBeLessThan(.05);
    }
    visible('buckhead',[0,4,-103],[.49,.67,1],[40.2,9.98,-79.56]);
    visible('buckhead',[0,6,181],[1,1,.53],[31.48,10.96,170]);
    visible('lenox',[13,8,0],[.37,.21,1],[21,9.68,5.18]);
    visible('lenox',[15,7,161],[1,.62,.55],[21,9.68,166.18]);
    visible('lindbergh',[0,3,70],[.48,.64,1],[-14.6,3.98,102.44]);
    visible('lindbergh',[0,1,151],[.16,.66,1],[-14.6,3.98,154.44]);
  });
  it('tracks asymmetric road edges and a wider cover, low='+low,()=>{
    const {context} = medianStation({...study,
      west:{...study.west,landing:39}, east:{...study.east,landing:31}},low,true);
    for(const z of [169.75,196.25]) {
      expect(top(context,-38,z)).toBeCloseTo(6.21);
      expect(top(context,33,z)).toBeUndefined();
    }
    const {ground} = lenox(low,false,{...studySite,right:18},true);
    expect(top(ground,20,3,8)).toBeCloseTo(6.54);
    expect(top(ground,28,3,8)).toBeCloseTo(6.5);
    expect(top(ground,35,3,8)).toBeCloseTo(6.42);
  });
  it('joins both bridge landings and reaches both Peachtree sidewalks, low='+low,()=>{
    const [context] = station('buckhead').meshes;
    const [before] = station('buckhead',true).meshes;
    for (const sign of [-1,1]) {
      expect(top(before,sign*44,-103)).toBeUndefined();
      for (const x of [37.2,41,43,52]) expect(top(context,sign*x,-103)).toBeCloseTo(6.1);
      for (const z of [-142,-110,-98,-65]) expect(top(context,sign*39,z)).toBeCloseTo(6.1);
      expect(top(context,1,sign<0?162:202)).toBeCloseTo(6.16);
    }
  });
  it('leaves clear vestibules, lateral walks and kerb openings at both Lenox doors, low='+low,()=>{
    const [ground,hall] = station('lenox').meshes;
    for(const z of [-12,149]) {
      expect(hit(hall,8,z+10,7,1)[0].point.y).toBeCloseTo(9.15);
      for(const x of [16.5,19,23,26.5,30,37])
        expect(top(ground,x,z+15,8)).toBeCloseTo(x<18?6.54:x===30?6.42:6.5);
      expect(top(ground,26.5,z+9)).toBeCloseTo(6.65);
    }
  });
  it('steps down outside NX without covering the throat, low='+low,()=>{
    const [,ground] = station('lindbergh').meshes;
    for(const s of [-1,1]) {
      expect(top(ground,16*s,73)).toBeCloseTo(7.54);
      expect(top(ground,19*s,138)).toBeGreaterThan(top(ground,19*s,202));
      expect(top(ground,14.4*s,150)).toBeCloseTo(-.03);
    }
    for(let z=96;z<210;z+=4) for(let x=-10;x<=10;x+=2) expect(top(ground,x,z)).toBeCloseTo(-.18);
  });
  for(const hand of [-1,1] as const) it('chains a single bed, continuous steel and two clear sets, hand='+hand+' low='+low,()=>{
    const y = ladder(hand);
    const seen = new Set(['4283507018']);
    for (const edge of y.edges) {
      expect(seen.has(edge.from)).toBe(true);
      expect(seen.has(edge.to)).toBe(false);
      expect(edge.uses).toHaveLength(0);
      expect(edge.length).toBeGreaterThan(0);
      seen.add(edge.to);
    }
    expect(seen.has('4283507019')).toBe(true);
    for(const r of y.roads) expect(seen.has(r.port.id+'/stop')).toBe(true);
    const {meshes,setNight} = armour(new URLSearchParams(hand<0?'mirror':''),low,{value:0});
    const [,track,lamps,...cars] = meshes;
    expect(lamps.visible).toBe(false);
    setNight!(true);
    expect(lamps.visible).toBe(true);
    expect(cars).toHaveLength(12);
    for (const z of [35.99,36.01,64]) expect(top(track,gauge/2,z)).toBeCloseTo(0);
    const {x,z} = trackPort(y.one,'north');
    expect(trackPort(y.two,'stem')).toMatchObject({x,z});
    for(const t of [y.one,y.two]) {
      expect(hit(track,hand*.08,t.z-3.42).filter(h=>Math.abs(h.point.y+.07)<.001)).toHaveLength(1);
      for(const sign of [-1,1]) for(const dz of [-.01,.01])
        expect(top(track,sign*gauge/2,t.z-112+dz)).toBeCloseTo(0);
    }
    for(const road of y.roads) {
      for(const sign of [-1,1]) for(const dz of [-.01,.01]) {
        expect(top(track,road.port.x+sign*gauge/2,road.port.z+dz)).toBeCloseTo(0);
        expect(top(track,road.x+sign*gauge/2,road.start+dz)).toBeCloseTo(0);
      }
      expect(top(track,road.x,road.stop)).toBeGreaterThan(1);
      const set = cars.filter(m=>m.userData.berth===road.port.id);
      expect(set.length).toBe(road.occupied?6:0);
      for(const [i,m] of set.entries()) {
        expect(m.userData.truth).toBe('illustrative');
        expect(m.userData.card).toContain('Illustrative');
        expect(m.position.x).toBe(road.x);
        expect(m.position.z-CAR_LENGTH/2).toBeGreaterThanOrEqual(road.stop+8);
        expect(m.position.z+CAR_LENGTH/2).toBeLessThanOrEqual(road.start-8);
        // Shared CQ400 bellows intentionally interlock by 5 cm.
        if(i) expect(new Box3().setFromObject(set[i-1]).max.z-new Box3().setFromObject(m).min.z).toBeCloseTo(.05);
      }
    }
  });
}
