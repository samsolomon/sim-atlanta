import { Group, Mesh } from 'three';
import { surfaces, type Surface } from '../../materials';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { Builder, compactAttributes, type P2 } from '../../vignette/geom';
import { faceAt, patch, span, taper, type Tower } from './tower-kit';

/**
 * Parts shared by the two Peachtree cathedrals. Local frame: metres, +x east, +z south. Every part
 * draws into one building's shell, so a cathedral stays two draws (stone and lit windows).
 */
export type Face = [P2, P2];

/** A face `length` long, centred on (x, z), looking toward `out`. */
export function facing(x: number, z: number, length: number, out: 'n' | 's' | 'e' | 'w'): Face {
  const h = length / 2;
  if (out === 'n') return [[x - h, z], [x + h, z]];
  if (out === 's') return [[x + h, z], [x - h, z]];
  if (out === 'e') return [[x, z - h], [x, z + h]];
  return [[x, z + h], [x, z - h]];
}

/** A quad wound so its normal points up, whichever way the corners were listed. */
export function upQuad(b: Builder, p: number[], q: number[], r: number[], s: number[], color: string) {
  const ux = q[0] - p[0], uz = q[2] - p[2], vx = r[0] - p[0], vz = r[2] - p[2];
  if (uz * vx - ux * vz >= 0) b.quad(p, q, r, s, color);
  else b.quad(s, r, q, p, color);
}

/** A triangle on a face, from three (metres along, height) points listed like `patch` corners. */
function tri(b: Builder, face: Face, out: number, a: P2, c: P2, d: P2, color: string) {
  const length = span(face), at = ([s, y]: P2) => faceAt(face, s / length, y, out);
  b.tri(at(a), at(c), at(d), color);
}

/** An upright pointed-arch panel: jambs to `spring`, then `steps` chords a side up to the point. */
export function lancet(b: Builder, face: Face, mid: number, half: number, sill: number, spring: number, rise: number, out: number, color: string, steps: number) {
  const centre: P2 = [mid, spring];
  const head: P2[] = [];
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    // A two-centred (pointed) arch, each side an arc struck from the far jamb, scaled to `rise`.
    head.push([mid + half - 2 * half * Math.cos(k * Math.PI / 3), spring + rise * Math.sin(k * Math.PI / 3) / Math.sin(Math.PI / 3)]);
  }
  for (let i = steps - 1; i >= 0; i--) head.push([2 * mid - head[i][0], head[i][1]]);
  const ring: P2[] = [[mid - half, sill], ...head, [mid + half, sill]];
  ring.forEach((p, i) => tri(b, face, out, centre, p, ring[(i + 1) % ring.length], color));
}

/** A round window. */
export function oculus(b: Builder, face: Face, mid: number, y: number, r: number, out: number, color: string, sides: number) {
  const point = (i: number): P2 => [mid - r * Math.cos(i / sides * Math.PI * 2), y + r * Math.sin(i / sides * Math.PI * 2)];
  for (let i = 0; i < sides; i++) tri(b, face, out, [mid, y], point(i), point(i + 1), color);
}

/** The triangle of stone under a roof pitch, standing on the face at `eave`. */
export function gableEnd(t: Tower, face: Face, eave: number, ridge: number, color: string) {
  const length = span(face);
  tri(t.body, face, 0, [0, eave], [length / 2, ridge], [length, eave], color);
}

/** A two-plane roof over a rectangle, its ridge running along x or z. */
export function pitched(t: Tower, x0: number, x1: number, z0: number, z1: number, eave: number, ridge: number, along: 'x' | 'z', color: string) {
  if (along === 'z') {
    const m = (x0 + x1) / 2;
    upQuad(t.body, [x0, eave, z0], [x0, eave, z1], [m, ridge, z1], [m, ridge, z0], color);
    upQuad(t.body, [x1, eave, z0], [x1, eave, z1], [m, ridge, z1], [m, ridge, z0], color);
  } else {
    const m = (z0 + z1) / 2;
    upQuad(t.body, [x0, eave, z0], [x1, eave, z0], [x1, ridge, m], [x0, ridge, m], color);
    upQuad(t.body, [x0, eave, z1], [x1, eave, z1], [x1, ridge, m], [x0, ridge, m], color);
  }
}

/** A stepped buttress standing against a face at `mid` metres along it, with sloped stone caps. */
export function buttress(t: Tower, face: Face, mid: number, width: number, depth: number, height: number, stone: string, cap: string) {
  const length = span(face);
  const s0 = (mid - width / 2) / length, s1 = (mid + width / 2) / length;
  const stage = (lo: number, hi: number, d: number, back: number) => {
    const a = (s: number, y: number, o: number) => faceAt(face, s, y, o);
    t.body.quad(a(s0, lo, d), a(s0, hi, d), a(s1, hi, d), a(s1, lo, d), stone);
    t.body.quad(a(s0, lo, 0), a(s0, hi, 0), a(s0, hi, d), a(s0, lo, d), stone);
    t.body.quad(a(s1, lo, d), a(s1, hi, d), a(s1, hi, 0), a(s1, lo, 0), stone);
    upQuad(t.body, a(s0, hi, d), a(s1, hi, d), a(s1, hi + (d - back) * 1.2, back), a(s0, hi + (d - back) * 1.2, back), cap);
  };
  stage(0, height * .6, depth, depth * .55);
  stage(height * .6, height, depth * .55, 0);
}

