import { DoubleSide, Group, Mesh, MeshLambertMaterial } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
import { groundTrack } from '../../terrain/track-bed';
import { Builder, Line, compactAttributes, type P2 } from '../../vignette/geom';
import { drawArmourFan, drawArmourMasts, drawYardRoad } from './armour-yard';
import { shopFootprint, shopLadder, shopRoads } from './armour-shop-plan';

const concrete = '#d2d7d7';
const trim = '#e0e2df';
const green = '#5a867b';
const frame = '#49665e';
const glazing = '#476d63';
const precast = surfaces.precast({ width: 2.8, height: 3.6, strength: .55 });
const roofing = surfaces.agedCopper({ seam: .62, strength: .45 });
const walls = { wall: precast };
const rect = (x0: number, z0: number, x1: number, z1: number): P2[] =>
  [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

export const shopDoor = { width: 4.65, height: 5.15 } as const;
export const approachMeshName = 'Armour shop approaches';
export const shopShellName = 'Armour Yard repair shop';

// Ground datum is 249.6 m NAVD88. Roof planes follow the B2 lidar sections.
export function buildArmourShopShell(low: boolean, masts: boolean) {
  const site = { id: 'osm:way:269192469', rings: [shopFootprint], h: null, floors: null };
  const shell = localLandmarkShell([site], site, shopShellName, [0, 0], [1, 0], [], 0, 0)!;
  const { body, lights, paint, prism } = shell;

  function face(at: number, a: number, b: number, lo: number, hi: number, color: string, batch = body) {
    batch.quad([at, lo, a], [at, hi, a], [at, hi, b], [at, lo, b], color);
  }
  function horizontal(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, color: string) {
    body.quad([x0, y0, z0], [x0, y1, z1], [x1, y1, z1], [x1, y0, z0], color);
  }
  function railWall(x: number, z0: number, z1: number, side: -1 | 1, doors: P2[], height: number) {
    const half = shopDoor.width / 2;
    paint(precast, () => {
      face(x, z0, z1, shopDoor.height, height, concrete);
      let last = z0;
      for (const [, z] of doors) {
        face(x, last, z - half, -.15, shopDoor.height, concrete);
        last = z + half;
      }
      face(x, last, z1, -.15, shopDoor.height, concrete);
    });
    for (const [, z] of doors) {
      for (const jamb of [z - half, z + half]) {
        if (low) face(x + side * .035, jamb - .12, jamb + .12, 0, shopDoor.height, trim);
        else body.box(1.05, shopDoor.height, .24, x - side * .20, shopDoor.height / 2, jamb, trim);
      }
      body.box(1.1, .28, shopDoor.width, x - side * .22, shopDoor.height, z, '#999d8b');
      // A header and tracks continue behind the opening. The passage stays clear at rail height.
      body.box(.28, .31, shopDoor.width, x - side * 1.35, shopDoor.height - .17, z, '#4c514a');
      for (const offset of [-half, half]) {
        const v = z + offset;
        body.quad([x - side * .73, 0, v], [x - side * .73, 4.71, v],
          [x - side * 7.1, 4.71, v], [x - side * 7.1, 0, v], '#434944');
      }
      // White work lights above both sets of doors, clear of the aperture.
      face(x + side*.06, z-1.88, z+1.88, 5.34, 5.72, '#d7e6eb', lights);
      if (side === 1) {
        face(x - .82, z - 1.45, z + 1.45, 4.82, 5.01, '#a2aaa6', lights);
        face(x + .042, z - .31, z + .31, 5.38, 5.59, '#b2bcba', lights);
        // Pale inner bay walls catch the row of work lights. The panels sit against
        // the reveals and leave the centre of the aperture open for the rails.
        for (const offset of [-half + .015, half - .015]) {
          const v = z + offset;
          lights.quad([x - 2.35, .85, v], [x - 2.35, 4.5, v],
            [x - 6.8, 4.5, v], [x - 6.8, .85, v], '#737e7d');
        }
        lights.quad([x - 1.6, 4.79, z - 1.86], [x - 6.8, 4.79, z - 1.86],
          [x - 6.8, 4.79, z - 1.58], [x - 1.6, 4.79, z - 1.58], '#9caaa6');
      }
    }
    const windows = Math.round((z1 - z0) / 4.05);
    for (let i = 0; i < windows; i++) {
      const z = z0 + (i + .5) * (z1 - z0) / windows;
      const xFace = x + side * .035;
      const lit = side === 1 && i % 4 === 1;
      face(xFace, z - .73, z + .73, 7.15, 8.37, lit ? '#607765' : glazing, lit ? lights : body);
      if (!low) {
        face(xFace + side * .025, z - .045, z + .045, 7.15, 8.37, frame);
        face(xFace + side * .025, z - .73, z + .73, 7.72, 7.80, frame);
      }
    }
  }

  const west = -68.30, east = 71.44;
  const six = shopRoads.slice(0, 6);
  railWall(west, -20.04, 29.95, -1, six.map(r => r.passage[0]).reverse(), 10.8);
  railWall(east, -20.03, 29.95, 1, six.map(r => r.passage[1]).reverse(), 10.7);

  // Lower east gallery has a flat roof and a roof-level air plant. Its open bays
  // form the foreground edge of the taller standing-seam shop roof.
  paint(roofing, () => horizontal(55.72, east, -20.03, 29.95, 10.7, 10.7, '#8f9285'));
  for (const z of [-20.03, 29.95]) {
    body.box(15.72, .42, .25, 63.58, 10.84, z, '#acae9f');
  }
  prism(rect(west, 29.95, east, 68.4), -.15, 10.85, concrete, green, walls);
  prism(rect(-115.28, 26.52, -77.62, 68.55), -.15, 10.55, concrete, green, walls);
  prism(rect(-166.42, 30.29, -115.28, 55.1), -.15, 8.65, concrete, green, walls);
  prism(rect(-78.66, 68.42, -68.4, 79.81), -.15, 7.46, trim, '#7c857a', walls);

  // North annex is the shallow seventh passage and its setback is visible from the yard.
  const seventh = shopRoads[6].passage;
  const [a, b] = seventh;
  for (const [x, z0, z1, side, door] of [
    [a[0], -27.5, -20.04, -1, a],
    [b[0], -27.5, -20.03, 1, b],
  ] as const) railWall(x, z0, z1, side, [door], 10.1);
  paint(precast, () => body.quad(
    [a[0], -.15, -27.5], [a[0], 10.1, -27.5], [b[0], 10.1, -27.5], [b[0], -.15, -27.5], concrete,
  ));
  paint(roofing, () => horizontal(a[0], b[0], -27.5, -20.03, 10.1, 10.1, green));

  // Connect the tall shop to its lower annex and fill the west/east end gables
  // above the clear portals. The glazed strips face the yard along the roof steps.
  paint(precast, () => {
    body.quad([west, -.15, -20.04], [west, 9.95, -20.04], [east, 9.95, -20.04], [east, -.15, -20.04], concrete);
    face(west, -20.04, 29.95, 9.95, 10.8, concrete);
    body.tri([west, 10.8, -13.9], [west, 19.6, 29.95], [west, 10.8, 29.95], concrete);
    body.tri([55.72, 10.7, -16.1], [55.72, 16.05, 29.95], [55.72, 10.7, 29.95], concrete);
    for (const x of [west, 55.72]) {
      body.quad([x, 10.82, 29.95], [x, 19.6, 29.95], [x, 17.45, 45.7], [x, 10.82, 45.7], concrete);
      body.quad([x, 10.82, 45.7], [x, 13.95, 45.7], [x, 11.53, 68.48], [x, 10.82, 68.48], concrete);
    }
  });

  horizontal(west, east, -19.95, 29.95, 5.7, 5.7, '#404640');
  horizontal(west, east, -19.95, 29.95, .035, .035, '#656863');

  const clerestories = [-50.5, -30.6, -11.1, 8.1, 27.5, 47.0];
  // The long roof is low over the north edge and meets the continuous ridge to the south.
  paint(roofing, () => {
    horizontal(west, 55.72, -20.04, 29.95, 10.2, 16.05, green);
    horizontal(west, 55.72, 29.95, 45.7, 19.6, 17.45, '#628c7f');
    horizontal(west, 55.72, 45.7, 68.48, 13.95, 11.53, '#688c80');
    horizontal(-115.28, -77.62, 26.52, 44.2, 13.55, 16.17, '#668e80');
    horizontal(-115.28, -77.62, 44.2, 68.55, 16.17, 11.42, '#5f8578');
    horizontal(-166.42, -115.28, 30.29, 44.2, 9.05, 10.65, '#648c80');
    horizontal(-166.42, -115.28, 44.2, 55.1, 10.65, 8.9, '#5f8578');
  });
  paint(precast, () => {
    for (const wing of [
      { x0: -115.28, x1: -77.62, base: 10.55, eave: 13.55, south: 11.42, ridge: 16.17, z0: 26.52, z1: 68.55 },
      { x0: -166.42, x1: -115.28, base: 8.65, eave: 9.05, south: 8.9, ridge: 10.65, z0: 30.29, z1: 55.1 },
    ]) {
      const { x0, x1, base, eave, south, ridge, z0, z1 } = wing;
      for (const x of [x0, x1]) {
        body.quad([x, base, z0], [x, eave, z0], [x, ridge, 44.2], [x, base, 44.2], concrete);
        body.quad([x, base, 44.2], [x, ridge, 44.2], [x, south, z1], [x, base, z1], concrete);
      }
      body.quad([x0, base, z0], [x0, eave, z0], [x1, eave, z0], [x1, base, z0], concrete);
      body.quad([x0, base, z1], [x0, south, z1], [x1, south, z1], [x1, base, z1], concrete);
    }
  });
  // The wide south roof also has a continuous raised light strip at its step.
  function strip(x0: number, x1: number, z: number, y0: number, y1: number) {
    body.quad([x0, y0, z], [x0, y1, z], [x1, y1, z], [x1, y0, z], frame);
    const pitch = low ? 4.5 : 2.3;
    const count = Math.ceil((x1 - x0) / pitch);
    for (let i = 0; i < count; i++) {
      const a = x0 + (x1 - x0) * i / count + .12, b = x0 + (x1 - x0) * (i + 1) / count - .12;
      const y = y0 + .23, top = y1 - .17, p = z + .017;
      lights.quad([a, y, p], [a, top, p], [b, top, p], [b, y, p], i % 5 === 0 ? '#617364' : '#798479');
    }
  }
  strip(west, 55.72, 45.7, 13.95, 17.45);
  for (const x of clerestories) {
    // The aerial shows each raised dark riser ending at the continuous south ridge.
    const z0 = -16.5, z1 = 29.95;
    const cap = x + 4.25;
    const y0 = 10.62, y1 = 16.05, rise = 3.55;
    paint(roofing, () => horizontal(x - 2.4, cap, z0, z1, y0 + rise, y1 + rise, '#608d81'));
    body.quad([x - 2.4, y0, z0], [x - 2.4, y0 + rise, z0],
      [x - 2.4, y1 + rise, z1], [x - 2.4, y1, z1], green);
    body.quad([x - 2.4, y0, z0], [cap, y0, z0], [cap, y0 + rise, z0],
      [x - 2.4, y0 + rise, z0], frame);
    for (let i = 0, n = low ? 9 : 18; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const s = z0 + (z1 - z0) * t0, t = z0 + (z1 - z0) * t1;
      const a = y0 + (y1 - y0) * t0, b = y0 + (y1 - y0) * t1;
      body.quad([cap, a, s], [cap, a + rise, s], [cap, b + rise, t], [cap, b, t], frame);
      lights.quad([cap + .02, a + .35, s + .11], [cap + .02, a + rise - .21, s + .11],
        [cap + .02, b + rise - .21, t - .11], [cap + .02, b + .35, t - .11], i % 6 === 0 ? '#54675b' : '#748576');
    }
  }

  // The photos show a cream control tower joined by a glazed green steel truss.
  prism(rect(43.1, -67.9, 60.73, -55.15), -.15, 15.52, trim, '#a1a79a', walls);
  prism(rect(47.2, -55.25, 59.04, -46.06), -.15, 12.35, concrete, trim, walls);
  for (const h of [5.2, 9.3, 12.3]) {
    const ends: P2[] = [[43.08, -55.2], [43.08, -67.9], [60.75, -67.9], [60.75, -55.2]];
    for (let side = 0; side < ends.length; side++) {
      shell.facade(ends[side], ends[(side + 1) % ends.length], h, h + 1.85,
        1, 4, .90, .78, [glazing, '#607e72'], side === 3 ? .4 : .16);
    }
  }
  body.box(4.00, .52, 19.1, 54.53, 7.62, -36.53, frame);
  body.box(4.14, .32, 19.25, 54.53, 10.75, -36.53, green);
  for (const x of [52.51, 56.55]) {
    face(x, -46.04, -27.02, 7.88, 10.65, glazing);
    for (let i = 0; i < 6; i++) {
      const z = -46.04 + i * 3.17;
      const t = z + 3.17;
      const a = i % 2 ? 10.56 : 7.93, b = i % 2 ? 7.93 : 10.56;
      const side = x < 54 ? x - .03 : x + .03;
      body.quad([side, a, z], [side, a + .16, z], [side, b + .16, t], [side, b, t], frame);
      if (!low) body.box(.19, 2.82, .14, x, 9.21, z, frame);
    }
  }

  for (const z of [36.7, 38.8, 59.6]) {
    body.box(2.75, .76, 1.5, 64.1, 11.11, z, '#74796f');
    if (!low) body.box(2.42, .28, 1.16, 64.1, 11.61, z, '#b1b4a4');
  }

  if (masts) drawArmourMasts(body, lights);
  const result = shell.finish('#eaf5f8', .53);
  const structure = result.group;
  structure.traverse(object => {
    if (object instanceof Mesh) compactAttributes(object.geometry);
  });
  return result;
}

export function createArmourShop(low: boolean, scope: 'fan' | 'shop' | 'far' = 'fan') {
  const detail = scope === 'far' ? 'far' : low ? 'low' : 'high';
  const result=buildArmourShopShell(low, scope !== 'shop');
  const {group:structure}=result;
  const rails = new Builder();
  // The light concrete throat ends at the ballast apron. The standard kit
  // keeps the same rail gauge and a level threshold on either side of each door.
  for (const [x0, x1, z0, z1] of [[71.44, 110, -19.8, 26], [-93.30, -68.30, -19.8, 28]]) {
    rails.quad([x0, .01, z0], [x0, .01, z1], [x1, .01, z1], [x1, .01, z0], '#98978a');
  }
  const tracks = shopRoads.map(({ west, passage, east }) => [...west.slice().reverse(), ...passage, ...east]);
  function drawSpine(line: Line) {
    if (detail === 'far') drawYardRoad(rails, line, detail);
    else groundTrack(line.pts, () => 0, !low)?.draw(rails);
  }
  for (const points of tracks) drawSpine(new Line(points));
  const yard = scope === 'shop' ? null : drawArmourFan(rails, detail, drawSpine);
  if (!yard) drawSpine(new Line(shopLadder));
  const approaches = new Mesh(compactAttributes(rails.geometry()), new MeshLambertMaterial({
    vertexColors: true, side: DoubleSide,
  }));
  approaches.name = approachMeshName;
  approaches.receiveShadow = true;
  if (yard) {
    approaches.castShadow = true;
    approaches.onBeforeShadow = () => approaches.geometry.setDrawRange(yard.stockStart, Infinity);
    approaches.onAfterShadow = () => approaches.geometry.setDrawRange(0, Infinity);
  }
  const group = new Group();
  group.name = 'Armour Yard';
  group.add(structure, approaches);
  if (yard) group.add(yard.trains);
  return { group, setNight(night: number) {
    result.setNight(night);
    if (yard) yard.night.value = night;
  } };
}
