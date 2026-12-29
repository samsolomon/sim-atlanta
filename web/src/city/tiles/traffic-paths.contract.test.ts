import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import data from './traffic-paths.json';

function inside([x,z]: number[]) {
  return x >= -1000 && x <= 3500 && z >= -11300 && z <= -6500;
}

it('accounts for all clipped source parts, including every rejection', () => {
  const rejected = readFileSync(new URL('../../../../docs/handoffs/buckhead-traffic-rejected.csv', import.meta.url),
    'utf8').trimEnd().split('\n').slice(1);
  expect(rejected).toHaveLength(4251);
  expect(rejected.filter(line => line.endsWith(',no compatible HPMS coverage'))).toHaveLength(148);
  const parts = [...data.paths, ...data.roads];
  const ids = [...parts.map(p => p.id), ...rejected.map(line => line.split(',')[0])];
  expect(new Set(ids).size).toBe(7193);
  expect(parts.every(p => p.points.every(inside) && p.points.some(([x,z]) =>
    x !== p.points[0][0] || z !== p.points[0][1]))).toBe(true);
  expect(data.release).toBe('2026-11-18.0');
});

it('keeps reported corridor totals, direction and non-ground spans separate', () => {
  expect(data.tiers).toEqual({ geometry: "reported", direction: "reported", aadt: "reported",
    directionalFlow: "inferred", traffic: "illustrative", signalTiming: "illustrative" });
  expect(data.hpmsYear).toBe(2024);
  expect(data.roads).toHaveLength(390);
  expect(data.roads.every(r => r.route && Number.isInteger(r.aadt) && r.aadt > 0 &&
    ['forward','reverse','both'].includes(r.direction) && [1,2,4].includes(r.facility))).toBe(true);
  expect(data.roads.filter(r => r.grade !== 'ground')).toHaveLength(50);
  for (const name of ['Peachtree Road','Piedmont Road','Lenox Road','Roswell Road','West Paces Ferry Road',
    'Sidney Marcus Boulevard','T Harvey Mathis Parkway','Northeast Expressway']) {
    expect(data.roads.some(r => r.name?.startsWith(name) && r.grade === 'ground'), name).toBe(true);
  }
  expect(data.roads.some(r => r.name?.startsWith('Lenox Road') && r.grade === 'is_tunnel')).toBe(true);
});

it('covers both freeway directions and the tertiary stretch of Lenox Road', () => {
  function metres(name: string, direction = 0, tertiary = false) {
    let sum = 0;
    for (const r of data.roads) {
      if (!r.name?.startsWith(name) || (tertiary && r.roadClass !== 'tertiary')) continue;
      const dz = r.points.at(-1)![1] - r.points[0][1];
      if (direction && (r.direction !== 'forward' || direction * dz <= 0)) continue;
      r.points.slice(1).forEach(([x,z],i) => {
        const [a,b] = r.points[i];
        sum += Math.hypot(x-a,z-b);
      });
    }
    return Math.round(sum);
  }
  for (const sign of [-1,1]) {
    expect(metres('T Harvey Mathis Parkway',sign)).toBeGreaterThan(2700);
    expect(metres('Northeast Expressway',sign)).toBeGreaterThan(1300);
  }
  expect(metres('Lenox Road')).toBe(5390);
  expect(metres('Lenox Road',0,true)).toBeGreaterThan(2800);
});

it('preserves sidewalk and aisle coverage and mapped signal nodes', () => {
  function metres(kind: string) {
    let total = 0;
    for (const path of data.paths) if (path.kind === kind) {
      path.points.slice(1).forEach(([x,z],i) => {
        const [a,b] = path.points[i];
        total += Math.hypot(x-a,z-b);
      });
    }
    return Math.round(total);
  }
  expect(metres('sidewalk')).toBe(84411);
  expect(metres('parking_aisle')).toBe(53122);
  expect(data.signals).toHaveLength(104);
  expect(new Set(data.signals.map(([id]) => id)).size).toBe(104);
  expect(data.signals.every(([id,x,z]) => Number.isSafeInteger(id) && inside([x,z]))).toBe(true);
});
