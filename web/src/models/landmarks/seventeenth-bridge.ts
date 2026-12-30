import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial } from 'three';
import survey from '../../city/fixtures/seventeenth-street.json';
import { drawSeventeenthStreet } from '../../city/seventeenth-street';
import type { TerrainCity, TransportRun } from '../../terrain/transport-data';
import { Builder } from '../../vignette/geom';
import heights from './seventeenth-bridge-ground.json';

/**
 * Lab study of the 17th Street Bridge piers (#1458). "Before" is City's own drawing code. "After" is
 * the same buffers with the pier triangles swapped for `drawBridgePiers`; deck, girders, walks,
 * landings and end walls are untouched. Geometry stays in City coordinates, because City's night fill
 * reads them; the mesh is moved to the Lab origin.
 */
type Point = [number, number, number];
const rows = survey.rows;
export const BRIDGE_ZERO = heights.sceneZero;
/** City x, z and NAVD88 height that sit at the Lab origin. */
export const BRIDGE_ORIGIN = { x: -28, z: -4184, navd88: 263 };
/**
 * The pier rows the photos show, by City x, with their shaft counts. City's loop also has rows at
 * x −22 and 62; Street View shows open span at both (see the handoff). −75 and 26 keep City's x.
 */
export const PIERS = [{ x: -135, shafts: 7 }, { x: -75, shafts: 6 }, { x: 26, shafts: 6 }];
/** City's pier loop: five bents of four columns and four flares, then a cap beam, 10 triangles each. */
export const CITY_PIER_TRIANGLES = 5 * (4 * 2 + 1) * 10;
/** Shafts across the deck; the outer two are pulled in so their heads stay under it. */
const spread = (n: number) => n === 6 ? [.04, .19, .39, .6, .81, .96]
  : Array.from({ length: n }, (_, i) => .04 + .92 * i / (n - 1));
const CONCRETE = '#bcaf94', HEAD = '#c6baa0', SOFFIT = '#a99d84', STEEL = '#c39a34';

/** Scene height of the bare earth (5 m DEM resampled every 6 m; inferred). */
export function bridgeGround(x: number, z: number): number {
  const { x0, z0, step, cols, rows: n, h } = heights;
  const u = Math.max(0, Math.min(cols - 1.001, (x - x0) / step)), v = Math.max(0, Math.min(n - 1.001, (z - z0) / step));
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  const at = (c: number, r: number) => h[r * cols + c];
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b - BRIDGE_ZERO;
}

/** City's deck coordinate: station `s` along the surveyed rows, `f` north to south, `lift` above the tread. */
export function deckPoint(s: number, f: number, lift: number): Point {
  const i = Math.max(0, Math.min(Math.floor(s), rows.length - 2)), a = rows[i], b = rows[i + 1];
  const mix = (p: number, q: number, t: number) => p + (q - p) * t;
  return [
    mix(mix(a[0], a[3], f), mix(b[0], b[3], f), s - i),
    mix(mix(a[2], a[5], f), mix(b[2], b[5], f), s - i) - BRIDGE_ZERO + lift,
    mix(mix(a[1], a[4], f), mix(b[1], b[4], f), s - i),
  ];
}

/** Station of a bent, from its City x at the deck centre line (City's own rule). */
function station(x: number) {
  const i = rows.findIndex((r) => (r[0] + r[3]) / 2 >= x);
  const previous = deckPoint(i - 1, .5, 0), next = deckPoint(i, .5, 0);
  return i - 1 + (x - previous[0]) / (next[0] - previous[0]);
}

/** A point in a bent's plane: `f` across the deck, `h` below the tread, `ds` rows along it. */
function bentSeat(x: number) {
  const s = station(x);
  // The western carriageways cross the rows at a skew.
  return (f: number, h: number, ds = 0) => deckPoint(s + (x === -75 ? .68 * (f - .5) : 0) + ds, f, h);
}

/** Centre of every proposed shaft, at tread height. */
export const pierFeet = () => PIERS.flatMap(({ x, shafts }) => spread(shafts).map((f) => ({ x, point: bentSeat(x)(f, 0) })));
export const SHAFT_FOOT_RADIUS = 1.15;

