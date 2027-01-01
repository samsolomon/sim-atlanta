import { Group, Matrix4, Mesh } from 'three';
import {
  TRACK_BALLAST_LIFT, TRACK_GAUGE, TRACK_RAIL_LIFT, TRACK_RAIL_WIDTH, TRACK_TIE_HALF,
  TRACK_TIE_LIFT, TRACK_TREAD_WIDTH, RAISED_TRACK_FINISH,
} from '../../terrain/track-bed';
import { CAR_GAP, CAR_LENGTH, CAR_WIDTH, cq400Geometry, cq400Material, LINE_COLORS } from '../../vignette/cq400';
import { Builder, Line, type P2 } from '../../vignette/geom';
import { inShopFrame, ladderLinks, leadFromR16, r16End, storageRoads, westSpineEnd } from './armour-yard-plan';

type YardDetail = 'high' | 'low' | 'far';
const detailedBerths = [429222737, 429222738];
const leadWay = 429222736;
const westSpine = 429222751;
const railTop = TRACK_BALLAST_LIFT + TRACK_RAIL_LIFT;
const sixCars = 6 * CAR_LENGTH + 5 * CAR_GAP;
const leadTransitionM = 420;
const seam = inShopFrame(r16End.point);
const heading = inShopFrame([r16End.point[0] + r16End.tangent[0], r16End.point[1] + r16End.tangent[1]]);
const seamNormal = [heading[1] - seam[1], seam[0] - heading[0]] as const;
const yardStockName = 'Illustrative parked Armour Yard stock';

/** The inherited rail section is perpendicular to the R16 chord, even at an oblique board edge. */
export function leadBed(s: number) {
  const t = Math.min(1, s / leadTransitionM);
  const ease = t * t * (3 - 2 * t);
  return r16End.bed + (TRACK_BALLAST_LIFT - r16End.bed) * ease + r16End.grade * s * (1 - t) ** 2;
}

export function drawYardRoad(body: Builder, line: Line, detail: YardDetail, lead = false) {
  const stations = new Set(line.cum);
  // Retain surveyed bends. Divide the lead and High runs for sleepers and the taper.
  const panel = lead ? 6 : detail === 'high' ? 12 : 28;
  for (let s = panel; s < line.length; s += panel) stations.add(s);
  const marks = [...stations].sort((a, b) => a - b);
  function point(s: number, offset: number, lift: number) {
    const p = line.at(s);
    const y = lead ? leadBed(s) : TRACK_BALLAST_LIFT;
    if (lead && s === 0) return [p.x + seamNormal[0] * offset, y + lift, p.z + seamNormal[1] * offset];
    return [p.x + p.nx * offset, y + lift, p.z + p.nz * offset];
  }
  for (let i = 1; i < marks.length; i++) {
    const a = marks[i - 1], b = marks[i];
    const half = lead && a === 0 ? 1.6 : TRACK_TREAD_WIDTH / 2;
    const ballast = lead && a === 0 ? '#898375' : RAISED_TRACK_FINISH.ballast;
    body.quad(point(a, half, 0), point(a, -half, 0),
      point(b, -TRACK_TREAD_WIDTH / 2, 0), point(b, TRACK_TREAD_WIDTH / 2, 0), ballast);
    if (lead && a < leadTransitionM) {
      for (const side of [-1, 1]) {
        const at = point(a, side * half, 0), to = point(b, side * TRACK_TREAD_WIDTH / 2, 0);
        const toeA = point(a, side * half, -.18), toeB = point(b, side * (TRACK_TREAD_WIDTH / 2 + .62), -.18);
        body.quad(at, toeA, toeB, to, '#80796b');
        const bankA = leadBed(a), bankB = leadBed(b);
        const baseA = point(a, side * (2.5 + bankA), -.05 - bankA);
        const baseB = point(b, side * (2.5 + bankB), -.05 - bankB);
        body.quad(toeA, baseA, baseB, toeB, '#a4a393');
      }
    }
    for (const side of [-1, 1]) {
      const mid = side * TRACK_GAUGE / 2, w = TRACK_RAIL_WIDTH / 2;
      const edge = lead && a === 0 ? .045 : w;
      const lift = lead && a === 0 ? .07 : TRACK_RAIL_LIFT;
      body.quad(point(a, mid + edge, lift), point(a, mid - edge, lift),
        point(b, mid - w, TRACK_RAIL_LIFT), point(b, mid + w, TRACK_RAIL_LIFT),
        lead && a === 0 ? '#c0b7a9' : RAISED_TRACK_FINISH.rail);
    }
  }
  if (detail === 'far') return;
  const leadSpacing = detail === 'high' ? 1.5 : 3;
  const space = detail === 'high' ? 2.4 : 4.8;
  const start = lead ? Math.ceil(r16End.chainage / leadSpacing) * leadSpacing - r16End.chainage + .11 : space * .5;
  for (let s = start; s + .12 < line.length; s += lead && s < leadTransitionM ? leadSpacing : space) {
    const a = s - .12, b = s + .12;
    body.quad(point(a, TRACK_TIE_HALF, TRACK_TIE_LIFT), point(a, -TRACK_TIE_HALF, TRACK_TIE_LIFT),
      point(b, -TRACK_TIE_HALF, TRACK_TIE_LIFT), point(b, TRACK_TIE_HALF, TRACK_TIE_LIFT), RAISED_TRACK_FINISH.sleeper);
  }
}