/** A square shaft with a pointed cap. */
export function pinnacle(t: Tower, x: number, z: number, half: number, lo: number, shaft: number, tip: number, stone: string, cap: string) {
  const ring = (h: number): P2[] => [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]];
  taper(t, ring(half), ring(half), lo, shaft, stone);
  // Flush with the shaft: an overhanging cap has an open underside that inks as specks.
  const base = ring(half);
  base.forEach((p, i) => {
    const q = base[(i + 1) % 4];
    t.body.tri([p[0], shaft, p[1]], [x, tip, z], [q[0], shaft, q[1]], cap);
  });
}

/** A thin upright cross. */
export function cross(t: Tower, face: Face, mid: number, y: number, size: number, out: number, color: string) {
  const length = span(face);
  patch(t, face, (mid - size * .09) / length, (mid + size * .09) / length, y, y + size, out, color);
  patch(t, face, (mid - size * .32) / length, (mid + size * .32) / length, y + size * .58, y + size * .74, out + .01, color);
}

/** Windows and gable copings in one building's stone and glass. */
export function glazing(trim: string, glass: string) {
  return {
    /** A traceried window: pale stone surround, dark glass and, if lit, a pane that glows at night. */
    window_(t: Tower, low: boolean, face: Face, mid: number, half: number, sill: number, spring: number, rise: number, lit: boolean) {
      if (!low) lancet(t.body, face, mid, half + .28, sill - .28, spring, rise + .4, .06, trim, 4);
      lancet(lit ? t.lights : t.body, face, mid, half, sill, spring, rise, .11, glass, low ? 1 : 4);
      if (!low && half > .8) {
        // Mullions, proud of the pane.
        const length = span(face);
        for (const s of half > 1.6 ? [-.34, .34] : [0]) patch(t, face, (mid + s * half - .08) / length, (mid + s * half + .08) / length, sill, spring, .15, trim);
      }
    },
    rose(t: Tower, low: boolean, face: Face, mid: number, y: number, r: number, lit: boolean) {
      if (!low) oculus(t.body, face, mid, y, r + .28, .06, trim, 12);
      oculus(lit ? t.lights : t.body, face, mid, y, r, .11, glass, low ? 6 : 12);
    },
    /** A sloped coping up each side of a gable. */
    coping(t: Tower, face: Face, eave: number, ridge: number) {
      const length = span(face);
      for (const [from, to] of [[0, length / 2], [length, length / 2]]) {
        const at = (s: number, y: number) => faceAt(face, s / length, y, .03);
        // Lapped a little over the stone under it, so no pinholes open along the joint.
        const q = [at(from, eave - .1), at(from, eave + .55), at(to, ridge + .55), at(to, ridge - .1)];
        if (from < to) t.body.quad(q[0], q[1], q[2], q[3], trim);
        else t.body.quad(q[3], q[2], q[1], q[0], trim);
      }
    },
  };
}

/** Finishes a cathedral: High walls and roofs take library surfaces, Low stays plain. */
export function painter(t: Tower, low: boolean) {
  return <T>(surface: Surface, draw: () => T): T => low ? draw() : t.paint(surface, draw);
}
export const SLATE_SURFACE = surfaces.slate();

/** The distant stand-in: boxes and their roofs, one draw. */
export function farChurch(name: string, parts: { x0: number; x1: number; z0: number; z1: number; eave: number; ridge: number; along: 'x' | 'z' }[], stone: string, roof: string) {
  const b = new Builder();
  const t = { body: b, lights: b } as unknown as Tower;
  for (const p of parts) {
    for (const [face, gable] of [
      [facing((p.x0 + p.x1) / 2, p.z0, p.x1 - p.x0, 'n'), p.along === 'z'],
      [facing((p.x0 + p.x1) / 2, p.z1, p.x1 - p.x0, 's'), p.along === 'z'],
      [facing(p.x1, (p.z0 + p.z1) / 2, p.z1 - p.z0, 'e'), p.along === 'x'],
      [facing(p.x0, (p.z0 + p.z1) / 2, p.z1 - p.z0, 'w'), p.along === 'x'],
    ] as [Face, boolean][]) {
      patch(t, face, 0, 1, 0, p.eave, 0, stone);
      if (gable && p.ridge > p.eave) gableEnd(t, face, p.eave, p.ridge, stone);
    }
    if (p.ridge > p.eave) pitched(t, p.x0, p.x1, p.z0, p.z1, p.eave, p.ridge, p.along, roof);
    else upQuad(b, [p.x0, p.eave, p.z0], [p.x1, p.eave, p.z0], [p.x1, p.eave, p.z1], [p.x0, p.eave, p.z1], roof);
  }
  const mesh = new Mesh(compactAttributes(b.geometry({ byteNormals: true })), new StaticLandmarkMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  const group = new Group();
  group.name = `${name} (far)`;
  group.add(mesh);
  return group;
}
