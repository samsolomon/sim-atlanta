import * as THREE from 'three';
import { Builder, compactAttributes } from '../../src/vignette/geom';
import { cq400Geometry, cq400Material, LINE_COLORS } from '../../src/vignette/cq400';
import type { Fixture } from './preview';

// Local block studies only. Railhead at y=0. No service assignment,
// site placement, lamps, advertising or operator markings.
export const stone = '#c1b9a9', roof = '#4b575d', glass = '#638087', street = '#a7a18e';
export function block(b: Builder, x: number, z: number, width: number, length: number,
  base: number, top: number, colour: string) {
  b.box(width, top - base, length, x, (top + base) / 2, z, colour);
}

// Transverse roof profile extruded over an entrance. The silhouette
// alone distinguishes the vaulted and folded studies at this stage.
export function ridge(b: Builder, x: number, z: number, length: number, profile: [number, number][]) {
  for (let i = 1; i < profile.length; i++) {
    const [a, y] = profile[i - 1], [c, h] = profile[i];
    const w = Math.hypot(c - a, h - y);
    const m = new THREE.Matrix4().makeRotationZ(Math.atan2(h - y, c - a));
    m.setPosition(x + (c + a) / 2, (y + h) / 2, z);
    b.box(w + .08, .32, length, 0, 0, 0, roof, m);
  }
}

export interface Mass {
  title: string;
  length: number;
  platform: number;
  tracks: [number, number];
  scaleZ: [number, number];
  build(b: Builder, section: boolean): void;
}

export function massing(m: Mass): Fixture {
  return (params, _low, night) => {
    const b = new Builder();
    const section = params.has('section');
    const [left, right] = m.tracks;
    block(b, 0, 0, 30, m.length, -.7, -.18, '#948974');
    for (const x of m.tracks) {
      block(b, x, 0, 3.2, m.length, -.18, -.07, '#766c60');
      for (const side of [-1, 1]) block(b, x + side * .7175, 0, .1, m.length, -.07, 0, '#bdb5aa');
    }
    block(b, (left + right) / 2, 0, right - left - 3.46, m.platform, -.18, 1.12, stone);
    m.build(b, section);
    const shell = new THREE.Mesh(compactAttributes(b.geometry({ byteNormals: true })),
      new THREE.MeshLambertMaterial({ vertexColors: true }));
    shell.name = m.title;
    shell.castShadow = shell.receiveShadow = true;
    const colour = LINE_COLORS.blue;
    const car = new THREE.Mesh(cq400Geometry({ cab: true, u0: 0, u1: .25 }, colour),
      cq400Material(colour, { value: 1 }, night));
    car.name = 'Scale CQ400';
    car.position.set(left, 0, m.scaleZ[section ? 1 : 0]);
    car.castShadow = true;
    return { title: m.title, meshes: [shell, car] };
  };
}