export function drawArmourBuffer(body: Builder, line: Line, end: number, west = false, y = railTop, braces = true) {
  const p = line.at(end);
  const m = new Matrix4().makeRotationY(Math.atan2(p.dx, p.dz) + (west ? Math.PI : 0));
  m.setPosition(p.x, y, p.z);
  body.box(2.24, .25, .29, 0, .94, 0, '#ec8c43', m);
  if (braces) for (const side of [-1, 1]) {
    const brace = new Matrix4().makeRotationX(-.61).setPosition(side * .74, .42, -.63).premultiply(m);
    body.box(.20, 1.54, .20, 0, 0, 0, '#b96538', brace);
  }
}

export function silhouette(body: Builder, m: Matrix4, stripe?: string) {
  const side = CAR_WIDTH / 2, length = CAR_LENGTH / 2;
  const at = (x: number, y: number, z: number) => {
    const e = m.elements;
    const shoulder = y >= 2.91;
    const u = shoulder ? x * .94 : x, v = shoulder ? z * .975 : z;
    return [u * e[0] + v * e[8] + e[12], y + e[13], u * e[2] + v * e[10] + e[14]];
  };
  const low = .34, top = 3.66;
  // Across the distance band the body keeps a shallow bevel at its shoulders.
  // Use the same box faces, with the bevel expressed by corner positions.
  body.quad(at(-side, top, -length), at(-side, top, length), at(side, top, length), at(side, top, -length), stripe ? '#aeb2b6' : '#969c9e');
  body.quad(at(-side, low, -length), at(side, low, -length), at(side, low, length), at(-side, low, length), '#4f5556');
  if(stripe) {
    for (const sign of [-1,1]) {
      const z=sign*length;
      body.quad(at(sign*side,low,z),at(sign*side,top,z),at(-sign*side,top,z),at(-sign*side,low,z),'#303740');
      const panel=(a:number,b:number,y:number,h:number,color:string)=>{
        const corner=(v:number,d:number)=>at(sign*(side*(1-.06*(v-low)/(top-low))+.035),v,d*sign);
        body.quad(corner(y,a),corner(y+h,a),corner(y+h,b),corner(y,b),color);
      };
      body.quad(at(sign*side,low,-z),at(sign*side,top,-z),at(sign*side,top,z),at(sign*side,low,z),'#c3c7ca');
      for(const m of [-1,1])panel(m*5.35-4.35,m*5.35+4.35,1.62,1.11,'#1d232b');
      panel(-length+.5,length-.5,1.12,.30,stripe);
    }
    return;
  }
  for (const sign of [-1, 1]) {
    const x = sign * side, z = sign * length;
    for (const [lo, hi, color] of [[low, 1.54, '#afbabf'], [1.54, 2.91, '#32454c'], [2.91, top, '#c5cdd0']] as const) {
      const from=-length;
      body.quad(at(x, lo, from), at(x, hi, from), at(x, hi, -from), at(x, lo, -from), color);
    }
    for (const [lo, hi, color] of [[low, 1.62, '#6e848c'], [1.62, top, '#485b63']] as const) {
      const from=-side;
      body.quad(at(from, lo, z), at(from, hi, z), at(-from, hi, z), at(-from, lo, z),
        color);
    }
  }
}