/**
 * The proposed piers: round (octagonal; six-sided on Low) shafts, flared heads, arched caps and,
 * on High, yellow cross frames between the girders. Heights are metres below the tread.
 * Sizes are estimates from March 2025 Street View.
 */
export function drawBridgePiers(mesh: Builder, ground: (x: number, z: number) => number | null, low: boolean) {
  const sides = low ? 6 : 8;
  const BASE = SHAFT_FOOT_RADIUS, NECK = 1, HEAD_R = 1.5, SPRING = -4.2, CAP = -2.35, BEAM = -2.75, CROWN = -3.05;
  for (const { x, shafts } of PIERS) {
    const s = station(x), seat = bentSeat(x), SHAFTS = spread(shafts), LAST = SHAFTS.length - 1;
    const ring = (c: Point, r: number): Point[] => Array.from({ length: sides }, (_, k) => {
      const t = (k + .5) / sides * Math.PI * 2;
      return [c[0] + Math.cos(t) * r, c[1], c[2] + Math.sin(t) * r];
    });
    const sleeve = (a: Point[], b: Point[], color: string) => a.forEach((p, k) => {
      const n = (k + 1) % sides;
      mesh.quad(p, a[n], b[n], b[k], color);
    });
    for (const f of SHAFTS) {
      const neck = seat(f, SPRING);
      // Each foot corner sits just under the ground beneath it.
      const foot = ring(neck, BASE).map((p): Point => [p[0], (ground(p[0], p[2]) ?? p[1]) - .15, p[2]]);
      const collar = ring(neck, NECK);
      sleeve(foot, collar, CONCRETE);
      sleeve(collar, ring(seat(f, CAP), HEAD_R), HEAD);
    }
    // Straight cap under the girders.
    const thick = .8, along = Math.abs(deckPoint(s + .5, .5, 0)[0] - deckPoint(s - .5, .5, 0)[0]);
    const face = (f: number, h: number, side: number) => seat(f, h, side * thick / along);
    for (const side of [-1, 1]) mesh.quad(face(SHAFTS[0], BEAM, side), face(SHAFTS[LAST], BEAM, side), face(SHAFTS[LAST], CAP, side), face(SHAFTS[0], CAP, side), HEAD);
    // High's arch soffits close the underside; Low needs the flat one.
    if (low) mesh.quad(face(SHAFTS[0], BEAM, -1), face(SHAFTS[LAST], BEAM, -1), face(SHAFTS[LAST], BEAM, 1), face(SHAFTS[0], BEAM, 1), CONCRETE);
    for (const f of [SHAFTS[0], SHAFTS[LAST]]) mesh.quad(face(f, BEAM, -1), face(f, BEAM, 1), face(f, CAP, 1), face(f, CAP, -1), CONCRETE);
    for (let k = 1; k < SHAFTS.length; k++) {
      const width = Math.hypot(...[0, 2].map((i) => seat(SHAFTS[k], 0)[i] - seat(SHAFTS[k - 1], 0)[i]));
      const inset = (SHAFTS[k] - SHAFTS[k - 1]) * NECK * .6 / width;
      const a = SHAFTS[k - 1] + inset, b = SHAFTS[k] - inset;
      const f = (t: number) => a + (b - a) * t;
      if (low) {
        // A haunch at each springing suggests the arch.
        for (const side of [-1, 1]) for (const [from, to] of [[0, .4], [1, .6]])
          mesh.tri(face(f(from), SPRING, side), face(f(to), BEAM, side), face(f(from), BEAM, side), CONCRETE);
        // A soffit across the cap joins each pair; the two haunches slope opposite ways.
        for (const [from, to] of [[0, .4], [.6, 1]]) {
          const [p, q] = from === 0 ? [SPRING, BEAM] : [BEAM, SPRING];
          mesh.quad(face(f(from), p, -1), face(f(to), q, -1), face(f(to), q, 1), face(f(from), p, 1), SOFFIT);
        }
        continue;
      }
      const curve = [0, .25, .75, 1], rise = [SPRING, CROWN - .15, CROWN - .15, SPRING];
      for (let n = 1; n < curve.length; n++) {
        const t = curve[n - 1], u = curve[n], p = rise[n - 1], q = rise[n];
        for (const side of [-1, 1]) mesh.quad(face(f(t), p, side), face(f(u), q, side), face(f(u), BEAM, side), face(f(t), BEAM, side), CONCRETE);
        mesh.quad(face(f(t), p, -1), face(f(u), q, -1), face(f(u), q, 1), face(f(t), p, 1), SOFFIT);
      }
      // Two crossed flat members in the bay above the cap, one plane on the bent's centre line.
      for (const [p, q] of [[-2.2, -.75], [-.75, -2.2]]) {
        const u = SHAFTS[k - 1] + .026, v = SHAFTS[k] - .026;
        mesh.quad(seat(u, p), seat(v, q), seat(v, q + .3), seat(u, p + .3), STEEL);
      }
    }
  }
}

