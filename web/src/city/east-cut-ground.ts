import * as THREE from 'three';
import model from '../../../pipeline/prototypes/five-points-east-cut/model.json';
import type { GroundGrid } from '../terrain/grid';
import type { OpenSlot } from '../terrain/openings';
import { Builder, Line } from '../vignette/geom';
import { trackInDaylight, type Alignment } from '../vignette/world';
import { cutPoint } from './east-cut';
import { excavation } from './east-cut-streets';

const bed = (grid: GroundGrid) => model.illustrativeBedNavd88M - grid.manifest.vertical.sceneZeroNavd88M;

export function maskCut(al: Alignment): Alignment {
  return { ...al, openToSky(d) {
    const p = al.line.at(d), x = p.x - model.origin[0], z = p.z - model.origin[1];
    const s = x * model.along[0] + z * model.along[1], u = x * model.across[0] + z * model.across[1];
    return !(s > -22 && s < 135 && Math.abs(u) < 35) && trackInDaylight(al, d);
  } };
}

/** The cover transitions belong to each alignment. The excavation belongs to
 * all four, even past the end of the shorter interline connector. */
export function cutOpenings(grid: GroundGrid): OpenSlot[] {
  const { west, east, north, south } = excavation;
  const centre = (north + south) / 2;
  const end = (s: number): [number, number, number] => {
    const [x, z] = cutPoint(s, centre);
    return [x, bed(grid) - .12, z];
  };
  return [{ start: end(west), end: end(east), halfWidthM: (north - south) / 2 }];
}

export function cutFloor(grid: GroundGrid) {
  const mesh = new Builder(), y = bed(grid);
  const { west, east, north, south, pryor, central, grade } = excavation;
  const top = grade - grid.manifest.vertical.sceneZeroNavd88M;
  const v = (s: number, u: number, h: number) => {
    const [x, z] = cutPoint(s, u);
    return [x, h, z];
  };
  const flat = (a: number, b: number, l: number, r: number, h: number, color: string) =>
    mesh.quad(v(a,l,h), v(a,r,h), v(b,r,h), v(b,l,h), color);
  const side = (a: number, b: number, u: number, lo: number, hi: number, color: string) =>
    mesh.quad(v(a,u,lo), v(b,u,lo), v(b,u,hi), v(a,u,hi), color);
  const end = (s: number, l: number, r: number, lo: number, hi: number, color: string) =>
    mesh.quad(v(s,l,lo), v(s,r,lo), v(s,r,hi), v(s,l,hi), color);

  flat(west, east, south, north, y, '#655f57');
  // One recessed bay per street. The 0.9 m beam leaves 7.47 m over rail.
  // Keep the shadow back beyond the service clip planes, out of the train.
  for (const [back, face, sign] of [[west, pryor, 1], [east, central, -1]]) {
    const soffit = top - .9;
    end(back, south, north, y, soffit, '#171923');
    for (const u of [south, north]) side(back, face, u, y, soffit, '#474147');
    flat(back, face, south, north, soffit, '#39373c');
    flat(back, face, south, north, top, '#d1cabb');
    end(face, south, north, soffit, top, '#afa597');
    // Solid parapet with a projecting pale cap.
    const rear = face - sign * .42;
    end(face, south, north, top, top + .95, '#b8afa0');
    end(rear, south, north, top, top + .95, '#a69e93');
    flat(rear, face, south, north, top + .95, '#ded6c8');
    for (const u of [south, north]) side(rear, face, u, top, top + .95, '#93887a');
  }

  for (const [u, sign] of [[south, -1], [north, 1]]) {
    // Cast concrete panels, a darker toe at the ballast and a continuous
    // coping. Keep these in the existing cut mesh on both tiers.
    const panels = 16;
    for (let i = 0; i < panels; i++) {
      const a = pryor + (central - pryor) * i / panels;
      const b = pryor + (central - pryor) * (i + 1) / panels;
      side(a, b, u, y + .75, top, i % 2 ? '#9f9588' : '#a49a8c');
    }
    side(pryor, central, u, y, y + .75, '#716960');
    side(pryor, central, u, top, top + .65, '#bdb3a3');
    side(pryor, central, u + sign * .4, top, top + .65, '#a89e8f');
    flat(pryor, central, u, u + sign * .4, top + .65, '#d9d0c0');
  }
  // Only the narrow strip inside the parking setback, clear of the wall cap.
  flat(pryor, central, north + .4, 5, top + .025, '#89945e');

  for (const name of ['ER','X','EL'] as const) {
    const line = new Line(model.tracks[name].map(([s,u]) => cutPoint(s,u)));
    mesh.ribbon(line,2.8,()=>y+.045,'#625c54',1);
    for (let s=.3; s<line.length; s+=.8) mesh.ribbon(line,2.35,()=>y+.08,'#4c453f',1,s,Math.min(s+.18,line.length));
    for (const d of [-.7175,.7175]) mesh.ribbon(line.offset(d,.75),.13,()=>y+.13,'#a6a49a',.75);
  }
  const floor = new THREE.Mesh(mesh.geometry(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  floor.name = 'Five Points east cut';
  floor.userData.heightTier = 'illustrative';
  floor.receiveShadow = true;
  return floor;
}
