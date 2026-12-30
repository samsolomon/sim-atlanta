import { DoubleSide, Group, Mesh, MeshLambertMaterial, ShapeUtils, Vector2 } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
import { atlanticFacade } from './atlantic-facade';
import { Builder, compactAttributes, pointInRing, rng, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * The brick blocks north of 17th Street at Atlantic Station: 17th Street Lofts (OSM way 269542145),
 * District Lofts (269542149) and the two blocks over the shops on Market Street (269542218, 269542223).
 * +x east, +z south, `origin` City x and z. y = 0 is the deck top, 276.25 m NAVD88. Roof heights are
 * the Georgia B2 point cloud (flown 2018); storey lines and openings are estimated from street photos.
 * No building, shop or company lettering.
 */
export type LoftsId = 'lofts17' | 'district' | 'market';
const DECK = 276.25;
const GLASS = '#8598a8', DARK = '#5a5d62', RAIL = '#c9c8c2', AWNING = '#4a4c52', ROOFING = '#9c9a94', LAMP = '#ffdca6';

interface Part { ring: P2[]; h: number; wall: string; base: string; ground: number; kind: 'loggia' | 'grid' | 'trio'; pier?: string }
const part = (roof: number, ring: P2[], wall: string, base: string, ground: number, kind: Part['kind'], pier?: string): Part =>
  ({ ring, h: roof - DECK, wall, base, ground, kind, pier });

const BUFF = '#c6ad8b', PINK = '#c4816c', RED = '#b87766', WHITE = '#e2dfd6', CREAM = '#d9d0bd';

export const LOFTS: Record<LoftsId, { name: string; origin: P2; parts: Part[] }> = {
  lofts17: { name: '17th Street Lofts', origin: [-373.7, -4248.8], parts: [
    part(302.2, [[-410.7, -4227], [-373.1, -4226.6], [-337.2, -4226.3], [-336.8, -4270.8], [-392.1, -4271.3], [-392.2, -4266.6], [-402.8, -4266.7], [-405, -4266.4], [-406.9, -4265.5], [-408.6, -4264.1], [-409.7, -4262.3], [-410.4, -4260.2]], BUFF, CREAM, 5, 'loggia', CREAM),
  ] },
  district: { name: 'District Lofts', origin: [-491, -4250], parts: [
    // One surveyed roof, split where the street face turns from pink brick to cream (estimated).
    part(295.5, [[-536.2, -4272.8], [-536.4, -4243.7], [-536.6, -4228.2], [-485, -4227.8], [-485, -4272.4]], PINK, CREAM, 5, 'loggia'),
    part(295.5, [[-485, -4272.4], [-485, -4227.8], [-465, -4227.6], [-464.5, -4271.6], [-464.5, -4272.2]], CREAM, CREAM, 5, 'loggia'),
    part(281.9, [[-446.3, -4227.4], [-446, -4255.2], [-446.9, -4262.3], [-445.4, -4263.5], [-446.2, -4267], [-448.2, -4269.9], [-451.1, -4272], [-455.7, -4272.9], [-455.7, -4271.5], [-464.5, -4271.6], [-465, -4227.6]], WHITE, WHITE, 5.2, 'grid'),
  ] },
  market: { name: 'Market Street blocks', origin: [-364, -4336], parts: [
    part(294.5, [[-392, -4295.8], [-392.1, -4291.3], [-336, -4290.6], [-336, -4292.8], [-387.3, -4293.5], [-387.3, -4295.8]], RED, WHITE, 10.8, 'trio'),
    part(300.9, [[-336, -4292.8], [-335.7, -4316.3], [-387, -4317], [-387, -4314.4], [-391.8, -4314.4], [-392, -4295.8], [-387.3, -4295.8], [-387.3, -4293.5]], RED, WHITE, 10.8, 'trio'),
    part(304.5, [[-381.3, -4299.2], [-341, -4298.8], [-340.9, -4310.4], [-381.2, -4310.8]], RED, RED, 10.8, 'trio'),
    part(294.1, [[-387, -4317], [-335.7, -4316.3], [-335.6, -4318.2], [-391.7, -4318.9], [-391.8, -4314.4], [-387, -4314.4]], RED, WHITE, 10.8, 'trio'),
    part(287.1, [[-335.5, -4326], [-391.6, -4326.7], [-391.7, -4318.9], [-335.6, -4318.2]], WHITE, WHITE, 5.2, 'grid'),
    part(300.9, [[-335.5, -4379.6], [-386.4, -4380], [-386.5, -4377.5], [-391.3, -4377.6], [-391.5, -4359.2], [-386.9, -4359.2], [-386.9, -4356.8], [-335.8, -4356.3]], RED, WHITE, 5.2, 'trio'),
    part(304.5, [[-380.6, -4374.1], [-380.7, -4362.3], [-340, -4362], [-339.9, -4373.7]], RED, RED, 5.2, 'trio'),
    // The two low porches have no surveyed roof; 4.5 m is an estimate.
    part(280.75, [[-391.4, -4363.6], [-393.7, -4363.6], [-393.7, -4356], [-391.5, -4356], [-391.5, -4359.2]], WHITE, WHITE, 4.5, 'grid'),
    part(280.75, [[-385.8, -4354.6], [-385.8, -4352.3], [-368.9, -4352.1], [-368.9, -4354.5]], WHITE, WHITE, 4.5, 'grid'),
  ] },
};

const local = (id: LoftsId, ring: P2[]): P2[] => ring.map(([x, z]) => [x - LOFTS[id].origin[0], z - LOFTS[id].origin[1]]);
export const loftParts = (id: LoftsId): Part[] => LOFTS[id].parts.map(p => ({ ...p, ring: local(id, p.ring) }));

/** Each wall with a point `t` metres along and `out` metres off it. */
function walls(ring: P2[]) {
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let n: P2 = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
    if (pointInRing((a[0] + b[0]) / 2 + n[0] * .05, (a[1] + b[1]) / 2 + n[1] * .05, ring)) n = [-n[0], -n[1]];
    const p = (t: number, y: number, out = 0) => [a[0] + (b[0] - a[0]) * t / length + n[0] * out, y, a[1] + (b[1] - a[1]) * t / length + n[1] * out];
    return { n, length, p };
  });
}
type Wall = ReturnType<typeof walls>[number];
/** How high a neighbouring part hides this wall at `t`. */
const hidden = (parts: Part[], own: Part, w: Wall, t: number) => {
  const [x, , z] = w.p(t, 0, .6);
  return Math.max(0, ...parts.filter(q => q !== own && pointInRing(x, z, q.ring)).map(q => q.h));
};