export function drawArmourFan(body: Builder, detail: YardDetail, drawSpine: (line: Line) => void) {
  const trains = new Group();
  trains.name = yardStockName;
  trains.userData.truth = 'illustrative';
  const night = { value: 0 };
  const simplifiedCars: Matrix4[] = [];
  const blue = LINE_COLORS.blue;
  const stock = detail === 'far' ? null : {
    cab: cq400Geometry({ cab: true, u0: 0, u1: .25 }, blue),
    middle: cq400Geometry({ cab: false, u0: .25, u1: .5 }, blue),
    material: cq400Material(blue, { value: 0 }, night),
  };
  body.quad([82, -.03, -77], [82, -.03, 29], [414, -.03, 29], [414, -.03, -74], '#999b92');
  body.quad([-228, -.03, -57], [-233, -.03, 51], [82, -.03, 29], [82, -.03, -77], '#96998f');
  for (const points of ladderLinks) drawYardRoad(body, new Line(points), detail);
  for (const { way, points } of storageRoads) {
    const lead = way === leadWay;
    const spine = way === westSpine;
    const line = new Line(lead ? [...leadFromR16.slice(0, -1), ...points] : spine ? [westSpineEnd, ...points] : points);
    if (spine) {
      const first = line.pts.findIndex(p => p[0] === -224.30);
      const last = line.pts.findIndex(p => p[0] === 224.62);
      drawYardRoad(body, new Line(line.pts.slice(0, first + 1)), detail);
      drawSpine(new Line(line.pts.slice(first, last + 1)));
      drawYardRoad(body, new Line(line.pts.slice(last)), detail);
      drawArmourBuffer(body, line, line.cum[1], true);
    } else drawYardRoad(body, line, detail, lead);
    drawArmourBuffer(body, line, line.length - .48);
    const start = line.length - 9 - sixCars;
    if (start < 8) throw Error('Armour parked set exceeds its mapped road');
    for (let i = 0; i < 6; i++) {
      const p = line.at(start + CAR_LENGTH / 2 + i * (CAR_LENGTH + CAR_GAP));
      const cab = i === 0 || i === 5;
      const yaw = Math.atan2(p.dx, p.dz) + (i < 3 ? Math.PI : 0);
      if (stock && detailedBerths.includes(way)) {
        const car = new Mesh(cab ? stock.cab : stock.middle, stock.material);
        car.name = 'Illustrative parked CQ400';
        car.userData.truth = 'illustrative';
        car.userData.way = way;
        car.castShadow = car.receiveShadow = true;
        car.position.set(p.x, railTop, p.z);
        car.rotation.y = yaw;
        trains.add(car);
      } else {
        simplifiedCars.push(new Matrix4().makeRotationY(yaw).setPosition(p.x, railTop, p.z));
      }
    }
  }
  // Keep the stock contiguous so the shadow pass can skip the rails and aprons.
  const stockStart = body.pos.length / 3;
  for (const matrix of simplifiedCars) silhouette(body, matrix);
  return { trains, night, stockStart };
}

export const armourMasts = [[124, -69, 15.2], [235, -70, 16.7], [336, -70, 15.4], [367, -13.5, 16.2]] as const;

export function drawArmourMasts(body: Builder, lights: Builder) {
  for (const [x, z, h] of armourMasts) {
    body.box(.34, h, .34, x, h / 2, z, '#9ea8a9');
    body.box(.28, .15, 2.52, x, h, z, '#687477');
    for (const sign of [-1, 1]) {
      const zLamp = z + sign * .78, lens = x + .335;
      body.box(.64, .48, .92, x, h - .18, zLamp, '#687477');
      // The top reflector remains visible from an overhead camera.
      lights.quad([x-.4,h+.08,zLamp-.56],[x-.4,h+.08,zLamp+.56],
        [x+.4,h+.08,zLamp+.56],[x+.4,h+.08,zLamp-.56],'#f0f7ff');
      lights.quad([lens, h - .41, zLamp - .425], [lens, h - .41, zLamp + .425],
        [lens, h + .05, zLamp + .425], [lens, h + .05, zLamp - .425], '#f0f7ff');
    }
  }
}
