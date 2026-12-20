import { AdditiveBlending, Color, DoubleSide, Mesh, MeshBasicMaterial } from 'three';
import type { GroundGrid } from '../terrain/grid';
import { Builder, type P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { landmarkShell } from './landmark-shell';
import { drawOlympiaLettering } from './olympia-lettering';
import { litFacade, seedOf } from './skin-kit';

export const olympiaId = 'd1c4e582-4bcf-4986-a2df-0d0e675ea41a';
const origin: P2 = [208, -47];
// The rooftop sign's mast at the west (Five Points) corner, where the lidar reads 27 m.
const signAt: P2 = [-21.5, -5.5];

/**
 * The Olympia Building (Ivey & Crook, 1935–36) on the Five Points corner of Peachtree, Edgewood
 * and Decatur. Heights from the April 2019 lidar (ground 318.5 m NAVD88): the building is about
 * 10.5 m, two stone storeys with a set-back glazed top floor; the mapped 27.5 m is the rooftop
 * sign, whose top the lidar puts at 27 m. Photographs (Wikimedia Commons) show pale stone walls
 * with large green-tinted windows, a dark storefront band, a set-back green-glass top floor, and the
 * round Coca-Cola sign on a message board atop a mast. The illuminated sign and office panes
 * share a night-only additive overlay.
 */
export function createOlympia(buildings: VBuilding[], grid: GroundGrid, tier: 'low' | 'high') {
  const site = buildings.find(b => b.id === olympiaId);
  if (!site || site.rings.length !== 1) return null;
  const shell = landmarkShell(buildings, grid, olympiaId, 'Olympia Building', origin, [1, 0], [[0, -2], [-20, -6], [15, -8]]);
  if (!shell) return null;
  const seed = seedOf(olympiaId);
  let face = 0;
  // Night glow. Lit panes stay in the batched body by day and add their light through `glow` at
  // night, as a lamp mesh would (warm white at 0.75), without a lamp draw of their own.
  const glow = new Builder();
  const paneGlow = new Color('#f7ecd8').multiplyScalar(0.75);
  const lit = {
    body: shell.body,
    lights: { quad(a: number[], b: number[], c: number[], d: number[], color: string) {
      shell.body.quad(a, b, c, d, color);
      glow.quad(a, b, c, d, paneGlow);
    } } as unknown as typeof shell.lights,
  };
  const ccw = (ring: P2[]): P2[] => {
    const area = ring.reduce((sum, [x, z], i) => {
      const [nx, nz] = ring[(i + 1) % ring.length];
      return sum + x * nz - nx * z;
    }, 0);
    return area < 0 ? [...ring].reverse() : ring;
  };
  const edges = (ring: P2[], draw: (a: P2, b: P2, length: number) => void) =>
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length > 1) draw(a, b, length);
    });
  const datum = shell.base + 0.35;
  const shop = datum + 4.6, stoneTop = datum + 8.6, roof = datum + 11;
  const stone = '#e3dccb', trim = '#ece6d8', storeBand = '#3a3f42', roofColor = '#a9a69d';
  const windows = ['#7f9a8e', '#86a094'];
  const storefront = ['#5f7a80', '#66818a'];
  const upper = ['#7fa596', '#86ab9c'];

  const plan = ccw(shell.ring);
  shell.prism(plan, shell.base, stoneTop, stone, roofColor);
  edges(plan, (a, b, length) => {
    const out = (t: number, y: number, d: number): [number, number, number] =>
      [a[0] + t * (b[0] - a[0]) + d * (b[1] - a[1]) / length, y, a[1] + t * (b[1] - a[1]) - d * (b[0] - a[0]) / length];
    // Dark storefront band with shop glass.
    shell.body.quad(out(0, datum, 0.035), out(0, shop, 0.035), out(1, shop, 0.035), out(1, datum, 0.035), storeBand);
    litFacade(lit, seed, face++, a, b, datum + 0.4, shop - 0.5, 1, 3.6, 0.82, 0.86, storefront, 0.5);
    // The stone storey: large green-tinted windows in a regular rhythm, and a cornice.
    litFacade(lit, seed, face++, a, b, shop + 0.6, stoneTop - 0.7, 1, 2.6, 0.58, 0.72, windows, 0.1);
    shell.body.quad(out(0, stoneTop - 0.35, 0.12), out(0, stoneTop, 0.12), out(1, stoneTop, 0.12), out(1, stoneTop - 0.35, 0.12), trim);
  });
  // Set-back green-glass top floor.
  const inset = (ring: P2[], d: number): P2[] => {
    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    return ring.map(([x, z]): P2 => {
      const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz);
      return [x - dx / l * d, z - dz / l * d];
    });
  };
  const top = inset(plan, 1.6);
  shell.prism(top, stoneTop, roof, stone, roofColor);
  edges(top, (a, b) => litFacade(lit, seed, face++, a, b, stoneTop + 0.2, roof - 0.3, 1, 1.8, 0.92, 0.85, upper, 0.1));

  // The rooftop sign: a mast, a message board, and a 10 m disc on top, facing up and down
  // Peachtree (normals along ±z), framed dark. Low retains the simplified advertisement.
  const [sx, sz] = signAt;
  const mastTop = datum + 15, boardTop = datum + 17.6, discMid = datum + 22, discR = 5, faceR = discR - 0.35;
  // The mast stays inside the board's 0.4 m half-depth, behind both faces' artwork (0.42 m out).
  shell.prism(ccw([[sx - 0.35, sz - 0.35], [sx + 0.35, sz - 0.35], [sx + 0.35, sz + 0.35], [sx - 0.35, sz + 0.35]]), roof - 0.5, discMid, '#4a4e51', '#4a4e51');
  shell.prism(ccw([[sx - 3.2, sz - 0.4], [sx + 3.2, sz - 0.4], [sx + 3.2, sz + 0.4], [sx - 3.2, sz + 0.4]]), mastTop, boardTop, '#3c4043', '#3c4043');
  const blue = '#1f4e8c', cream = '#f3efe4', yellow = '#f2b62e', orange = '#e2702f', teal = '#2a9d8f', frame = '#3c4043';
  const detailed = tier === 'high';
  const disc = detailed ? '#b82935' : blue;
  const lamp = (color: string, strength = 0.85) => new Color(color).multiplyScalar(strength);
  for (const side of [-1, 1]) {
    const at = (d: number) => sz + side * d;
    const q = (x0: number, y0: number, x1: number, y1: number, d: number, color: string, strength = 0.85) => {
      const z = at(d);
      const corners: number[][] = side > 0
        ? [[x0, y0, z], [x0, y1, z], [x1, y1, z], [x1, y0, z]]
        : [[x1, y0, z], [x1, y1, z], [x0, y1, z], [x0, y0, z]];
      shell.body.quad(corners[0], corners[1], corners[2], corners[3], color);
      if (strength > 0) glow.quad(corners[0], corners[1], corners[2], corners[3], lamp(color, strength));
    };
    const n = 20, z = at(0.42);
    const rim = (r: number, a: number): number[] => [sx + Math.cos(a) * r, discMid + Math.sin(a) * r, z];
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
      const c = [sx, discMid, z];
      const inner0 = rim(faceR, a0), inner1 = rim(faceR, a1);
      const outer0 = rim(discR, a0), outer1 = rim(discR, a1);
      const darkEdge = side > 0 ? [inner0, inner1, outer1, outer0] : [inner1, inner0, outer0, outer1];
      const [a, b] = side > 0 ? [inner1, inner0] : [inner0, inner1];
      shell.body.tri(c, a, b, disc);
      glow.tri(c, a, b, lamp(disc, detailed ? 0.26 : 0.85));
      const trim = detailed ? '#a4242d' : frame;
      shell.body.quad(darkEdge[0], darkEdge[1], darkEdge[2], darkEdge[3], trim);
      if (detailed) glow.quad(darkEdge[0], darkEdge[1], darkEdge[2], darkEdge[3], lamp('#ff3e32', 0.82));
    }
    if (!detailed) {
      q(sx - 2.9, mastTop + 0.3, sx + 2.9, boardTop - 0.3, 0.42, yellow);
      q(sx - 2.5, mastTop + 1.1, sx + 1.2, boardTop - 0.65, 0.45, blue);
      q(sx + 1.6, mastTop + 1.1, sx + 2.5, boardTop - 0.65, 0.45, cream);
      q(sx - 3.7, discMid + 0.7, sx + 3.7, discMid + 2.0, 0.45, cream);
      q(sx - 3.4, discMid - 2.4, sx + 0.3, discMid + 0.2, 0.45, yellow);
      q(sx + 0.8, discMid - 2.4, sx + 3.4, discMid + 0.2, 0.45, orange);
      q(sx - 2.4, discMid - 3.6, sx + 2.4, discMid - 2.9, 0.45, teal);
      continue;
    }

    // Dark annunciator panels with illuminated red frames and a suggestion of amber pixels.
    // Emit only the border into the overlay so the screen stays dark at night.
    const panel = (halfWidth: number, bottom: number, top: number) => {
      const left = sx - halfWidth, right = sx + halfWidth, edge = 0.16;
      const bottomInner = bottom + edge, topInner = top - edge;
      const red = '#c52b30';
      q(left, bottom, right, bottomInner, 0.47, red);
      q(left, topInner, right, top, 0.47, red);
      q(left, bottomInner, left + edge, topInner, 0.47, red);
      q(right - edge, bottomInner, right, topInner, 0.47, red);
      q(left + edge, bottomInner, right - edge, topInner, 0.49, '#241b20', 0);
    };
    q(sx - 3.15, mastTop + 0.02, sx + 3.15, boardTop - 0.02, 0.44, '#bcb7a9', 0);
    panel(2.96, mastTop + 0.14, boardTop - 0.12);
    panel(1.08, boardTop, boardTop + 0.97);
    for (const y of [mastTop + 0.81, mastTop + 1.40]) {
      for (const x of [-1.65, -0.65, 0.25, 1.05]) q(sx + x, y, sx + x + 0.61, y + 0.14, 0.50, '#ff9e43', 0.65);
    }
    q(sx - 0.47, boardTop + 0.43, sx + 0.47, boardTop + 0.55, 0.50, '#ff9e43', 0.65);

    const faceQuad = (a: number[], b: number[], c: number[], d: number[], depth: number,
      color: string, light: Color) => {
      const project = ([x, y]: number[]) => [sx + side * x, discMid + y, at(depth)];
      const p = project(a), q = project(b), r = project(c), s = project(d);
      shell.body.quad(p, q, r, s, color);
      glow.quad(p, q, r, s, light);
    };
    // One thin sweep per sector hints at the curved light tubes photographed at sunset.
    const tube = '#c13940', tubeLight = lamp('#ed342c', 0.62);
    for (let i = 0; i < 14; i++) {
      const angle = i * Math.PI / 7;
      const point = (r: number, edge: number) => {
        const a = angle + 0.60 * (1 - r / faceR) ** 2 + edge / r;
        return [r * Math.cos(a), r * Math.sin(a)];
      };
      const radii = [1.15, 2.35, 3.55, 4.59];
      for (let j = 1; j < radii.length; j++) {
        const r = radii[j - 1], s = radii[j];
        faceQuad(point(r, 0.04), point(r, -0.04), point(s, -0.04), point(s, 0.04), 0.43, tube, tubeLight);
      }
    }
    const ink = '#fff0d5', inkLight = lamp(ink, 0.95);
    drawOlympiaLettering((a, b, c, d) => faceQuad(a, b, c, d, 0.46, ink, inkLight));
  }
  // The shell has no lamp mesh: every lit pane went to `glow`. The overlay matches the Capitol's
  // and City Hall's night material (one shared program), pulled forward of the faces it lights.
  const model = shell.finish();
  const material = new MeshBasicMaterial({
    vertexColors: true,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    // One pass: a transparent double-sided material otherwise draws twice (back, then front).
    forceSinglePass: true,
    opacity: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const night = new Mesh(glow.geometry(), material);
  night.name = 'Olympia sign and office glow';
  night.visible = false;
  model.group.add(night);
  return {
    ...model,
    setNight(n: number) {
      material.opacity = n;
      night.visible = n > 0.001;
    },
  };
}