type Shell = NonNullable<ReturnType<typeof localLandmarkShell>>;

function building(shell: Shell, parts: Part[], low: boolean) {
  const { body, lights, paint } = shell;
  const random = rng(269);
  const rect = (w: Wall, t0: number, t1: number, y0: number, y1: number, color: string, out = 0, batch: Builder = body) =>
    batch.quad(w.p(t0, y0, out), w.p(t0, y1, out), w.p(t1, y1, out), w.p(t1, y0, out), color);
  const pane = (w: Wall, t0: number, t1: number, y0: number, y1: number, lit: number) => {
    rect(w, t0, t1, y0, y1, GLASS, .08, random() < lit ? lights : body);
    if (low) return;
    rect(w, t0 - .12, t1 + .12, y1, y1 + .22, CREAM, .12);
    rect(w, (t0 + t1) / 2 - .04, (t0 + t1) / 2 + .04, y0, y1, DARK, .1);
  };
  for (const s of parts) {
    const dress = (colour: string, draw: () => void) => low ? draw() : paint(colour === WHITE || colour === CREAM ? surfaces.stucco() : surfaces.brick({ colour: 'buff' }), draw);
    const floors = Math.max(0, Math.floor((s.h - s.ground - .5) / 3.3));
    const pitch = floors ? (s.h - s.ground - .6) / floors : 0;
    for (const w of walls(s.ring)) {
      const cover = hidden(parts, s, w, w.length / 2);
      if (cover >= s.h) continue;
      dress(s.base, () => rect(w, 0, w.length, 0, Math.min(s.ground, s.h), s.base));
      if (s.h > s.ground) dress(s.wall, () => rect(w, 0, w.length, s.ground, s.h, s.wall));
      rect(w, 0, w.length, s.h - .45, s.h, CREAM, .2);
      if (w.length < 4) continue;
      if (s.h > s.ground && cover < s.ground) rect(w, 0, w.length, s.ground, s.ground + .45, CREAM, .2);
      const bays = Math.max(1, Math.round(w.length / 5.6)), width = w.length / bays;
      for (let i = 0; i < bays; i++) {
        const t0 = i * width, t1 = t0 + width, mid = t0 + width / 2;
        const covered = hidden(parts, s, w, mid);
        // Shopfront, with an awning on every other bay.
        if (covered < 1) {
          pane(w, t0 + .7, t1 - .7, .5, Math.min(3.7, s.h - .9), .75);
          if (i % 2 === 0) body.quad(w.p(t0 + .6, 4.2, .05), w.p(t0 + .6, 3.6, 1), w.p(t1 - .6, 3.6, 1), w.p(t1 - .6, 4.2, .05), AWNING);
        }
        // The tall white shop base has a second row of show windows.
        if (s.ground > 8 && covered < 6) pane(w, t0 + .5, t1 - .5, 5.8, 9.4, .5);
        const loggia = s.kind === 'loggia' && i % 3 !== 1;
        for (let f = 0; f < floors; f++) {
          const y = s.ground + .3 + f * pitch;
          if (y < covered) continue;
          if (loggia) {
            rect(w, t0 + .75, t1 - .75, y + .15, y + pitch - .45, DARK, .06);
            pane(w, t0 + 1.4, t1 - 1.4, y + .15, y + pitch - .9, .3);
            if (!low) rect(w, t0 + .75, t1 - .75, y + .9, y + 1.1, RAIL, .3);
            if (!low) rect(w, t0 + .75, t1 - .75, y, y + .18, CREAM, .3);
          } else if (s.kind === 'trio') {
            for (const k of [-1, 0, 1]) pane(w, mid + k * 1.45 - .55, mid + k * 1.45 + .55, y + .7, y + pitch - .5, .22);
            if (!low) rect(w, t0 + .5, t1 - .5, y + .35, y + .65, CREAM, .1);
          } else {
            for (const k of [-1, 1]) pane(w, mid + k * 1.1 - .85, mid + k * 1.1 + .85, y + .7, y + pitch - .6, .22);
          }
        }
      }
      // Piers between the bays.
      if (s.h > s.ground && s.kind !== 'grid') for (let i = 0; i <= bays; i++) {
        const t = Math.min(w.length - .3, Math.max(.3, i * width));
        const from = Math.max(s.ground, hidden(parts, s, w, t));
        if (from >= s.h - 1) continue;
        const pier = s.pier ?? s.wall;
        rect(w, t - .3, t + .3, from, s.h - .45, pier, .35);
        if (!low) {
          for (const side of [-.3, .3]) body.quad(w.p(t + side, from, 0), w.p(t + side, s.h - .45, 0), w.p(t + side, s.h - .45, .35), w.p(t + side, from, .35), pier);
          rect(w, t - .38, t + .38, s.h - 3.8, s.h - 3.4, CREAM, .42);
        }
      }
    }
    for (const [a, b, c] of ShapeUtils.triangulateShape(s.ring.map(([x, z]) => new Vector2(x, z)), [])) {
      const p = (i: number) => [s.ring[i][0], s.h - .2, s.ring[i][1]];
      body.tri(p(a), p(c), p(b), ROOFING);
    }
  }
}

