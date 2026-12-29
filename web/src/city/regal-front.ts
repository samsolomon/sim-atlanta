import { DoubleSide, Mesh, MeshLambertMaterial, ShapeUtils, Vector2, Vector3 } from 'three';
import { surfaces } from '../materials';
import type { GroundGrid } from '../terrain/grid';
import { Builder, rng, type P2 } from '../vignette/geom';
import type { VBuilding, VBuildingPart } from '../vignette/world';
import { localLandmarkShell } from './landmark-shell';
import { regalArchId, regalBaseNavd88M, regalDims, regalNight, southFaceZ } from './regal-sign';

const bayId = 'osm:way:1562299155';
const marqueeId = 'osm:way:1562299156';
const flankIds = ['osm:way:1562299160', 'osm:way:1562299161'];
/** Parts on 19th beside the theatre, from the blade to its east corner: their walls are covered. */
declare const __ATLANTIC_DECK__: boolean;
const neighbourIds = ['746812474', '1562299150', '1562299151', '1562299157', '1562299158', '1562299159', '1562299162']
  .map(id => 'osm:way:' + id);
// The covered frontage in City x, and how far north it reaches: walls behind it keep their windows.
const frontage = { west: -463.2, east: -390.8, north: -4422 };
/** The theatre's own mapped parts, drawn here in place of the shell's generic walls. */
export const theatreParts = new Set([regalArchId, bayId, marqueeId, ...flankIds]);

// Estimated from the Aug 2023 photograph. `window` and `parapet` are absolute: metres above
// datumNavd88M (the shell's fitted floor when built, where its mapped roof heights start), or
// across from the sign's x. `marquee`, `vault` and `shop` are metres above regalBaseNavd88M and
// move with it.
export const frontDims = {
  datumNavd88M: 275,
  window: { radius: 9.5, sill: 6, spring: 11, arch: 12 },
  parapet: { side: 19, step: 21.5, stepAt: 12.5, curve: 13.6, crest: 26.6, crestHalf: 3 },
  marquee: { bottom: 4.2, top: 6 },
  vault: { rise: 3 },
  shop: { top: 3.2 },
};

const STUCCO = '#e6dcc6', TRIM = '#f1ebdc', FLANK = '#dcc8a6', ROOF = '#9a968c', GLASS = '#3f5870', MULLION = '#a9bcc8',
  VAULT = '#8aa6b8', FRAME = '#dfe3e4', BLACK = '#1f2023', SCREEN = '#252a38', SOFFIT = '#77705f', SHOP = '#38485a';

/**
 * The theatre front of the Atlantic Station Regal on 19th Street: a blank cream stucco wall with a
 * stepped parapet, the half-round window under a thick arch, the glass barrel vault over the
 * entrance and the curved marquee. It draws the theatre's own parts of the retail shell; their
 * footprints and heights stay mapped, and the shell's id and other parts are unchanged. The
 * marquee's screen is one plain colour, near-black navy by day and a dim teal when lit: no advertisements, lettering or motion, and no
 * property emblem.
 */
