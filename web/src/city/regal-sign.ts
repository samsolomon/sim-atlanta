import { DoubleSide, Group, LOD, Mesh, MeshLambertMaterial, Object3D, ShapeUtils, Vector2 } from 'three';
import type { TerrainCity } from '../terrain/transport-data';
import { Builder, type P2 } from '../vignette/geom';
import { local } from '../vignette/time';
import type { VBuilding } from '../vignette/world';
import { midtownFoundations } from './midtown-foundations';

/** The Atlantic Station retail shell and its arch part, which the sign stands on. */
export const regalParentId = 'osm:way:269542271';
export const regalArchId = 'osm:way:1562299154';
/** The drum under the small dome at the storefront's west end, which carries the blade. */
const bladeWallId = 'osm:way:1562299162';

/**
 * The lit window is an estimate, not live data: the channel letters light at dusk and go out at
 * midnight. OSM lists the cinema 11:00–23:30 and some showtimes run later.
 */
export const REGAL_OPEN_HOUR = 11;
let open = true;
let minute = NaN;
/** Called every frame with City's clock. True when the window just opened or closed, so City
 * re-applies night light at once: the night factor itself is steady at midnight. */
export function setRegalClock(clockMs: number) {
  const now = Math.floor(clockMs / 60_000);
  if (now === minute) return false;
  minute = now;
  const was = open;
  open = local(new Date(clockMs)).hour >= REGAL_OPEN_HOUR;
  return open !== was;
}

/** The night factor the theatre's own lights take: none once the cinema's window has closed. */
export const regalNight = (night: number) => open ? night : 0;

/** Past this from the sign the camera draws neither form (hysteresis keeps the edge still). */
export const REGAL_FAR_M = 1500;

/**
 * Street level at the theatre's door, NAVD88 metres: the Atlantic Station deck (branch
 * samsolomon/atlantic-deck). The entrance, marquee and vault hang from it; the roofs, the arch and
 * both signs are absolute heights and stay put when it changes.
 */
export const regalBaseNavd88M = 276.25;

// Estimated from the photographs' proportions; see docs/handoffs/regal-sign.md.
export const regalDims = {
  main: { x: -427, centreNavd88M: 287.3, cap: 1.2, stretch: 1.38, gap: 0.27, icon: 2.1, iconGap: 0.55, standOff: 0.16 },
  blade: { centreNavd88M: 282.5, width: 1.2, height: 4.5, depth: 0.24, cap: 0.52, stretch: 1.25, pitch: 0.66, icon: 0.9 },
};

type Glyph = { w: number; outer: P2[]; hole?: P2[] };
/** Letters in cap-height units, counter-clockwise, holes clockwise. Low drops the small bevels. */
function glyphs(high: boolean): Record<'R' | 'E' | 'G' | 'A' | 'L', Glyph> {
  return {
    R: {
      w: 0.97,
      outer: [[0, 0], [0.26, 0], [0.26, 0.34], [0.45, 0.34], [0.67, 0], [0.97, 0], [0.72, 0.38], [0.94, 0.5],
        [0.94, 0.86], ...(high ? [[0.78, 1] as P2] : []), [0, 1]],
      hole: [[0.26, 0.56], [0.26, 0.78], [0.68, 0.78], [0.68, 0.56]],
    },
    E: {
      w: 0.9,
      outer: [[0, 0], [0.9, 0], [0.9, 0.22], [0.26, 0.22], [0.26, 0.39], [0.8, 0.39], [0.8, 0.61], [0.26, 0.61],
        [0.26, 0.78], [0.9, 0.78], [0.9, 1], [0, 1]],
    },
    G: {
      w: 0.95,
      outer: [...(high ? [[0, 0.18], [0.18, 0]] as P2[] : [[0, 0] as P2]), [0.95, 0], [0.95, 0.57], [0.48, 0.57],
        [0.48, 0.37], [0.69, 0.37], [0.69, 0.22], [0.26, 0.22], [0.26, 0.78], [0.95, 0.78], [0.95, 1],
        ...(high ? [[0.18, 1], [0, 0.82]] as P2[] : [[0, 1] as P2])],
    },
    A: {
      w: 1,
      outer: [[0, 0], [0.27, 0], [0.34, 0.22], [0.66, 0.22], [0.73, 0], [1, 0], [0.66, 1], [0.34, 1]],
      hole: [[0.42, 0.44], [0.5, 0.74], [0.58, 0.44]],
    },
    L: { w: 0.8, outer: [[0, 0], [0.8, 0], [0.8, 0.24], [0.27, 0.24], [0.27, 1], [0, 1]] },
  };
}

