import { describe, expect, it } from 'vitest';
import { Mesh, MeshLambertMaterial } from 'three';
import { Builder } from '../vignette/geom';
import { boxesFromObject, roofFromWall } from './far-board';
import { areaPaint, capRing, paperGroundY } from './placeholder.node';

it('uses a neutral roof when only a green wall was sampled and keeps an authored green roof', () => {
  const wall = (builder: Builder) => builder.quad([0, 0, 0], [0, 8, 0], [6, 8, 0], [6, 0, 0], '#638841');
  const material = new MeshLambertMaterial({ vertexColors: true });
  const shell = new Builder();
  wall(shell);
  const walls = new Mesh(shell.geometry(), material);
  const [box] = boxesFromObject(walls, walls);
  expect(box.g).toBeGreaterThan(box.r);
  expect(box.roof?.g).toBe(box.roof?.r);
  const paint = areaPaint(walls)!;
  expect(paint[1]).toBeGreaterThan(paint[0]);
  expect(paint.slice(3)).toEqual([paint[3], paint[3], paint[3]]);

  const capped = new Builder();
  wall(capped);
  capped.quad([0, 8, 0], [0, 8, 4], [6, 8, 4], [6, 8, 0], '#638841');
  const planted = new Mesh(capped.geometry(), material);
  expect(boxesFromObject(planted, planted)[0].roof?.g).toBeGreaterThan(box.r);
  expect(areaPaint(planted)?.slice(3)).toEqual(paint.slice(0, 3));
  planted.userData.farRoofColour = '#b9b3a6';
  const roof = boxesFromObject(planted, planted)[0].roof!;
  expect(roof.r).toBeGreaterThan(roof.g);
  expect(areaPaint(planted)?.slice(3)).toEqual([Math.round(roof.r * 255), Math.round(roof.g * 255), Math.round(roof.b * 255)]);
  const glass = { r: 0.2, g: 0.39, b: 0.37 };
  expect(roofFromWall(glass)).toEqual(glass);
});

describe('placeholder bake rings', () => {
  it('caps a ring the simplifier cannot shrink (review: it hung the bake)', () => {
    // 59 vertices 2 m apart with z alternating 1 and 0.01, then (120, 0) and (60, −1): at 1.5 m and
    // above the simplifier would keep only two points and so returns its input.
    const ring: [number, number][] = [[0, 0]];
    for (let i = 1; i <= 59; i++) ring.push([i * 2, i % 2 ? 1 : 0.01]);
    ring.push([120, 0], [60, -1]);
    const capped = capRing(ring);
    expect(capped.length).toBeGreaterThanOrEqual(3);
    expect(capped.length).toBeLessThanOrEqual(40);
    // It still spans the footprint.
    const xs = capped.map(p => p[0]);
    expect(Math.min(...xs)).toBeLessThan(1);
    expect(Math.max(...xs)).toBeGreaterThan(119);
  });

  it('leaves a ring within the cap alone', () => {
    const square: [number, number][] = [[0, 0], [10, 0], [10, -10], [0, -10]];
    expect(capRing(square)).toEqual(square);
  });
});

it('keeps the paper ground at scene height over a hole in the drawn ground', () => {
  const area = {
    terrainAt: () => null,
    grid: { sample: () => 304.8, manifest: { vertical: { sceneZeroNavd88M: 323.8 } } },
  } as unknown as Parameters<typeof paperGroundY>[0];
  const bounds = { minX: -1000, maxX: 1800, minZ: -2500, maxZ: -1700 } as Parameters<typeof paperGroundY>[1];
  // The grid reads absolute metres: 304.8 m above sea level is 19 m below scene zero, not a 305 m spike.
  expect(paperGroundY(area, bounds, -880, -1820)).toBeCloseTo(-19);
});
