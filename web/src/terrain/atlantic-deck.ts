import * as THREE from 'three';
import { createAmliAtlanticStation, createAmliAtlanticStationFar } from '../models/landmarks/amli-atlantic-station';
import { createDillards, createDillardsFar, createDillardsPlatform, DILLARDS_FRAME, PLATFORM } from '../models/landmarks/dillards';
import type { VBuilding } from '../vignette/world';
import { Builder, compactAttributes, pointInRing, type P2 } from '../vignette/geom';
import { appendParkedSedan } from '../vignette/parked-sedan';
import type { TerrainCity } from './transport-data';
import type { GroundManifest } from './grid';
import type { GroundYield } from './surface';

// Brookwood South, metres east and south of Five Points. Keep the lower walk
// on 20th outside the cap, and follow State uphill at the west return.
const north: P2[] = [[-501,-4469],[-315,-4469],[-315,-4390],[-549,-4390],[-549,-4422]];
const podium: P2[] = [[-315,-4469],[-242,-4469],[-230,-4400],[-238,-4342],[-315,-4342]];
function block(w: number, n: number, e: number, s: number): P2[] {
  return [[w,n],[e,n],[e,s],[w,s]];
}

// The service street behind the store descends to the platform on
// Fowler. Lidar gives 276.11 at x -242, 274.34 at -224, 273.22 at
// -215, and 271.82 at the bend. The eastern landing stays level.
const serviceSlope = block(-244,-4225,-203,-4205);
const serviceTurn = block(-203,-4226,-180,-4205);
const serviceGrade = (x: number) => PLATFORM.top * Math.min(1,Math.max(0,(x+244)/41));

// Convex panels share the retail datum. Leave the daylight court on
// 17th and State's descending driveway open to the original pavement.
const retail: P2[][] = [
  north, podium,
  [[-549,-4422],[-549,-4390],[-635,-4340]],
  [[-549,-4390],[-315,-4390],[-315,-4230],[-650,-4230],[-650,-4310],[-635,-4340]],
  block(-315,-4342,-260,-4300),
  block(-260,-4327,-244,-4300),
  block(-260,-4342,-244,-4327),
  block(-315,-4300,-203,-4230),
  block(-605,-4230,-244,-4210),
  block(-244,-4230,-203,-4225),
  serviceSlope, serviceTurn,
  block(-650,-4230,-605,-4225),
  block(-650,-4212,-605,-4210),
  block(-650,-4210,-535,-4165),
  block(-440,-4210,-244,-4205),
  block(-180,-4210,-165,-4205),
  block(-440,-4205,-165,-4165),
  [[-650,-4165],[-169.30,-4165],[-169.37,-4135],[-650,-4135]],
  block(-650,-4135,-340,-4100),
  [[-315,-4135],[-169.37,-4135],[-169.38,-4126.86],[-315,-4126.86]],
  block(-315,-4126.86,-160,-4100),
];
const yards: P2[][] = [
  block(-650,-4100,-510,-4053),
  block(-510,-4100,-389,-4070),
  [[-389,-4100],[-340,-4100],[-389,-4070]],
  block(-315,-4100,-160,-4053),
];
// The pavement is classified with the building through the covered
// section. Measured medians meet 17th and the two 16th carriageways.
const market = [[-4135,276.25],[-4125,276.17],[-4115,275.73],[-4100,274.37],
  [-4085,272.89],[-4075,271.90],[-4065,270.96],[-4055,270.20],[-4045,269.80],[-4035,269.38]];
function marketGrade(z: number) {
  for (let i=1; i<market.length; i++) {
    const [d,h] = market[i], [a,k] = market[i-1];
    if (z <= d) return k + (h-k)*(z-a)/(d-a) - atlanticDatum;
  }
  return market.at(-1)![1]-atlanticDatum;
}
// The arena service lane turns southeast to meet Market. Fan the paving
// from its bend to the grade breaks at the kerb. The north corner stays
// on the flat court. The survey predates this drive, so its slope is inferred.
const bend: P2 = [-389,-4070];
const driveBreaks = [-4100,-4075,-4065,-4055];
function arenaGrade(x: number,z: number) {
  const t = (x-bend[0])/(-340-bend[0]);
  if (t <= 0 || t > 1) return null;
  const s = bend[1] + (z-bend[1])/t;
  if (s < -4100 || s > -4055) return null;
  return t * (s < -4075 ? marketGrade(-4075)*(s+4100)/25 : marketGrade(s));
}

const regal = 'osm:way:269542271', apartments = 'osm:way:1469757369';