export function createAtlanticLofts(id: LoftsId, low: boolean) {
  const parts = loftParts(id);
  const site: VBuilding = { id: `lab:${id}`, h: null, floors: null, rings: [parts[0].ring] };
  const shell = localLandmarkShell([site], site, LOFTS[id].name, [0, 0], [1, 0], [], 0, 0)!;
  building(shell, parts, low);
  const model = shell.finish(LAMP, .65);
  model.group.traverse(o => { if (o instanceof Mesh) compactAttributes(o.geometry); });
  return model;
}

/** The Lab view: the block on a stand-in for the deck. */
export function createAtlanticLoftsLab(id: LoftsId, low: boolean) {
  const model = createAtlanticLofts(id, low);
  const all = loftParts(id).flatMap(p => p.ring);
  const x = Math.max(...all.map(p => Math.abs(p[0]))) + 7, z = Math.max(...all.map(p => Math.abs(p[1]))) + 7;
  const b = new Builder();
  b.quad([-x, -.08, -z], [-x, -.08, z], [x, -.08, z], [x, -.08, -z], '#a9a59c');
  const stage = new Mesh(b.geometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  stage.name = 'Lab stage: deck stand-in';
  stage.userData.labOnly = true;
  stage.userData.outsideFit = true;
  stage.receiveShadow = true;
  model.group.add(stage);
  return model;
}

/** The distant form: walls with one window band a storey, one draw. */
export function createAtlanticLoftsFar(id: LoftsId, night = { value: 0 }) {
  const { body: b, mark, finish } = atlanticFacade(`${LOFTS[id].name} (far)`, night);
  const parts = loftParts(id).filter(p => p.h > 5);
  for (const s of parts) {
    walls(s.ring).forEach((w, i) => {
      const cover = hidden(parts, s, w, w.length / 2);
      if (cover >= s.h) return;
      const quad = (y0: number, y1: number, color: string, out: number) => b.quad(w.p(0, y0, out), w.p(0, y1, out), w.p(w.length, y1, out), w.p(w.length, y0, out), color);
      quad(cover, s.h, s.wall, 0);
      if (s.base !== s.wall && cover < s.ground) quad(cover, s.ground, s.base, .1);
      if (w.length < 5) return;
      // Short runs of glass, so that only some of them light.
      const runs = Math.max(1, Math.round(w.length / 14)), run = w.length / runs;
      for (let f = 0, y = s.ground + 1; y + 2 < s.h; f++, y += 3.4) {
        if (y < cover) continue;
        for (let r = 0; r < runs; r++) {
          const a = r * run + .6, c = (r + 1) * run - .6, start = b.vertices;
          b.quad(w.p(a, y, .15), w.p(a, y + 1.7, .15), w.p(c, y + 1.7, .15), w.p(c, y, .15), GLASS);
          if ((i + f * 2 + r * 3) % 5 === 0) mark(start, -2);
        }
      }
    });
    for (const [x, y, z] of ShapeUtils.triangulateShape(s.ring.map(([u, v]) => new Vector2(u, v)), [])) {
      const p = (k: number) => [s.ring[k][0], s.h, s.ring[k][1]];
      b.tri(p(x), p(z), p(y), ROOFING);
    }
  }
  return finish() as Group;
}