export function createRegalFront(buildings: VBuilding[], site: VBuilding, grid: GroundGrid, quality: 'low' | 'high') {
  const part = (id: string) => site.parts?.find(p => p.id === id)?.rings[0];
  const arch = part(regalArchId), bay = part(bayId), curve = part(marqueeId);
  const flanks = flankIds.map(part);
  const floor = site.floorY;
  if (floor === undefined || !arch || !bay || !curve || !flanks.every(Boolean)) return null;
  const shell = localLandmarkShell(buildings, site, 'Regal theatre front', [0, 0], [1, 0], [], floor, 0, rng(1370));
  if (!shell) return null;
  const { body, lights } = shell;
  const high = quality === 'high';
  const { datumNavd88M, window: win, parapet, marquee, vault, shop } = frontDims;

  type V = [number, number, number];
  /** A quad wound so its face looks along `out`, which lights it from that side. */
  const quad = (into: Builder, a: V, b: V, c: V, d: V, out: V, color: string) => {
    const n = new Vector3(...b).sub(new Vector3(...a)).cross(new Vector3(...c).sub(new Vector3(...a)));
    if (n.dot(new Vector3(...out)) < 0) [b, d] = [d, b];
    into.quad(a, b, c, d, color);
  };
  /** A flat polygon (x, y) in the plane z, facing south (+z) or, with `north`, away. */
  const panel = (into: Builder, outer: P2[], holes: P2[][], z: number, color: string, north = false) => {
    const all = [...outer, ...holes.flat()];
    const v = (p: P2) => new Vector2(p[0], p[1]);
    for (const t of ShapeUtils.triangulateShape(outer.map(v), holes.map(h => h.map(v)))) {
      let [a, b, c] = t.map(i => all[i]);
      if (((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) !== north) [b, c] = [c, b];
      into.tri([a[0], a[1], z], [b[0], b[1], z], [c[0], c[1], z], color);
    }
  };
  /** A flat polygon in plan (x, z) at height y, facing up or, with `down`, down. */
  const flat = (into: Builder, ring: P2[], y: number, color: string, down = false) => {
    for (const t of ShapeUtils.triangulateShape(ring.map(p => new Vector2(p[0], p[1])), [])) {
      let [a, b, c] = t.map(i => ring[i]);
      if (((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) !== down) [b, c] = [c, b];
      into.tri([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], color);
    }
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z: number, color: string, into = body) =>
    quad(into, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], color);

  // y: an absolute height; street: a height that moves with the base.
  const zero = grid.manifest.vertical.sceneZeroNavd88M;
  const datum = datumNavd88M - zero, base = regalBaseNavd88M - zero;
  const cx = regalDims.main.x, y = (h: number) => datum + h, street = (h: number) => base + h;
  // On the slab the wall stops at the walking surface. Otherwise keep the existing skirt.
  const foot = __ATLANTIC_DECK__ && site.structuralBase !== undefined
    ? site.structuralBase : Math.min(floor, base, datum) - 10;
  const xs = arch.map(p => p[0]), left = Math.min(...xs), right = Math.max(...xs);
  const front = southFaceZ(arch, cx), back = Math.min(...arch.map(p => p[1]));

  // The arch wall: a blank stucco silhouette with stepped shoulders and a curved, crested parapet.
  const segments = high ? 12 : 8;
  const round = (r: number, k: number, n = segments): P2 => [cx + r * Math.cos(k / n * Math.PI), y(win.spring) + r * Math.sin(k / n * Math.PI)];
  const curveY = (dx: number) => y(win.spring + Math.sqrt(parapet.curve ** 2 - dx ** 2));
  const shoulder = Math.sqrt(parapet.curve ** 2 - (parapet.step - win.spring) ** 2);
  const rise = high ? [shoulder, 6, parapet.crestHalf] : [shoulder, parapet.crestHalf];
  const half: P2[] = [[right, y(parapet.side)], [cx + parapet.stepAt, y(parapet.side)], [cx + parapet.stepAt, y(parapet.step)],
    ...rise.map(dx => [cx + dx, curveY(dx)] as P2), [cx + parapet.crestHalf, y(parapet.crest)]];
  const mirrored = half.map(([x, v]) => [2 * cx - x, v] as P2).reverse();
  mirrored[mirrored.length - 1][0] = left;
  const silhouette: P2[] = [[left, foot], [right, foot], ...half, ...mirrored];
  const hole: P2[] = [[cx - win.radius, y(win.sill)], [cx + win.radius, y(win.sill)],
    ...Array.from({ length: segments + 1 }, (_, k) => round(win.radius, k))];
  const glassZ = front - 0.35;
  shell.paint(surfaces.stucco(), () => {
    panel(body, silhouette, [hole], front, STUCCO);
    panel(body, silhouette, [], back, STUCCO, true);
    silhouette.forEach(([ax, ay], i) => {
      const [bx, by] = silhouette[(i + 1) % silhouette.length];
      if (ay === foot && by === foot) return;
      quad(body, [ax, ay, front], [bx, by, front], [bx, by, back], [ax, ay, back], [by - ay, ax - bx, 0], STUCCO);
    });
  });
  hole.forEach(([ax, ay], i) => {
    const [bx, by] = hole[(i + 1) % hole.length];
    quad(body, [ax, ay, front], [bx, by, front], [bx, by, glassZ], [ax, ay, glassZ], [ay - by, bx - ax, 0], TRIM);
  });
  // The glass has its own lamp, far dimmer than the marquee: a lit lobby behind it.
  const glass = new Builder();
  panel(glass, hole, [], glassZ, GLASS);
  // Glazing bars, behind the sign.
  const glassTop = (dx: number) => y(win.spring + Math.sqrt(Math.max(0, win.radius ** 2 - dx ** 2)));
  for (const dx of high ? [-7.2, -4.8, -2.4, 0, 2.4, 4.8, 7.2] : [-4.8, 0, 4.8])
    box(cx + dx - 0.07, cx + dx + 0.07, y(win.sill), glassTop(dx), glassZ + 0.04, MULLION);
  for (const h of high ? [8.5, 11, 14.5, 17.5] : [11, 16]) {
    const dx = h <= win.spring ? win.radius : Math.sqrt(win.radius ** 2 - (h - win.spring) ** 2);
    box(cx - dx, cx + dx, y(h) - 0.07, y(h) + 0.07, glassZ + 0.05, MULLION);
  }
  // The thick arch, proud of the wall, with its jambs down to the sill.
  const proud = front + 0.45;
  const at = (p: P2, z: number): V => [p[0], p[1], z];
  for (let k = 0; k < segments; k++) {
    const i0 = round(win.radius, k), i1 = round(win.radius, k + 1), o0 = round(win.arch, k), o1 = round(win.arch, k + 1);
    quad(body, at(i0, proud), at(o0, proud), at(o1, proud), at(i1, proud), [0, 0, 1], TRIM);
    const mid = (k + 0.5) / segments * Math.PI;
    quad(body, at(o0, proud), at(o1, proud), at(o1, front), at(o0, front), [Math.cos(mid), Math.sin(mid), 0], TRIM);
    if (high) quad(body, at(i0, proud), at(i1, proud), at(i1, front), at(i0, front), [-Math.cos(mid), -Math.sin(mid), 0], TRIM);
  }
  for (const side of [-1, 1]) {
    const x0 = cx + side * win.radius, x1 = cx + side * win.arch;
    box(Math.min(x0, x1), Math.max(x0, x1), y(win.sill), y(win.spring), proud, TRIM);
    quad(body, [x1, y(win.sill), proud], [x1, y(win.spring), proud], [x1, y(win.spring), front], [x1, y(win.sill), front], [side, 0, 0], TRIM);
  }

  // Where each piece of the body ends. The white placeholder and the far board give a mesh one mass
  // unless told otherwise; one for the arch wall, vault, marquee and flanks together would stand at
  // crest height over the whole frontage.
  const cuts: number[] = [];
  const cut = () => cuts.push(body.pos.length / 3);
  cut();

  // The barrel vault over the entrance bay, its glazed end facing the street.
  const bx0 = Math.min(...bay.map(p => p[0])), bx1 = Math.max(...bay.map(p => p[0]));
  const bz = Math.max(...bay.map(p => p[1]));
  const vx = (bx0 + bx1) / 2, radius = (bx1 - bx0) / 2, ribs = high ? 8 : 6;
  const spring = street(marquee.top);
  /** A point on the vault's section, `inset` metres inside it. */
  const barrel = (inset: number, k: number): P2 => [vx + (radius - inset) * Math.cos(k / ribs * Math.PI), spring + (vault.rise - inset) * Math.sin(k / ribs * Math.PI)];
  panel(body, Array.from({ length: ribs + 1 }, (_, k) => barrel(0, k)), [], bz, VAULT);
  for (let k = 0; k < ribs; k++) {
    const a = barrel(0, k), b = barrel(0, k + 1), mid = (k + 0.5) / ribs * Math.PI;
    const out: V = [Math.cos(mid), Math.sin(mid), 0];
    quad(body, at(a, bz), at(b, bz), at(b, front), at(a, front), out, VAULT);
    quad(body, at(a, bz + 0.05), at(b, bz + 0.05), at(barrel(0.25, k + 1), bz + 0.05), at(barrel(0.25, k), bz + 0.05), [0, 0, 1], FRAME);
    if (high) for (const z of [bz - 3.5, bz - 7]) {
      const lift = (p: P2): P2 => [vx + (p[0] - vx) * 1.015, spring + (p[1] - spring) * 1.015];
      quad(body, at(lift(a), z), at(lift(b), z), at(lift(b), z - 0.18), at(lift(a), z - 0.18), out, FRAME);
    }
  }
  if (high) for (let k = 1; k < ribs; k++) {
    const [x, v] = barrel(0.2, k), angle = k / ribs * Math.PI;
    const nx = -Math.sin(angle) * 0.06, ny = Math.cos(angle) * 0.06;
    quad(body, [vx + nx, spring + ny, bz + 0.06], [x + nx, v + ny, bz + 0.06],
      [x - nx, v - ny, bz + 0.06], [vx - nx, spring - ny, bz + 0.06], [0, 0, 1], FRAME);
  }

  cut();

  // The curved marquee: the mapped front of its part, hung clear of the entrance. That is the ring
  // from its west end to its east end by the street side; the notched back is the other way round.
  const westmost = curve.reduce((best, p, i) => p[0] < curve[best][0] ? i : best, 0);
  const eastmost = curve.reduce((best, p, i) => p[0] > curve[best][0] ? i : best, 0);
  const walk = (step: number) => {
    const chain = [curve[westmost]];
    for (let i = westmost; i !== eastmost;) chain.push(curve[i = (i + step + curve.length) % curve.length]);
    return chain;
  };
  const meanZ = (chain: P2[]) => chain.reduce((sum, p) => sum + p[1], 0) / chain.length;
  const [one, other] = [walk(1), walk(-1)];
  const ends = meanZ(one) > meanZ(other) ? one : other;
  const outline: P2[] = [];
  for (const [i, p] of ends.entries()) {
    const last = outline[outline.length - 1];
    if (!last || i === ends.length - 1 || Math.hypot(p[0] - last[0], p[1] - last[1]) >= 2) outline.push(p);
  }
  const wallZ = Math.min(...outline.map(p => p[1]));
  const low = street(marquee.bottom), top = street(marquee.top);
  const screen = new Builder();
  for (let i = 0; i + 1 < outline.length; i++) {
    const [ax, az] = outline[i], [ex, ez] = outline[i + 1];
    const out: V = [az - ez, 0, ex - ax];
    const band = (lo: number, hi: number, into: Builder, color: string) =>
      quad(into, [ax, lo, az], [ex, lo, ez], [ex, hi, ez], [ax, hi, az], out, color);
    band(low, low + 0.3, body, BLACK);
    band(low + 0.3, top - 0.3, screen, SCREEN);
    band(top - 0.3, top, body, BLACK);
  }
  const canopy: P2[] = [...outline, [outline[outline.length - 1][0], wallZ - 0.05], [outline[0][0], wallZ - 0.05]];
  flat(body, canopy, top, BLACK);
  flat(lights, canopy, low, SOFFIT, true);

  // Behind and beneath it: the entrance wall, shop glass, and the mapped roofs between.
  const [ax0, ax1] = [outline[0][0], outline[outline.length - 1][0]];
  shell.paint(surfaces.stucco(), () => box(ax0, ax1, foot, top, wallZ, STUCCO));
  for (const t of [0.1, 0.27, 0.44, 0.61, 0.78]) box(ax0 + (ax1 - ax0) * t, ax0 + (ax1 - ax0) * (t + 0.12), street(0), street(shop.top), wallZ + 0.04, SHOP, lights);
  const flankX = flanks.map(ring => [Math.min(...ring!.map(p => p[0])), Math.max(...ring!.map(p => p[0]))]);
  const [west, east] = [Math.max(...flankX.map(f => f[0]).filter(x => x < cx)) , Math.min(...flankX.map(f => f[0]).filter(x => x > cx))];
  const westEdge = flankX.find(f => f[0] === west)![1];
  for (const [x0, x1] of [[westEdge, bx0], [bx1, east]])
    flat(body, [[x0, front], [x1, front], [x1, wallZ], [x0, wallZ]], y(6), ROOF);

  // Stucco walls on mapped footprints, standing `proud` of the ring, to the drawn parapet.
  const walls = (id: string, color: string, proud: number, keep: (a: P2, b: P2) => boolean) => {
    const p = site.parts!.find(p => p.id === id);
    if (!p) return;
    const ring = p.rings[0], top = floor + p.h + (p.h > 6 ? 1.1 : 0);
    const area = ring.reduce((s, [x, z], i) => s + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * z, 0);
    shell.paint(surfaces.stucco(), () => ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length];
      if (!keep([ax, az], [bx, bz])) return;
      const length = Math.hypot(bx - ax, bz - az), turn = (area > 0 ? 1 : -1) / length;
      const out: V = [(bz - az) * turn, 0, (ax - bx) * turn];
      const [ox, oz] = [out[0] * proud, out[2] * proud];
      quad(body, [ax + ox, foot, az + oz], [bx + ox, foot, bz + oz], [bx + ox, top, bz + oz], [ax + ox, top, az + oz], out, color);
    }));
  };
  // The flanks are the theatre's own, so they are drawn whole, roofs included.
  for (const [i, id] of flankIds.entries()) {
    cut();
    walls(id, FLANK, 0, () => true);
    flat(body, flanks[i]!, floor + site.parts!.find(p => p.id === id)!.h, ROOF);
  }
  cut();
  // The rest of the frontage keeps its shell geometry; blank stucco covers its small windows.
  const inFront = ([x, z]: P2) => x >= frontage.west && x <= frontage.east && z >= frontage.north;
  for (const id of neighbourIds) walls(id, STUCCO, 0.08, (a, b) => inFront(a) && inFront(b));

  const built = shell.finish('#ffd595', 0.7);
  // The arch glass and the screen light separately from the lamps, but take the lamps' flags: the
  // landmark batch then draws all three as one, each with its own light after dusk. Nothing here
  // may glow by day, which would cost a draw of its own.
  const lamps = built.group.children[1] as Mesh;
  const lit = (from: Builder, emissive: string, nightRun: string) => {
    const mesh = new Mesh(from.geometry(),
      new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, emissive, emissiveIntensity: 0 }));
    mesh.castShadow = lamps.castShadow;
    mesh.receiveShadow = lamps.receiveShadow;
    mesh.userData.noMass = true;
    mesh.userData.nightRun = nightRun;
    built.group.add(mesh);
    return mesh;
  };
  const glazing = lit(glass, '#ffb366', 'regal glass'), video = lit(screen, '#1f5a6e', 'regal screen');
  // Dark at every probe when the row loads after closing time: named runs, or they would merge.
  lamps.userData.nightRun = 'regal lamps';
  lamps.userData.noMass = true;
  // One mesh still, with one mass for each piece; the covering panels after the last cut stand on
  // shell parts that already have their own.
  built.group.children[0].userData.massSpans = cuts.map((to, i) => [i ? cuts[i - 1] : 0, to]);
  return {
    group: built.group,
    buildings: buildings.map(b => b === site ? { ...b, parts: b.parts!.map((p): VBuildingPart => theatreParts.has(p.id) ? { ...p, replaced: true } : p) } : b),
    setNight: (night: number) => {
      built.setNight(regalNight(night));
      glazing.material.emissiveIntensity = regalNight(night) * 0.16;
      video.material.emissiveIntensity = regalNight(night) * 0.25;
    },
  };
}
