import { expect, it } from 'vitest';
import { Raycaster, Vector3, type Mesh } from 'three';
import { approaches, exits } from './canterbury.preview';
import { loadFixture } from './preview';
import { gauge } from './turnout';

function roof(mesh: Mesh,x:number,z:number) {
  return new Raycaster(new Vector3(x,3,z),new Vector3(0,-1,0)).intersectObject(mesh)[0]?.point.y;
}

for (const low of [false,true]) {
  it('continues the four K3 ports across the bend on both rails, low='+low, async () => {
    const q = new URLSearchParams('view=models&dev&kit=canterbury');
    const build = (await loadFixture(q))!;
    const [extra,track] = build(q,low,{value:0}).meshes;
    expect(extra.visible).toBe(true);
    expect(exits.map(e=>[e.port.id,e.way])).toEqual([
      ['945507928/north','9254055'],['945507928/400','9250447'],
      ['2074265178/north','9254401'],['2074265178/400','197132766'],
    ]);
    for (const side of [-1,1]) {
      const x = side*(2.4+gauge/2), z = side*11.25;
      expect(roof(extra,x,z)).toBeCloseTo(.0425);
      expect(roof(track,x,z)).toBeCloseTo(.07);
    }
    for (const {cuts,port,leg,way} of exits) {
      expect(cuts[0]).toEqual([port.x,port.z]);
      expect(extra.userData.parts['piers '+way] !== undefined).toBe(leg==='400');
      for (const side of [-1,1]) {
        const u = side*gauge/2;
        expect(roof(track,port.x+u,port.z+.05)).toBeCloseTo(port.railhead);
        expect(roof(extra,port.x+u,port.z-.05)).toBeCloseTo(port.railhead);
        for (let i=1;i<cuts.length;i++) {
          const [x,z] = cuts[i-1], [a,c] = cuts[i];
          expect(c).toBeLessThan(z);
          const k = Math.hypot(1,(x-a)/(z-c));
          expect(roof(extra,(x+a)/2+u*k,(z+c)/2)).toBeCloseTo(port.railhead);
        }
      }
    }
    const triangles = extra.geometry.attributes.position.count/3;
    expect(Object.values<number>(extra.userData.parts).reduce((a,b)=>a+b,0)).toBe(triangles);
    if (low) expect(triangles+track.geometry.attributes.position.count/3).toBeLessThanOrEqual(1500);
    q.set('before','');
    expect(build(q,low,{value:1}).meshes[0].visible).toBe(false);
  });

  it('adjusts only the support drop and rejects a missing bearing envelope, low='+low, () => {
    const mesh = approaches(low,9);
    mesh.geometry.computeBoundingBox();
    expect(mesh.geometry.boundingBox!.min.y).toBeCloseTo(-9);
    for (const {port} of exits)
      expect(roof(mesh,port.x+gauge/2,port.z-.05)).toBeCloseTo(port.railhead);
    for (const bad of [NaN,2,Infinity]) expect(()=>approaches(low,bad)).toThrow(/pier/);
  });
}
