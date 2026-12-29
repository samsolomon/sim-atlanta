import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { railSection, branches, branchLine } from './buckhead-track';
import { bed, cross, mains } from './north-track';

it.each(['RED','GOLD'] as const)('keeps %s on the bore axes with continuous, bounded grades', route => {
  for (const [side, path] of branches[route].entries()) {
    const clock = branchLine(mains[side],route,side);
    const [x,z] = path[0];
    expect(z).toBe(-7761);
    expect(x).toBeCloseTo(cross(mains[side].pts,z),3);
    expect(path[0][2]-323.8).toBeCloseTo(bed(z),3);
    for (let i=1; i<path.length; i++) {
      const [a,b,h] = path[i-1], [u,v,k] = path[i];
      expect(v).toBeLessThan(b);
      expect(Math.abs(cross(clock.pts,v)-u)).toBeLessThan(.001);
      expect(Math.abs(k-h)/Math.hypot(u-a,v-b), JSON.stringify([route,side,b,v])).toBeLessThan(.03201);
      expect(u).toBeLessThanOrEqual(3500);
      expect(v).toBeGreaterThanOrEqual(-11300);
    }
  }
});

it('meets both offsets and the shared bed at every signed median control', () => {
  const source = new URL('../../../../pipeline/prototypes/ga400/median.csv',import.meta.url);
  const rows = readFileSync(source,'utf8').trim().split('\n').slice(1).filter(row=>!row.endsWith(','));
  expect(rows).toHaveLength(227);
  for (const row of rows) {
    const [,x,z,tx,tz,,,,west,,,east,,,,,,level] = row.split(',').map(Number);
    for (const side of ['left','right'] as const) {
      const w = side==='left' ? west : east;
      const p = railSection('RED',z+tx*w)[side];
      expect(Math.abs(p.x-(x-tz*w))).toBeLessThan(.02);
      expect(p.bed+323.8).toBeCloseTo(level,5);
    }
  }
});

it('spreads the southwest Lenox turns across the approach and portal', () => {
  for (const path of branches.GOLD) {
    const bearing = (a:number[],b:number[])=>Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI;
    const head = path.findIndex(p=>p[1]<=-10010);
    const end = path.findIndex(p=>p[1]<=-10066);
    expect(end-head).toBeGreaterThan(15);
    for (let i=head;i<end;i++) {
      const turn=bearing(path[i],path[i+1])-bearing(path[i-1],path[i]);
      expect(Math.abs(turn)).toBeLessThan(1);
    }
  }
});

it('cuts each mapped track at its own first board intersection', () => {
  for (const [i,path] of branches.RED.entries()) {
    const [x,z] = path.at(-1)!;
    expect(z).toBe(-11300);
    expect(x).toBeCloseTo([2023.114,2027.664][i],3);
  }
  for (const [i,path] of branches.GOLD.entries()) {
    const [x,z] = path.at(-1)!;
    expect(x).toBe(3500);
    expect(z).toBeCloseTo([-10435.258,-10419.744][i],3);
  }
  for (const z of [-10420, -7700, NaN]) expect(()=>railSection('GOLD',z)).toThrow();
});

it('shares each approach exactly until its own turnout and clears Gold at the west flyover', () => {
  for (const [i,z] of [-8677.464,-8658.516].entries()) {
    const approach = (p:number[][]) => p.filter(q=>q[1]>=z);
    expect(approach(branches.RED[i])).toEqual(approach(branches.GOLD[i]));
    expect(approach(branches.RED[i]).at(-1)![1]).toBe(z);
  }
  for (const side of ['left','right'] as const) {
    let lo=-9200, hi=-9090;
    for(let i=0;i<30;i++) {
      const z=(lo+hi)/2;
      if(railSection('RED',z).left.x>railSection('GOLD',z)[side].x) lo=z;
      else hi=z;
    }
    const upper=railSection('RED',lo).left, lower=railSection('GOLD',lo)[side];
    expect(upper.x).toBeCloseTo(lower.x,4);
    expect(upper.bed-1.45-lower.head-3.92).toBeGreaterThan(.9);
  }
});

it('uses a common platform grade on normals even on the oblique Lenox alignment', () => {
  for (const [route,x,z,dx,dz,half,head,grade] of [
    ['RED',2138.31,-10586.68,-.4324,-.9017,80,291.07,-.00863],
    ['GOLD',3143,-10205,.8518,-.52399,107,277.20,0],
  ] as const) {
    for (let s=-half;s<=half;s++) for (const side of ['left','right'] as const) {
      let t=z+s*dz;
      for(let i=0;i<6;i++) {
        const p=railSection(route,t)[side];
        t-=(dx*(p.x-x)+dz*(p.z-z)-s)/(dx*p.dx/p.dz+dz);
      }
      const p=railSection(route,t)[side];
      expect(Math.abs(p.head+323.8-head-grade*s)).toBeLessThan(.01);
      expect(p.head-p.bed).toBeCloseTo(.07,8);
      expect(Math.hypot(p.dx,p.dz)).toBeCloseTo(1,8);
      expect(p.dz).toBeLessThan(0);
    }
  }
});