// Class 6 median NAVD88 on the main roofs and entrance, excluding the
// outer 55 cm of each part. Keep the mapped heights of the smaller bays.
const roof: Record<string, number> = {
  // Most of 171's upper glass returns are outside class 6. Use the top
  // planes and the 9 m and 8 m steps, not the lower plant decks.
  'osm:way:1562299338': 382.4, 'osm:way:1562299339': 374.4, 'osm:way:1562299337': 365.4,
  'osm:way:1562299340': 293.5, 'osm:way:1562299341': 288, 'osm:way:1562299342': 282.2,
  'osm:way:269542145': 302.2, 'osm:way:269542231': 287.5,
  'osm:way:1562429994': 283, 'osm:way:1562299277': 295.5, 'osm:way:1562299276': 281.9,
  'osm:way:1562430004': 287, 'osm:way:1562430005': 287.7, 'osm:way:1562430003': 282.7,
  'osm:way:1562299207': 304.5, 'osm:way:1562299206': 300.9, 'osm:way:1562299204': 294.5,
  'osm:way:1562299205': 294.1, 'osm:way:1562299208': 287.1, 'osm:way:1562299201': 304.5,
  'osm:way:1562299202': 300.9, 'osm:way:1562299198': 294.1, 'osm:way:1562299199': 294.1,
  'osm:way:1563682753': 292.6, 'osm:way:1563682755': 292.6, 'osm:way:1563682756': 290.6,
  'osm:way:1563682751': 289.1, 'osm:way:1563682752': 289.2, 'osm:way:1563682749': 286.2,
  'osm:way:1563682742': 284.1, 'osm:way:1563682743': 284.2,
  'osm:way:1562430024': 302.9, 'osm:way:1562430025': 302.2, 'osm:way:1562430027': 300,
  'osm:way:1562430030': 299.9, 'osm:way:1562430026': 300.9, 'osm:way:1562430033': 294,
  'osm:way:1562430034': 294.1, 'osm:way:1562430021': 286.5, 'osm:way:1562430022': 281.8,
  'osm:way:1562430016': 303.1, 'osm:way:1562430017': 302.1, 'osm:way:1562430013': 300,
  'osm:way:1562430020': 299.9, 'osm:way:1562430015': 301, 'osm:way:1562430008': 294.5,
  'osm:way:1562430011': 294.1, 'osm:way:1562430010': 286.6, 'osm:way:1562430009': 281.8,
  'osm:way:1562299154': 302.4, 'osm:way:746812474': 293.9, 'osm:way:1562299164': 287.4,
  'osm:way:1562299155': 288.1, 'osm:way:1562299160': 285.8, 'osm:way:1562299161': 285.8,
  'osm:way:1562299152': 282.5, 'osm:way:1562299153': 282.8, 'osm:way:1562299156': 282.2,
  'osm:way:1562299163': 282.6, 'osm:way:1562299165': 280.8,
};
const atlanticDatum = 276.25;

// City centreline x,z and NAVD88 m from the pinned Fowler way and DEM.
// The east shoulder drops several metres within one grid cell. Carry the
// centreline elevation across to the walk, then drop vertically at its toe.
const fowler = [
  [-232.61,-4464.67,267.86],[-225.83,-4430.96,268.95],[-221.08,-4404.24,269.81],
  [-216,-4376.86,270.51],[-209,-4345,270.5],[-204.07,-4322.53,270.01],
  [-198.25,-4302.86,269.02],[-191.99,-4283.29,267.70],[-185.75,-4263.90,266.54],
  [-174.98,-4237.14,264.63],[-166.63,-4219.26,263.39],
];
const apronY = 274.5 - atlanticDatum;
// Tower's last sixteen metres descend to the apron between the two
// buildings. The store starts south of this transition at z -4325.
function towerTread(x: number,z: number) {
  return z >= -4342 && z <= -4327 && x >= -260 && x <= -244 ? apronY*(x+260)/16 : 0;
}
function lowerStreet(x: number, z: number) {
  if (x < -240 || x > -158 || z < fowler[0][1]) return null;
  for (let i=1; i<fowler.length; i++) {
    const [bx,bz,by] = fowler[i];
    if (z > bz) continue;
    const [ax,az,ay] = fowler[i-1], t = (z-az)/(bz-az);
    const d = x - (ax + t*(bx-ax));
    return d >= -4.5 && d <= 7 ? ay + t*(by-ay) - atlanticDatum : null;
  }
  return null;
}

// Two triangles from the garage to the falling west kerb of Fowler.
// Sample the same diagonal as Builder.quad for the mapped service road.
const throat = { x: -212, north: -4286.5, south: -4275.5, left: -197.3, right: -193.9 };
function driveway(x: number, z: number) {
  const { x: back, north, south, left, right } = throat;
  const t = (z-north)/(south-north);
  if (t < 0 || t > 1 || x < back || x > left + (right-left)*t) return null;
  const diagonal = left + (back-left)*t;
  const start = lowerStreet(left,north)! + .04;
  const h = start + (-8.5-start)*t;
  return x <= diagonal ? h + (diagonal-x)*(-8.1-start)/(left-back)
    : h + (x-diagonal)*(lowerStreet(right,south)! + .04 + 8.5)/(right-back);
}

// Below 20th the western floor climbs with the street. The break falls
// on a 5 m node, so the cut and the concrete share the same profile.
function parkingFloor(x: number) {
  return -8.95 + Math.max(0, -x - 440) * .068;
}