/** A facing plane: `u` runs to the viewer's right, `v` up, and `out` is toward the viewer. */
type Plane = (u: number, v: number, out: number) => number[];
const ORANGE = '#f0621f', SIDE = '#a9461a', CASE = '#1d1d20';

/** A sign lies on the south face of its wall; this is that face's z at one x. */
export function southFaceZ(ring: P2[], x: number) {
  let z = -Infinity;
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    if (x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && ax !== bx)
      z = Math.max(z, az + (bz - az) * (x - ax) / (bx - ax));
  });
  return z;
}

/**
 * Regal's name sign on the 19th Street front of the Atlantic Station cinema: the octagon R and
 * REGAL on the arch window over the canopy, and the narrow blade at the storefront's west end,
 * lettered on both faces. An accessory beside the shared generic shell, which it leaves alone.
 * Both signs sit at absolute heights (regalDims), so a change to the street level leaves them.
 */
export function createRegalSign(buildings: VBuilding[], sceneZeroNavd88M: number, quality: 'low' | 'high') {
  const parent = buildings.find(b => b.id.split('/')[0] === regalParentId);
  const arch = parent?.parts?.find(p => p.id === regalArchId);
  const drum = parent?.parts?.find(p => p.id === bladeWallId);
  if (!parent || !arch || !drum) return null;
  const fitted = midtownFoundations({ buildings: [parent] } as unknown as TerrainCity, sceneZeroNavd88M).buildings[0];
  if (fitted.floorY === undefined) return null;
  const floor = fitted.floorY;

  const high = quality === 'high';
  const { main, blade } = regalDims;
  const letters = glyphs(high);
  const word = [...'REGAL'] as (keyof typeof letters)[];
  const wordWidth = word.reduce((s, c) => s + letters[c].w * main.cap * main.stretch, 0) + main.gap * (word.length - 1);
  const mainWidth = main.icon + main.iconGap + wordWidth;
  const wallZ = Math.max(...[-0.5, 0, 0.5].map(t => southFaceZ(arch.rings[0], main.x + t * mainWidth)));
  const origin = [main.x, main.centreNavd88M - sceneZeroNavd88M, wallZ + main.standOff] as const;

  // `all` is the day draw. After dark `dark` and `lit` take over, so only the faces glow.
  const all = new Builder(), dark = new Builder(), lit = new Builder();
  const tri = (into: Builder, a: number[], b: number[], c: number[], color: string) => {
    all.tri(a, b, c, color);
    into.tri(a, b, c, color);
  };
  const quad = (into: Builder, a: number[], b: number[], c: number[], d: number[], color: string) => {
    tri(into, a, b, c, color);
    tri(into, a, c, d, color);
  };

  /** One flat letter or ring, with flat case sides `depth` deep on its upward and side edges. */
  const shape = (plane: Plane, outer: P2[], hole: P2[] | undefined, depth: number) => {
    const points = [...outer, ...(hole ?? [])];
    for (const [a, b, c] of ShapeUtils.triangulateShape(
      outer.map(([u, v]) => new Vector2(u, v)), hole ? [hole.map(([u, v]) => new Vector2(u, v))] : [],
    )) {
      const [p, q, r] = [points[a], points[b], points[c]];
      const ccw = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0;
      const [s, t] = ccw ? [q, r] : [r, q];
      tri(lit, plane(p[0], p[1], 0), plane(s[0], s[1], 0), plane(t[0], t[1], 0), ORANGE);
    }
    if (!depth) return;
    outer.forEach((a, i) => {
      const b = outer[(i + 1) % outer.length];
      // The street sees the underside only edge-on, and short chamfers not at all.
      if (b[0] - a[0] > 1e-6 || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) return;
      quad(dark, plane(a[0], a[1], 0), plane(a[0], a[1], -depth), plane(b[0], b[1], -depth), plane(b[0], b[1], 0), SIDE);
    });
  };
  const glyph = (plane: Plane, c: keyof typeof letters, u: number, v: number, cap: number, stretch: number, depth: number) => {
    const map = ([x, y]: P2): P2 => [u + x * cap * stretch, v + y * cap];
    shape(plane, letters[c].outer.map(map), letters[c].hole?.map(map), depth);
  };
  /** The faceted badge: an octagon band with a small R inside it. */
  const icon = (plane: Plane, u: number, v: number, size: number, depth: number) => {
    const at = (r: number, k: number): P2 => {
      const a = (k + 0.5) * Math.PI / 4;
      return [u + Math.cos(a) * r, v + Math.sin(a) * r];
    };
    const r = size / 2 / Math.cos(Math.PI / 8), inner = r * 0.76;
    for (let k = 0; k < 8; k++) shape(plane, [at(inner, k), at(r, k), at(r, k + 1), at(inner, k + 1)], undefined, 0);
    if (depth) for (let k = 0; k < 8; k++) {
      const a = at(r, k), b = at(r, k + 1);
      if (b[0] - a[0] > 1e-6) continue;
      quad(dark, plane(a[0], a[1], 0), plane(a[0], a[1], -depth), plane(b[0], b[1], -depth), plane(b[0], b[1], 0), SIDE);
    }
    const cap = size * 0.44;
    glyph(plane, 'R', u - letters.R.w * cap * 0.55, v - cap / 2, cap, 1.1, 0);
  };

  // Vertices are relative to the main sign's centre, which the distance switch measures from.
  const front: Plane = (u, v, out) => [u, v, out];
  const caseDepth = high ? main.standOff - 0.05 : 0;
  let u = -mainWidth / 2;
  icon(front, u + main.icon / 2, 0, main.icon, caseDepth);
  u += main.icon + main.iconGap;
  for (const c of word) {
    glyph(front, c, u, -main.cap / 2, main.cap, main.stretch, caseDepth);
    u += letters[c].w * main.cap * main.stretch + main.gap;
  }

  // The blade stands out from the drum's south face, its two faces looking east and west.
  const bladeX = Math.min(...drum.rings[0].map(p => p[0])) + 0.5;
  const nearZ = southFaceZ(drum.rings[0], bladeX) + 0.05;
  const bx = bladeX - origin[0], by = blade.centreNavd88M - sceneZeroNavd88M - origin[1], bz = nearZ + blade.width / 2 - origin[2];
  const half = blade.depth / 2, hw = blade.width / 2, hh = blade.height / 2;
  const face = (side: 1 | -1): Plane => (s, v, out) => [bx + side * (half + out), by + v, bz - side * s];
  // Low keeps one lettered face (east, the side seen with the main sign) on a flat panel.
  if (high) {
    for (const side of [1, -1] as const) {
      const f = face(side);
      quad(dark, f(-hw, -hh, 0), f(hw, -hh, 0), f(hw, hh, 0), f(-hw, hh, 0), CASE);
    }
    const corner = (x: number, y: number, z: number) => [bx + x * half, by + y * hh, bz + z * hw];
    for (const z of [-1, 1]) quad(dark, corner(-1, -1, z), corner(1, -1, z), corner(1, 1, z), corner(-1, 1, z), CASE);
    for (const y of [-1, 1]) quad(dark, corner(-1, y, -1), corner(1, y, -1), corner(1, y, 1), corner(-1, y, 1), CASE);
  } else {
    const f = face(1);
    quad(dark, f(-hw, -hh, 0), f(hw, -hh, 0), f(hw, hh, 0), f(-hw, hh, 0), CASE);
  }
  for (const side of high ? [1, -1] as const : [1] as const) {
    const f = face(side);
    const lettering: Plane = (s, v, out) => f(s, v, 0.04 + out);
    let top = hh - 0.15;
    icon(lettering, 0, top - blade.icon / 2, blade.icon, 0);
    top -= blade.icon + 0.12 + blade.cap;
    for (const c of word) {
      glyph(lettering, c, -letters[c].w * blade.cap * blade.stretch / 2, top, blade.cap, blade.stretch, 0);
      top -= blade.pitch;
    }
  }

  const material = () => new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  const mesh = (builder: Builder, name: string) => {
    const m = new Mesh(builder.geometry(), material());
    m.name = name;
    m.receiveShadow = true;
    return m;
  };
  const day = mesh(all, 'Regal sign by day'), cases = mesh(dark, 'Regal sign cases'), faces = mesh(lit, 'Regal sign faces');
  faces.material.emissive.set('#ff5f14');
  faces.material.emissiveIntensity = 0;
  cases.visible = faces.visible = false;
  const near = new Group();
  near.add(day, cases, faces);
  const group = new LOD();
  group.name = 'Regal Cinema sign';
  group.position.set(...origin);
  group.addLevel(near, 0);
  group.addLevel(new Object3D(), REGAL_FAR_M, 0.05);

  return {
    group,
    floor,
    setNight(night: number) {
      const glow = regalNight(night);
      day.visible = glow <= 0.02;
      cases.visible = faces.visible = !day.visible;
      faces.material.emissiveIntensity = glow * 0.9;
    },
    dispose() {
      for (const m of [day, cases, faces]) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
