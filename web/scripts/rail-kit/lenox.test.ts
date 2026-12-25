import { expect, it } from 'vitest';
import { Raycaster, Vector3, type Mesh } from 'three';
import { CAR_FLOOR } from '../../src/vignette/cq400';
import { lenox, studySite } from './lenox.preview';
import { loadFixture } from './preview';

function surface(m: Mesh, x: number, y: number, z: number, dy = -1) {
  m.updateMatrixWorld();
  return new Raycaster(new Vector3(x,y,z),new Vector3(0,dy,0)).intersectObject(m)[0]?.point.y;
}

for (const low of [false,true]) {
  it('lands both entrances on the adjustable cover and clears the portal, low=' + low, () => {
    const site = { base:9,left:-17,right:18,street:7.5 };
    const { station,lights,ground } = lenox(low,false,site);
    for (const z of [-12,149]) {
      expect(surface(station,8,30,z)).toBeGreaterThan(24);
      expect(surface(ground,3,19,z+17)).toBeCloseTo(16.5);
      expect(surface(station,3,15,z+17,1)).toBeCloseTo(16.5);
    }
    for (const x of [-6.8,7.4]) {
      expect(surface(ground,x,10,0,1)).toBeCloseTo(15.75);
      for (const z of [-241.5,269.5]) expect(surface(station,x,10,z,1)).toBeCloseTo(15.1);
    }
    expect(surface(station,-4,12,0)).toBeCloseTo(9+CAR_FLOOR);
    if (low) expect((station.geometry.attributes.position.count+
      lights.geometry.attributes.position.count)/3).toBeLessThanOrEqual(1800);
    expect(() => lenox(low,false,{...studySite,street:5})).toThrow(/section/);
  });
  it('opens the lab cut only on request and hides night fittings in the control, low=' + low, async () => {
    const params = new URLSearchParams('view=models&dev&kit=lenox');
    const fixture = (await loadFixture(params))!;
    for (const cut of [false,true]) {
      if (cut) params.set('section','');
      for (const before of [false,true]) {
        if (before) params.set('before','');
        else params.delete('before');
        const study = fixture(params,low,{value:0});
        const [ground,shell,lights] = study.meshes;
        expect(surface(ground,-6.8,1,0,1)).toBe(cut ? undefined : 5.75);
        expect(shell.visible).toBe(!before);
        expect(lights.visible).toBe(!before);
        expect(lights.geometry.drawRange.count).toBe(48*3);
        for (const x of [.35,1.65]) for (const z of [4,165])
          expect(surface(lights,x,12,z)).toBeCloseTo(11.12);
        study.setNight!(true);
        expect(lights.geometry.drawRange.count).toBe(Infinity);
        expect(lights.visible).toBe(!before);
      }
    }
  });
}