/** City's whole bridge, as it draws today, from its own function. Its first triangles are the piers. */
export function cityBridge(): Builder {
  const street = { kind: 'bridge', name: '17th Street Northwest', cls: 'secondary', pts: [[rows[0][0], rows[0][1]], [rows.at(-1)![0], rows.at(-1)![1]]] };
  const city = { bounds: { minZ: -4900 }, roads: [], terrainTransport: { roads: [street as unknown as TransportRun] } };
  const mesh = new Builder();
  drawSeventeenthStreet(city as unknown as TerrainCity, BRIDGE_ZERO, bridgeGround, mesh, new Map(), new Set());
  return mesh;
}

/** A copy of the night fill City gives this bridge's batch (terrain/transport.ts). */
function cityNightFill(material: MeshLambertMaterial, night: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bridgeNight = night;
    shader.vertexShader = 'varying float bridgeSpill;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float bankFade = smoothstep(-207.0,-167.0,position.x) * (1.0-smoothstep(112.0,136.0,position.x));
      float pierDistance = min(min(abs(position.x+135.0), abs(position.x+75.0)),
        min(abs(position.x+22.0),min(abs(position.x-26.0),abs(position.x-62.0))));
      float pool = mix(.35,1.0,1.0-smoothstep(1.5,16.0,pierDistance));
      float nearSpan = 1.0-smoothstep(20.0,36.0,abs(position.z+4192.0+.30*position.x));
      bridgeSpill = (1.0-.77*abs(normal.y)) * bankFade * pool * nearSpan;`);
    shader.fragmentShader = 'uniform float bridgeNight; varying float bridgeSpill;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight += diffuseColor.rgb * vec3(.54, .40, .25) * bridgeNight * bridgeSpill;\n#include <opaque_fragment>');
  };
}

function toMesh(builder: Builder, material: MeshLambertMaterial) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(builder.pos, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(builder.col, 3));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, material);
  mesh.position.set(-BRIDGE_ORIGIN.x, BRIDGE_ZERO - BRIDGE_ORIGIN.navd88, -BRIDGE_ORIGIN.z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Lab staging only: the sampled ground, with illustrative asphalt in the gaps between the bents. */
function stage() {
  const mesh = new Builder(), { x0, z0, step, cols, rows: n } = heights;
  const at = (x: number, z: number) => [x, bridgeGround(x, z) - .05, z];
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const x = x0 + i * step, z = z0 + j * step;
    const road = [[-126, -84], [-66, -32], [-14, 18], [32, 56]].some(([a, b]) => x + step / 2 > a && x + step / 2 < b);
    mesh.quad(at(x, z), at(x, z + step), at(x + step, z + step), at(x + step, z), road ? '#6b6b6a' : '#8c9270');
  }
  return mesh;
}

export function createSeventeenthBridge(low: boolean, before = false) {
  const night = { value: 0 };
  const bridge = cityBridge();
  if (!before) {
    const piers = new Builder();
    drawBridgePiers(piers, bridgeGround, low);
    bridge.pos = piers.pos.concat(bridge.pos.slice(CITY_PIER_TRIANGLES * 9));
    bridge.col = piers.col.concat(bridge.col.slice(CITY_PIER_TRIANGLES * 9));
  }
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  cityNightFill(material, night);
  const context = toMesh(stage(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  context.userData.labOnly = true;
  const group = new Group().add(toMesh(bridge, material), context);
  return { group, setNight(value: number) { night.value = value; } };
}