export function atlanticDeck(city: TerrainCity, manifest: GroundManifest) {
  const south = manifest.sha256 === '4b81a2b22668e3a41514fc4369351d5df6e474f36b27539d11fa74d465d870c1';
  if (south ? !city.buildings.some(b => b.id === 'osm:way:1078513137') :
      manifest.sha256 !== '4f399cfaea7173aa5fcd56d2ca52f12aa8cd5afd17a65b10277fb49b5afb624d' ||
      !city.buildings.some(b => b.id === regal) || !city.buildings.some(b => b.id === apartments)) return null;
  const y = atlanticDatum - manifest.vertical.sceneZeroNavd88M;
  const plots = south ? yards : retail;
  const sites = new Set([
    269542078,884897813,943416885,1078513137,1078514010,
    247997223,247997228,269542125,269542145,269542147,269542149,269542167,269542191,
    269542218,269542223,269542231,269542267,269542271,269542282,269542287,269542293,
    1562430039,1562430040,
  ].map(id => 'osm:way:' + id));
  const buildings = city.buildings.map(b => {
    if (b.id === apartments) {
      // Ten floors from the AMLI study. The 2018 survey predates this
      // building. World adds its own 1.1 m parapet above the roof surface.
      return { ...b, floorY: y, structuralBase: y, floors: 10, h: 33 - 1.1, hTier: 'inferred' as const };
    }
    if (!sites.has(b.id)) return b;
    const mass = roof[b.id] ? { h: roof[b.id] - atlanticDatum, hTier: 'inferred' as const } : {};
    return { ...b, ...mass, floorY: y, structuralBase: y, parts: b.parts?.map(part => roof[part.id]
      ? { ...part, h: roof[part.id] - atlanticDatum, tier: 'inferred' as const } : part) };
  });
  // Merge shared edges for the carve. The outer metre includes the
  // concrete fascia so terrain skirts sit clear of the walking surface.
  const banks: P2[][] = south ? [block(-650,-4100,-160,-4053)] : [
    [[-502,-4470],[-240,-4470],[-230,-4400],[-235,-4340],[-640,-4340]],
    [[-640,-4340],[-240,-4340],[-240,-4210],[-650,-4210],[-650,-4310]],
    block(-240,-4300,-200,-4210),
    block(-650,-4210,-160,-4100),
  ];
  const cuts: GroundYield[] = banks.map(plot => ({
    // The lower sidewalk extends to the grid line, a metre beyond the
    // cap. Cut the bank to that line to avoid slivers in the 5 m grid.
    ring: plot, crisp: true,
    // Cut back the first parking row. Leave the lower pavement where
    // it is already clear, including the climb west towards State.
    floor: (x, z) => y + (z < -4456 ? Math.min(-4.6, parkingFloor(x) - .06) : -.45),
  }));
  // The approach is carried between the two blocks up to the seam.
  for (let i=1; i<market.length; i++) {
    const a = market[i-1][0], d = market[i][0];
    if (south !== (a >= -4100)) continue;
    cuts.push({ ring: block(-340,a,-315,d), floor: (_,s) => y + marketGrade(s) - .08 });
  }
  if (south) cuts.push({ ring: block(-205,-4100,-160,-4053), floor: () => y-14.8, crisp: true });
  if (!south) {
    // Cut the DEM's diagonal ridges off the exposed toe. Use a straight
    // segment per grade break, stopping before the adjacent highway lane.
    for (let i=1; i<fowler.length; i++) {
      const [x,z,h] = fowler[i-1], [u,v,k] = fowler[i];
      const grade = (s: number) => y + h - atlanticDatum + (s-z)*(k-h)/(v-z);
      cuts.push({
        ring: [[x+6.8,z],[x+13,z],[u+13,v],[u+6.8,v]], crisp: true,
        floor: (_,s) => Math.min(grade(s)-1.2, y-13.7),
      });
      // Carry the cut west beneath the ramp toe too. Stopping it at
      // the kerb leaves a narrow ridge between the two sloping treads.
      const west = z === -4302.86 ? 12 : 4.5;
      cuts.push({
        ring: [[x-west,z],[x+6.8,z],[u+6.8,v],[u-west,v]], crisp: true,
        floor: (_,s) => grade(s)-.08,
      });
    }
    cuts.push({ring: block(-535,-4220,-440,-4165), floor: () => y-11.9, crisp: true});
    // The back of the throat sits below the DEM at the southern jamb.
    cuts.push({ring: [[-213,-4287],[-197,-4287],[-193.5,-4275],[-213,-4275]], floor: () => y-9.3, crisp: true});
    // Extend under the tower by one grid cell. Ending the cut flush with
    // the road leaves a diagonal sliver at the southern edge on Low.
    cuts.push({ ring: block(-245,-4230,-180,-4200), floor: x => y + serviceGrade(x) - .2, crisp: true });
    // The platform carries a 0.8 m soffit below its north landing.
    cuts.push({ ring: block(-206,-4280,-195,-4254), floor: () => y + PLATFORM.northTop - 1.05, crisp: true });
    // The round apron and its descent are independent of the public plane.
    cuts.push({ ring: block(-260,-4342,-220,-4327), floor: () => y + apronY - .7 });
    // The bridge lands on beams, with lower pavement below the bays.
    cuts.push({ring: block(-205,-4165,-160,-4100), floor: () => y-14.8, crisp: true});
  }
  // Both clips of the join use the same datum and cut only down.
  for (const cut of cuts) if (cut.ring.some(p => p[1] === -4100)) {
    const limit = cut.floor;
    cut.grade = true;
    cut.floor = (x,z,h) => Math.min(h ?? Infinity,limit(x,z));
  }
  function at(x: number, z: number, road?: { cls: string; pts: P2[] }) {
    if (road?.cls === 'motorway' || x < -650 || x > -158 || z < -4469 || z > -4035) return null;
    if (x >= -340 && x <= -315 && z >= -4135 && z <= -4035) return y + marketGrade(z);
    if (south && z >= -4100 && z <= -4055) {
      const grade = arenaGrade(x,z);
      if (grade !== null) return y + grade;
    }
    if (z >= -4135) {
      if (road?.cls === 'service' && x > -215) return null;
      // Half-open panels meet exactly on the row seam.
      return plots.some(p => pointInRing(x,!south && z === -4100 ? -4100.001 : z,p)) ? y : null;
    }
    if (z >= -4225 && z < -4205 && x >= -244 && x <= -180) return y + serviceGrade(x);
    if (road?.cls === 'service') {
      // The mapped lane passes through the garage doors in both walls.
      if (z >= -4249 && z < -4225 && x >= -205 && x <= -185) return y + PLATFORM.top;
      if (z >= -4205 && z < -4203 && x >= -190 && x <= -180) return y + PLATFORM.top;
    }
    if (road?.cls === 'service' || road?.cls === 'footway') {
      const drive = driveway(x,z);
      if (drive !== null) return y + drive;
    }
    if (!road || road.cls === 'tertiary' || road.cls === 'service' || road.cls === 'footway') {
      const street = lowerStreet(x,z);
      if (street !== null) return y + street;
    }
    if (x >= -244 && x <= -220 && z >= -4342 && z <= -4321 &&
        ((x+234)/13.5)**2 + ((z+4336)/14.5)**2 <= 1) return y + apronY;
    if (road?.cls === 'service') {
      // Entrances at Market, State, AMLI loading, Fowler and the underpass.
      if (z < -4450 || x < -590 && z > -4225 || x > -245 || road.pts.some(p => p[1] < -4470)) return null;
    }
    return plots.some(p => pointInRing(x,z,p)) ? y + towerTread(x,z) : null;
  }
  function mount(board: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>, high: boolean) {
    const top = new THREE.Mesh(flatTop(plots, y, city.bounds), board.material);
    top.name = 'Atlantic parking surface';
    top.receiveShadow = true;
    const { frame, lights } = frontage(y, high, south);
    const body = new THREE.Mesh(frame, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    body.name = 'Atlantic parking frame';
    body.receiveShadow = true;
    board.add(top);
    // Switch the complete frontage together. Beyond the readable range
    // keep the slab silhouette and the support under the bridge.
    const lod = new THREE.LOD(), near = new THREE.Group();
    lod.position.set(-400,y,south ? -4070 : -4300);
    near.position.copy(lod.position).negate();
    near.add(body);
    const distant = new Builder();
    const fascia = (x: number,z: number,u: number,v: number,d: number) => {
      distant.quad([x,y,z],[u,y,v],[u,y-d,v],[x,y-d,z],'#858381');
      distant.quad([x,y+.1,z],[u,y+.1,v],[u,y-1,v],[x,y-1,z],'#ede4d4');
    };
    if (south) {
      fascia(-160,-4100,-160,-4053,16);
      fascia(-160,-4053,-315,-4053,16);
      fascia(-650,-4053,-510,-4053,9);
      fascia(-510,-4070,-389,-4070,9);
    } else {
      fascia(-501,-4469,-312,-4469,10);
      fascia(-203,-4300,-203,-4210,13);
      fascia(-165,-4210,-165,-4165,16);
      fascia(-170,-4165,-170,-4135,16);
      fascia(-160,-4135,-160,-4100,16);
    }
    const far = new THREE.Mesh(compactAttributes(distant.geometry()),body.material);
    far.position.copy(near.position);
    far.visible = false;
    lod.addLevel(near,0);
    lod.addLevel(far,1250,.08);
    board.add(lod);

    const lamps = new THREE.Mesh(lights, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    lamps.visible = false;
    near.add(lamps);
    return (night: number) => {
      lamps.visible = night > .12;
      lamps.material.color.setScalar(night);
    };
  }
  const labSite = (id: string) => id === apartments || id === 'osm:way:269542267';
  function lab(all: VBuilding[], site: VBuilding, low: boolean) {
    const residential = site.id === apartments;
    const model = residential ? createAmliAtlanticStation(low) : createDillards(low);
    for (const mesh of [...model.group.children]) {
      if (mesh.userData.labOnly && mesh instanceof THREE.Mesh) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
    if (!residential) model.group.add(createDillardsPlatform(low).group);
    const far = residential ? createAmliAtlanticStationFar() : createDillardsFar();
    const [x,z] = residential ? [-275.8,-4409] : DILLARDS_FRAME.origin;
    const lod = new THREE.LOD();
    lod.position.set(x,y,z);
    lod.addLevel(model.group,0);
    lod.addLevel(far,1150,.08);
    far.visible = false;
    const group = new THREE.Group();
    group.name = model.group.name;
    group.add(lod);
    return { group, buildings: all.filter(b => b !== site), setNight: model.setNight };
  }
  return { city: { ...city, buildings }, cuts, at, mount, labSite, lab };
}

// Share the row's paint, its light map and UV frame.
function flatTop(plots: P2[][], y: number, b: TerrainCity['bounds']) {
  const pos: number[] = [], uv: number[] = [];
  for (const ring of plots) for (let i = 2; i < ring.length; i++) {
    for (const [x,z] of [ring[0],ring[i],ring[i-1]]) {
      if (ring === serviceSlope || ring === serviceTurn) pos.push(x,y+serviceGrade(x),z);
      else pos.push(x,y + (ring[0][0] === -260 && ring[0][1] === -4342 ? towerTread(x,z) : 0),z);
      uv.push((x-b.minX)/(b.maxX-b.minX), (b.maxZ-z)/(b.maxZ-b.minZ));
    }
  }
  for (let i=1; i<market.length; i++) {
    const a = market[i-1][0], d = market[i][0];
    if (a < b.minZ || d > b.maxZ) continue;
    for (const [x,z] of [[-340,a],[-340,d],[-315,d],[-340,a],[-315,d],[-315,a]]) {
      pos.push(x,y+marketGrade(z),z);
      uv.push((x-b.minX)/(b.maxX-b.minX), (b.maxZ-z)/(b.maxZ-b.minZ));
    }
  }
  if (plots === yards) for (let i=1; i<driveBreaks.length; i++) {
    for (const [x,z] of [bend,[-340,driveBreaks[i]],[-340,driveBreaks[i-1]]]) {
      pos.push(x,y+(arenaGrade(x,z) ?? 0),z);
      uv.push((x-b.minX)/(b.maxX-b.minX), (b.maxZ-z)/(b.maxZ-b.minZ));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

function frontage(y: number, high: boolean, south: boolean) {
  const b = new Builder(), glow = new Builder();
  const beam = '#fff7df', side = '#958f85', shadow = '#26282c', rail = '#46494b';
  const depth = high ? 9 : 2.4;

  function span(a: P2, end: P2, bays: number, kind: 'open'|'service'|'wall'|'single'|'portal', bottom = -9.5, level = -3.86, datum = y) {
    const len = Math.hypot(end[0]-a[0], end[1]-a[1]);
    const dx = (end[0]-a[0])/len, dz = (end[1]-a[1])/len;
    const p = (s: number, h: number, d: number) => [a[0]+dx*s-dz*d, datum+h, a[1]+dz*s+dx*d];
    const face = (l: number, r: number, lo: number, hi: number, d: number, col: string, batch = b) =>
      batch.quad(p(l,lo,d),p(l,hi,d),p(r,hi,d),p(r,lo,d),col);
    const shelf = (h: number, d: number, col: string) =>
      b.quad(p(0,h,0),p(len,h,0),p(len,h,d),p(0,h,d),col);
    const cheek = (s: number, lo: number, hi: number, d: number) =>
      b.quad(p(s,lo,0),p(s,hi,0),p(s,hi,d),p(s,lo,d),side);
    const open = kind === 'open' || kind === 'single' || kind === 'portal';
    const split = kind === 'open' || kind === 'single';
    face(0,len,-1,.16,0,beam);
    if (a[1] === -4469 && dz === 0) {
      shelf(.12,1.35,'#c2bbae');
      face(0,len,0,.12,1.35,side);
      if (open && kind !== 'single') {
        const l = parkingFloor(a[0]), r = parkingFloor(end[0]);
        b.quad(p(0,l,0),p(len,r,0),p(len,r,depth),p(0,l,depth),'#45454a');
      }
    }
    shelf(-.78,depth,'#625f5b');
    face(0,len,1,1.13,.13,rail);
    if (high) face(0,len,.53,.6,.13,rail);
    if (open) {
      face(0,len,bottom,-.78,depth,shadow);
      cheek(0,bottom,-.78,depth);
      cheek(len,bottom,-.78,depth);
      if (split) {
        face(0,len,kind === 'single' ? bottom : level-1.09,level,0,kind === 'single' ? side : beam);
        shelf(level,depth,'#676560');
        if (high) shelf(level-.89,depth,'#595653');
      }
    } else {
      face(0,len,bottom,-.78,.06,kind === 'service' ? '#aaa599' : '#bcb9af');
    }
    for (let i=0; i<=bays; i++) {
      const s = len*i/bays, step = len/bays;
      const l = Math.max(0,s-.32), r = Math.min(len,s+.32);
      face(l,r,bottom,-.78,-.04,beam);
      if (high || open) { cheek(l,bottom,-.78,.7); cheek(r,bottom,-.78,.7); }
      if (!i) continue;
      for (let j=0; j<(high ? 4 : 2); j++) {
        const u = s-j*step/(high ? 4 : 2);
        face(u-.045,u+.045,.16,1,.13,rail);
      }
      if (kind === 'service') {
        face(s-step+.9,s-.9,bottom,-2,0,'#505154');
        face(s-step+1.1,s-1.1,bottom,-2.25,-.02,'#85878a');
        if (high) for (let h=-2.6; h>-8.6; h-=.45) face(s-step+1.1,s-1.1,h,h+.04,-.03,'#55565a');
      }
      if (open && (high || i % 2 === 1)) {
        face(s-step*.68,s-step*.32,-1.34,-1.12,.6,'#ffe1ac',glow);
        if (kind === 'open') face(s-step*.68,s-step*.32,level-1.48,level-1.26,.6,'#ffe1ac',glow);
      }
    }
  }
  southernEdge(b,y,south,high);
  if (!south) {
    span([-635,-4340],[-549,-4422],9,'wall',-5.7);
    span([-650,-4310],[-635,-4340],3,'wall',-3);
    span([-549,-4422],[-501,-4469],8,'wall',-5.7);
    const run = (l: number,r: number,n: number,k: Parameters<typeof span>[3]) => span([l,-4469],[r,-4469],n,k);
    run(-501,-481,2,'single');
    run(-481,-465,2,'portal');
    run(-465,-439,3,'open');
    run(-439,-422,2,'wall');
    run(-422,-408,2,'open');
    run(-408,-394,1,'portal');
    run(-394,-330,8,'open');
    run(-330,-311,1,'portal');
    if (high) for (const x of [-459,-446,-389,-372,-355,-343]) {
      appendParkedSedan(b,[x,-4465],y-3.86,0,-1,x%2 ? '#b7b9c1' : '#82483a');
    }

    span([-440,-4210],[-535,-4210],10,'open',-12.5);
    span([-535,-4210],[-535,-4165],5,'wall',-12.5);
    span([-440,-4165],[-440,-4210],5,'wall',-12.5);
    span([-535,-4165],[-440,-4165],10,'wall',-12.5);
    // The office above the bridge has a solid stone base.
    b.quad([-165,y,-4210],[-165,y,-4165],[-165,y-15,-4165],[-165,y-15,-4210],'#c9b698');
    // The brick plinth turns into open parking at the Fowler mouth.
    const brick = (x: number,z: number,u: number,v: number) =>
      b.quad([x,y,z],[u,y,v],[u,y-13,v],[x,y-13,z],'#915a47');
    brick(-244,-4327,-244,-4300);
    b.quad([-244,y+apronY,-4342],[-244,y+apronY,-4327],[-244,y-10,-4327],[-244,y-10,-4342],'#746c63');
    b.tri([-260,y,-4327],[-244,y,-4327],[-244,y+apronY,-4327],side);
    brick(-244,-4300,-203,-4300);
    brick(-203,-4300,-203,-4289);
    span([-203,-4289],[-203,-4273],2,'open',-11);
    // The store's separate curved ramp meets the lower service street.
    // Set the actual garage back behind its opening and square columns.
    span([-203,-4273],[-203,-4225],6,'open',-13,PLATFORM.top);
    const landing = y + PLATFORM.top;
    span([-180,-4226],[-180,-4210],2,'portal',-10,-3.86,landing);
    b.tri([-244,y,-4225],[-203,y,-4225],[-203,landing,-4225],side);
    b.tri([-244,y,-4205],[-203,landing,-4205],[-203,y,-4205],'#b7a689');
    b.quad([-203,y,-4205],[-203,landing,-4205],[-180,landing,-4205],[-180,y,-4205],'#b7a689');
    b.quad([-180,y,-4205],[-180,landing,-4205],[-180,landing,-4210],[-180,y,-4210],'#b7a689');
    b.quad([-180,y,-4210],[-165,y,-4210],[-165,y-15,-4210],[-180,y-15,-4210],'#b7a689');

    span([-605,-4212],[-605,-4225],2,'portal',-6);
    for (const z of [-4212,-4225]) {
      b.quad([-650,y,z],[-605,y,z],[-605,y-6,z],[-650,y-.4,z],side);
    }
    // Finish exposed walk ends and the central court. The board paint
    // otherwise carries the ground colour into the last few metres.
    function paving(w: number,n: number,e: number,s: number,h: number,c: string) {
      b.quad([w,y+h,n],[w,y+h,s],[e,y+h,s],[e,y+h,n],c);
    }
    paving(-335,-4468,-311,-4448,.08,'#a9a597');
    paving(-332,-4465,-316,-4448,.1,'#666970');
    paving(-335,-4468,-311,-4466,.14,beam);
    paving(-550,-4412,-544,-4392,.04,'#c2b9a5');
    paving(-325,-4343,-260,-4327,.035,'#78787a');
    paving(-450,-4356,-407,-4328,.04,'#7e9d58');
    paving(-535,-4210,-440,-4165,-11.8,'#737377');
    fowlerFrontage(b,y,high);
  }

  return { frame: compactAttributes(b.geometry()), lights: compactAttributes(glow.geometry()) };
}

function fowlerFrontage(b: Builder, y: number, high: boolean) {
  const pale = '#c9c4b7', dark = '#555862', concrete = '#818c95';
  for (let i=1; i<fowler.length; i++) {
    const [ax,az,ay] = fowler[i-1], [bx,bz,by] = fowler[i];
    const p = (t: number, dx: number, h: number) =>
      [ax+t*(bx-ax)+dx, y + ay-atlanticDatum + t*(by-ay)+h, az+t*(bz-az)];
    const strip = (a: number,h: number,c: number,k: number,color: string) =>
      b.quad(p(0,a,h),p(1,a,h),p(1,c,k),p(0,c,k),color);
    strip(-4.5,0,5,0,'#77797e');
    strip(5,0,5,.13,pale);
    strip(5,.13,7,.13,pale);
    strip(7,.13,7,-8,concrete);
    strip(7,.13,7,.82,'#a4acaf');
    strip(7,.82,6.7,.82,pale);
    const panels = Math.ceil((bz-az)/(high ? 5 : 8));
    for (let j=0; j<panels; j++) {
      const l = j/panels, r = l+.12/(bz-az);
      b.quad(p(l,7.02,-8),p(l,7.02,.13),p(r,7.02,.13),p(r,7.02,-8),'#525e67');
    }
  }

  // Apron on square posts, clipped to the two adjoining podium edges.
  const n = high ? 20 : 12, top = y + apronY;
  // Both detail levels leave the same six-metre opening to the ramp.
  const mouth = n/4, half = Math.asin(3/13.5);
  const edge = (i: number,h: number) => {
    const a = Math.abs(i-mouth) === 1 ? Math.PI/2+(i-mouth)*half : 2*Math.PI*i/n;
    return [Math.max(-244,-234+13.5*Math.cos(a)), top+h, Math.max(-4342,-4336+14.5*Math.sin(a))];
  };
  for (let i=0; i<n; i++) {
    if (i === mouth) continue;
    if (i === mouth-1) {
      b.tri([-234,top,-4336],edge(mouth+1,0),edge(mouth-1,0),'#aca999');
      continue;
    }
    b.tri([-234,top,-4336],edge(i+1,0),edge(i,0),'#aca999');
    b.quad(edge(i,0),edge(i+1,0),edge(i+1,-.63),edge(i,-.63),pale);
    if (edge(i,0)[0] > -242 && edge(i,0)[2] > -4342) {
      b.quad(edge(i,0),edge(i,.76),edge(i+1,.76),edge(i+1,0),pale);
    }
  }
  for (const [x,z] of [[-226,-4339],[-226,-4330],[-234,-4325],[-241,-4334]]) {
    b.box(.82,7,.82,x,top-3.55,z,'#ada899');
  }

  // Share both vertices at the bend. The roadway falls almost half a
  // metre across the toe, so the left and right ends need separate heights.
  const kerb = (x: number,z: number) => [x,y+lowerStreet(x,z)!+.04,z];
  const rows = [
    [edge(mouth+1,0),edge(mouth-1,0)],
    [[-226.2,y-4.2,-4302.8],[-221.8,y-4.2,-4307.2]],
    [kerb(-198.4,-4289.65),kerb(-200.5,-4296.35)],
  ];
  const lift = ([x,h,z]: number[],d: number) => [x,h+d,z];
  for (let i=1; i<rows.length; i++) {
    const from = rows[i-1], to = rows[i];
    b.quad(from[0],from[1],to[1],to[0],dark);
    for (const side of [0,1]) {
      const u = from[side], v = to[side];
      b.quad(lift(u,-.52),lift(u,.78),lift(v,.78),lift(v,-.52),pale);
      if (high) b.quad(lift(u,.78),lift(u,.87),lift(v,.87),lift(v,.78),'#484846');
    }
  }
  // The crossing falls along Fowler. Seat each side at its own station
  // on the west kerb and carry that crossfall into the two-lane mouth.
  const drive = (x: number,z: number) => [x,y+driveway(x,z)!,z];
  const left = drive(throat.left,throat.north), right = drive(throat.right,throat.south);
  const a = drive(throat.x,throat.north), c = drive(throat.x,throat.south);
  b.quad(left,right,c,a,dark);
  for (const [p,q] of [[left,a],[right,c]]) {
    b.quad(p,q,[q[0],q[1]+.7,q[2]],[p[0],p[1]+.12,p[2]],pale);
  }
}

/** The road climbs between the arena and the offices. The east end
 * faces the lower road, and 16th has houses in front of the plinth. */
function southernEdge(b: Builder,y: number,south: boolean,high: boolean) {
  const brick = '#924f3e', stone = '#c3b7a5', pale = '#eee4ce';
  function wall(x: number,z: number,u: number,v: number,depth: number,color: string) {
    b.quad([x,y,z],[u,y,v],[u,y-depth,v],[x,y-depth,z],color);
  }
  function garage(x: number,z: number,u: number,v: number,n: number,levels: number,color: string) {
    const length = Math.hypot(u-x,v-z);
    const p = (s: number,h: number,d=0) => [x+((u-x)*s-(v-z)*d)/length,y+h,z+((v-z)*s+(u-x)*d)/length];
    const face = (l: number,r: number,lo: number,hi: number,d: number,c: string) =>
      b.quad(p(l,lo,d),p(l,hi,d),p(r,hi,d),p(r,lo,d),c);
    const bottom = -4*levels;
    face(0,length,-17,bottom,0,color);
    face(0,length,bottom,0,1.7,'#292a2d');
    for (let j=0; j<levels; j++) {
      const top = -4*j;
      face(0,length,top-1,top,0,color);
      b.quad(p(0,top-1),p(length,top-1),p(length,top-1,1.7),p(0,top-1,1.7),'#635f5c');
      if (high && color === brick) for (let k=1; k<=4; k++) {
        face(0,length,top-1-k*.6,top-.91-k*.6,.12,'#555456');
      }
    }
    for (let j=0; j<=n; j++) {
      const s = j*length/n;
      face(Math.max(0,s-.56),Math.min(s+.56,length),bottom,0,-.02,color);
      if (high) for (const t of [s-.56,s+.56]) {
        b.quad(p(t,bottom),p(t,0),p(t,0,1.7),p(t,bottom,1.7),'#74665f');
      }
    }
  }
  if (south) {
    garage(-160,-4100,-160,-4053,6,3,brick);
    garage(-160,-4053,-290,-4053,12,3,brick);
    wall(-290,-4053,-315,-4053,11,brick);
    wall(-389,-4070,-510,-4070,10,stone);
    const foot = y+marketGrade(-4055);
    b.quad([-389,y,-4070],[-340,foot,-4055],[-340,foot-5,-4055],[-389,y-10,-4070],stone);
    b.quad([-340,y,-4100],[-340,y+marketGrade(-4075),-4075],[-340,y-14,-4075],[-340,y-14,-4100],stone);
    wall(-510,-4070,-510,-4053,9,stone);
    garage(-510,-4053,-610,-4053,10,2,stone);
    wall(-610,-4053,-650,-4053,10,stone);
    wall(-650,-4053,-650,-4100,9,stone);
  } else {
    garage(-169.30,-4165,-169.38,-4126.86,5,3,pale);
    wall(-169.38,-4126.86,-160,-4126.86,16,pale);
    garage(-160,-4126.86,-160,-4100,3,3,brick);
    wall(-650,-4100,-650,-4135,4,stone);
    // The 17th Street bridge joins this soffit over the lower street.
    b.quad([-205,y-1,-4165],[-170,y-1,-4165],[-170,y-1,-4135],[-205,y-1,-4135],'#807966');
  }
  const start = south ? -4100 : -4135;
  if (!south) wall(-340,start,-340,-4100,14,stone);
  wall(-315,start,-315,south ? -4053 : -4100,15,brick);
  for (let i=1; i<market.length; i++) {
    const a = market[i-1][0], d = market[i][0];
    if ((a >= -4100) !== south) continue;
    for (const x of [-340,-315]) {
      // A single cheek at each station. The adjoining podium walls
      // already extend below the roadway up to their respective ends.
      const from = Math.max(a,x === -340 ? -4075 : -4053);
      if (from >= d) continue;
      const h = y+marketGrade(from), k = y+marketGrade(d);
      b.quad([x,h,from],[x,k,d],[x,k-12,d],[x,h-12,from],stone);
    }
  }
}

// A row is 2.8 km wide. Its sphere can cover the camera even when the
// entire row lies behind the view. Compare the actual mesh bounds to
// the eight clip corners in mesh space. Only the colour pass can skip
// the draw. Shadow maps, picking and far-board swaps keep the full mesh.
export function cullAtlanticRowMesh(mesh: THREE.Mesh) {
  const local = new THREE.Matrix4(), view = new THREE.Box3();
  const before = mesh.onBeforeRender, after = mesh.onAfterRender;
  let saved: number;
  mesh.onBeforeRender = function atlanticRowView(...args) {
    before.apply(this, args); // Bare branches register their ink on the first draw.
    const [, , camera, geometry] = args;
    saved = geometry.drawRange.count;
    // Tree batches invalidate their own bounds at season changes. The
    // board can swap geometries, and a new carve drops its old bounds.
    const source = mesh instanceof THREE.InstancedMesh ? mesh : geometry;
    if (!source.boundingBox) source.computeBoundingBox();
    local.copy(mesh.matrixWorld).invert().multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    view.min.set(-1,-1,-1);
    view.max.set(1,1,1);
    if (!view.applyMatrix4(local).expandByScalar(1).intersectsBox(source.boundingBox!)) geometry.drawRange.count = -1;
  };
  mesh.onAfterRender = function (...args) {
    args[3].drawRange.count = saved;
    after.apply(this, args);
  };
}

// Looking south from 20th Street puts Brookwood Station behind the
// camera. Its terrain and tree batches are wider than the orbit.
export function cullBehindAtlantic(board: THREE.Mesh, scenery: THREE.Group) {
  cullAtlanticRowMesh(board);
  for (const child of scenery.children) {
    if (child instanceof THREE.InstancedMesh) cullAtlanticRowMesh(child);
  }
}
