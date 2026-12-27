import { expect, it } from 'vitest';
import { Mesh, Raycaster, Vector3 } from 'three';
import { CAR_FLOOR, CAR_GAP, CAR_LENGTH } from '../../src/vignette/cq400';
import { lindbergh, section } from './lindbergh.preview';
import { mains, pocket, pocketPath } from './pocket';
import { loadFixture } from './preview';
import { gauge } from './turnout';

function top(mesh: Mesh, x: number, z: number, y: number) {
  mesh.updateMatrixWorld();
  return new Raycaster(new Vector3(x,y,z), new Vector3(0,-1,0)).intersectObject(mesh)[0]?.point.y;
}

it('connects both NX ends to both running lines without a yard leg', () => {
  const nx = pocket[429222946];
  expect(Object.keys(pocket)).toEqual(['429222946','429222947','429222948','429222949','429222950']);
  const length = nx.slice(1).reduce((sum,[x,z],i) => sum+Math.hypot(x-nx[i][0],z-nx[i][1]),0);
  expect(length).toBeCloseTo(292.9,0);
  expect(length - 6*CAR_LENGTH - 5*CAR_GAP).toBeGreaterThan(150);
  for (const left of [0,1] as const) for (const right of [0,1] as const) {
    const path = pocketPath(left,right);
    expect(path[0]).toBe(mains[left][0]);
    expect(path.at(-1)).toBe(mains[right].at(-1));
    expect(path.filter(p => nx.includes(p))).toEqual(nx);
    for (let i = 1; i < path.length; i++) {
      expect(path[i][1]).toBeGreaterThan(path[i-1][1]);
      expect([...mains,...Object.values(pocket)].some(line =>
        line.some((p,j) => p === path[i-1] && line[j+1] === path[i]))).toBe(true);
    }
  }
});

for (const low of [false,true]) {
  it('places separate lips, keeps the tracks clear and fits the Low budget, low=' + low, () => {
    const { station, lights } = lindbergh(low,false,{...section,base:10,street:7,left:-18,right:19});
    for (const z of [-94,0,94]) {
      for (const x of [-4,8.3]) expect(top(station,x,z,12)).toBeCloseTo(10+CAR_FLOOR+.01);
      for (const x of [-3.5,4,9,13]) expect(top(station,x,z,12)).toBeCloseTo(10+CAR_FLOOR);
      for (const x of [-6,6.3]) expect(top(station,x,z,14.4)).toBeUndefined();
    }
    expect(top(station,0,14,30)).toBeGreaterThan(24);
    const cost = station.geometry.attributes.position.count / 3;
    expect(Object.values<number>(station.userData.parts).reduce((a,b) => a+b)).toBe(cost);
    if (low) expect(cost+lights.geometry.attributes.position.count/3).toBeLessThanOrEqual(1800);
    expect(() => lindbergh(low,false,{...section,right:13})).toThrow(/clearance/);
  });

  it('draws steel at each branch and through the bend on both sides of NX, low=' + low, async () => {
    const params = new URLSearchParams('view=models&dev&kit=lindbergh');
    const build = (await loadFixture(params))!;
    const after = build(params,low,{value:0});
    params.set('before','');
    const before = build(params,low,{value:0});
    const rail = after.meshes[2];
    const added = (rail.geometry.attributes.position.count-before.meshes[2].geometry.attributes.position.count)/3;
    const positions = rail.geometry.attributes.position;
    let guards = 0;
    for (let i = 0; i < positions.count; i += 3) {
      if (Math.abs(positions.getY(i)+.01) > 1e-5) continue;
      expect(Math.hypot(positions.getX(i+1)-positions.getX(i),
        positions.getZ(i+1)-positions.getZ(i))).toBeCloseTo(4.8,3);
      guards++;
      i += 3; // second triangle of this check rail
    }
    expect(guards).toBe(12);
    expect(added).toBeGreaterThan(0);
    if (low) expect(added).toBeLessThanOrEqual(2000);
    for (const line of Object.values(pocket)) {
      for (let i = 1; i < line.length; i++) {
        const [x,z] = line[i-1], [u,v] = line[i];
        const width = Math.hypot(1,(u-x)/(v-z))*gauge/2;
        for (const sign of [-1,1]) {
          const sx = (x+u)/2 + sign*width, sz = (z+v)/2;
          expect(top(rail,sx,sz,2)).toBeCloseTo(0,4);
        }
      }
    }
    expect(top(before.meshes[2],-3-gauge/2,270.92,2)).toBeUndefined();
    after.setNight!(true);
    expect(after.meshes[3].visible).toBe(true);
    before.setNight!(true);
    expect(before.meshes[3].visible).toBe(false);
  });
}
