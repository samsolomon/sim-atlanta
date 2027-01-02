import { runSync } from '../core/slice';
import { apronAccess, hulseyRow, hulseyServiceWay, paintHulseyFormation, paintYardApron } from '../city/hulsey-yard';
import { hulseyTrail } from '../city/hulsey-wall';
import { roadsidePoint } from '../../../pipeline/prototypes/paired-span-walls/walls';
import { paintNorthboundWallShoulder } from '../../../pipeline/prototypes/paired-span-walls/shoulder';
import { paintI85Corridor } from '../../../pipeline/prototypes/i85-cohesion/pavement';
import { streetProfile, parallelPath } from './street-profile';
import type { Underpass } from './underpass';
import { ansleyCrossing, ansleyStreet, clipCarriageways, paintPradoIslands, paverSurface } from './ansley-street-edge';
import * as THREE from 'three';
import { Line, pointInRing, rng, segDist, type P2 } from '../vignette/geom';
import { PlacementIndex } from '../vignette/spatial';
import { PAL } from '../vignette/world';
import type { TerrainQuality } from './surface';
import { dividedIvanAllen, roadWidth, type TerrainCity } from './transport-data';
import { paintMangumVerge, paintPathPanels, pathConcrete, pathWidth, westsidePaths } from './westside-path';
import { junctionMarkings, markedCrossing } from './junction-markings';
import { paintJunctionBoxes } from './junction-boxes';
import { paintJunctionApproaches } from './junction-decks';
import { paintStreetBridgeApproaches } from './street-bridges';
import { eastTrail, paintTrailJoints, paintTrailShoulders, TRAIL_WIDTH } from './eastside-trail';
import { eastGroundRoad, isConnectorCity, paintConnector, surveyedRoad } from './connector-paint';
import { paintActiveOval } from '../city/active-oval';
import { paintSmallDogPark } from '../city/piedmont-dog-park';
import { paintWoodys } from '../city/woodys';
import { paintHenderson } from '../city/henderson-stadium';
import { paintParkTavern } from '../city/park-tavern';
import { paintPinnacleLot } from '../city/pinnacle-lot';
import { paintWinnPark } from '../city/winn-park';
import { paintSkatepark } from '../city/skatepark';
import { paintEdgeTerrace } from '../city/edge-beltline';
import { paintMarketLot, paintMarketWalks } from './krog-market-ground';

import { golfPaint } from './golf';
import { keepGreen } from '../landscape/dormancy';

/** Turf that stays muted green through winter (landscape/dormancy.ts), with the named lawns. */
const keptGreen = (g: { kind: string; name?: string | null }) =>
  g.kind === 'pitch' || g.kind.startsWith('golf_') || g.name === 'The Meadow';

// Downtown blocks map their landuse but not the paving between the kerb casing and the
// building line, which otherwise shows the board's sage. Commercial and retail landuse
// paints first, in sidewalk concrete, so every mapped lawn, park and lot still draws over it.
// Campuses keep real unmapped lawns, so their landuse is a separate, off-by-default step.
export const PAVE_CAMPUS_LANDUSE = false;
const campusLanduse = ['university', 'institutional', 'hospital', 'religious'];
const pavedLanduse = ['commercial', 'retail', ...(PAVE_CAMPUS_LANDUSE ? campusLanduse : [])];
const landColors: Record<string, string> = {
  ...Object.fromEntries(pavedLanduse.map((kind) => [kind, PAL.sidewalk])),
  grass: '#b7c298', park: '#adbe90', meadow: '#a5b46e', wood: '#94aa82', garden: '#94ad78',
  brownfield: '#a99a7c', construction: '#b49a76', pedestrian: '#d6cdbd', plaza: '#d6cdbd',
  loading_apron: '#b2a89a', track: '#b98c77', pitch: '#78a467', playground: '#bba486', parking: '#76787c', fountain: '#91b4bc',
  ...golfPaint,
  water: '#739a9c', swimming_pool: '#73c7cb',
  // The built deck's top (terrain/slab.ts), painted over whatever the ground there maps.
  slab_paving: '#d6cdbd', slab_lawn: '#adbe90',
};
const landOrder = Object.keys(landColors);
const paths = new Set(['footway', 'pedestrian', 'steps', 'cycleway', 'path']);
/** Street centrelines; the North Avenue cut carries the same line (underpass.ts). */
export const STREET_LINE = '#d8bd79';
const streets = new Set(['residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'trunk']);
type PaintRoad = { name?: string | null; cls: string; sub?: string | null; pts: P2[] };

// East S1 clips both Buford-Spring carriageways on the centreline. A butt cap
// there leaves half the oblique cross-section unpainted. Continue the asphalt
// outside the canvas so the viewport clips it at the same z as the deck.
// Leave the mapped paths (and hence grading, traffic and dash phase) alone.
export function ga13Rim(road: PaintRoad, bounds: TerrainCity['bounds']): P2[] {
  const { pts } = road;
  if (bounds.minX !== 1800 || bounds.minZ !== -6500 || road.cls !== 'motorway' ||
      road.name !== 'Buford-Spring Connector' || pts.length < 2) return pts;
  const first = pts[0][1] === bounds.minZ;
  const [x,z] = first ? pts[0] : pts[pts.length-1];
  if (z !== bounds.minZ || x < 2160 || x > 2214) return pts;
  const [u,v] = first ? pts[1] : pts[pts.length-2];
  if (v <= z) return pts;
  const width = roadWidth(road);
  const extra: P2 = [x + (x-u)*width/(v-z), z-width];
  return first ? [extra,...pts] : [...pts,extra];
}

// Continue the three-lane deck markings over the first 32 m of S1 paint.
// Positions are the clipped GA 13 sections from ga13-plain.json.gz. The next
// mapped segment resumes the normal single dashed motorway symbol.
function ga13Lines(ctx: CanvasRenderingContext2D, rim: P2[]) {
  const first = rim[0][1] < -6500;
  const [x,z] = first ? rim[1] : rim[rim.length-2];
  const [u,v] = first ? rim[2] : rim[rim.length-3];
  const length = Math.hypot(u-x,v-z);
  const dx = (u-x)/length, dz = (v-z)/length;
  const end = Math.min(length,32);
  // Interpolate the 14 m sections at the kit stripe centres. The northbound
  // section splits at x=2200. Its dash clock runs backwards from this rim
  // into the canvas, so reflect its 3 m painted interval about the midpoint.
  const positions = first ? [2163.94,2170.65,2177.4,2184.11] : [2210.09,2203.38,2196.79,2190.42];
  const phase = first ? [0,8.73,2.77,0] : [0,-.42,-6.71,0];
  ctx.save();
  for (const [i,start] of positions.entries()) {
    const color = i === 3 ? PAL.lineYellow : PAL.lineWhite;
    const fade = ctx.createLinearGradient(start,z,start+dx*end,z+dz*end);
    fade.addColorStop(0,color);
    fade.addColorStop(1,color+'00');
    ctx.strokeStyle = fade;
    ctx.lineWidth = .3;
    ctx.setLineDash(i === 1 || i === 2 ? [3,9] : []);
    ctx.lineDashOffset = phase[i];
    ctx.beginPath();
    ctx.moveTo(start,z);
    ctx.lineTo(start+dx*end,z+dz*end);
    ctx.stroke();
  }
  const symbol = ctx.createLinearGradient(x,z,x+dx*end,z+dz*end);
  symbol.addColorStop(.45,PAL.lineWhite+'00');
  symbol.addColorStop(1,PAL.lineWhite);
  ctx.strokeStyle = symbol;
  ctx.lineWidth = .55;
  ctx.setLineDash([4,8]);
  ctx.beginPath();
  trace(ctx,first ? rim.slice(1) : rim.slice(0,-1));
  ctx.stroke();
  ctx.restore();
}

function trace(ctx: CanvasRenderingContext2D, pts: P2[]) {
  pts.forEach(([x, z], i) => i === 0 ? ctx.moveTo(x, z) : ctx.lineTo(x, z));
}

// Same illustrative 2.6 × 5.4 m stalls and 6.5 m aisles as the flat City's lots.
// The clip includes interior holes and keeps the paint inside the mapped pavement.
function stripeLot(ctx: CanvasRenderingContext2D, ring: P2[], lineWidth: number) {
  if (ring.length < 3) return;
  let longest = 0, angle = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], length = dx * dx + dz * dz;
    if (length > longest) { longest = length; angle = Math.atan2(dz, dx); }
  }
  const c = Math.cos(angle), s = Math.sin(angle);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of ring) {
    const u = x*c + z*s, v = z*c - x*s;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u);
    v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  ctx.save();
  ctx.clip('evenodd');
  ctx.rotate(angle);
  ctx.beginPath();
  for (let v = v0 + 2; v + 5.4 <= v1; v += 17.3) {
    for (let u = u0 + 2; u < u1 - 1; u += 2.6) {
      ctx.moveTo(u, v); ctx.lineTo(u, v + 5.4);
      if (v + 17.3 <= v1) { ctx.moveTo(u, v + 11.9); ctx.lineTo(u, v + 17.3); }
    }
  }
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = '#cdc9bb';
  ctx.stroke();
  ctx.restore();
}

/**
 * Ground-map texel density per tier. Low (phones) paints about 1.4 m texels: at the
 * default full-board view a screen pixel covers ~4 m, so it reads the same as 1 m
 * texels, and it halves the rectangle's ground maps on the GPU (ground-map.test.ts
 * pins the budget). High keeps ~0.5 m texels for close views.
 */
export const GROUND_PX_PER_M: Record<TerrainQuality, number> = { low: 0.724, high: 4096 / 2000 };

/** Canvas size of a board's ground map at a tier. */
export function groundMapSize(bounds: TerrainCity['bounds'], quality: TerrainQuality, px = GROUND_PX_PER_M[quality]) {
  return { width: Math.max(1, Math.ceil((bounds.maxX - bounds.minX) * px)), height: Math.max(1, Math.ceil((bounds.maxZ - bounds.minZ) * px)) };
}

/** The board carries ground detail, so slopes, voids and rail openings share its geometry. */
/** `board` is whose styles the roads wear: `data` itself, or the board a seam strip's roads came from. */
export function groundMap(...args: Parameters<typeof groundMapSteps>) {
  return runSync(groundMapSteps(...args));
}

/** The canvas stays private until every pass has painted, in the same order as boot. */
export function* groundMapSteps(data: TerrainCity, quality: TerrainQuality, underpass?: Underpass, resolution?: number | { width: number; height: number }, board: TerrainCity = data, sliced = false) {
  const canvas = document.createElement('canvas');
  const size = typeof resolution === 'object' ? resolution : groundMapSize(data.bounds, quality, resolution);
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d')!;
  const b = data.bounds;
  ctx.scale(canvas.width / (b.maxX - b.minX), canvas.height / (b.maxZ - b.minZ));
  ctx.translate(-b.minX, -b.minZ);
  ctx.fillStyle = '#b5bd97';
  ctx.fillRect(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
  const yard = hulseyRow(board);
  if (yard === 'east-s9') paintHulseyFormation(ctx);
  // Broad Street face of the Empire Building footprint and the mapped sidewalk
  // opposite it. Clip the sidewalk segment to the two ends of the facade.
  // Paint beneath mapped land cover so lawns still take precedence.
  const robinson: P2[] = [[119.6, -118.43], [167.1, -159.15], [163.72, -163.09], [117.78, -120.56]];
  if (robinson.every(([x, z]) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ)) {
    ctx.beginPath();
    trace(ctx, robinson);
    ctx.closePath();
    ctx.fillStyle = PAL.sidewalk;
    ctx.fill();
  }
  // Keep the illustrative stripes legible on coarse maps without allocating a second
  // texture or changing the 2.6 m parking spacing. Widths follow the texel up to the
  // old low-tier 0.98 m; the 1.38 m low tier keeps those proportions and antialiases,
  // rather than painting lots and crossings as blotches of white.
  const texelM = (b.maxX - b.minX) / canvas.width;
  const markTexel = Math.min(texelM, .98);
  const stallLine = Math.max(.33, .8 * markTexel);
  const zebraPattern = [Math.max(.65, 1.45 * markTexel), Math.max(.75, 1.25 * markTexel)];
  const covers = (data.ground ?? []).filter(g => g.kind in landColors)
    .sort((a,b) => landOrder.indexOf(a.kind) - landOrder.indexOf(b.kind));
  let batch = 0;
  for (const g of covers) {
    if (sliced && ++batch % 32 === 0) yield 'ground batch';
    ctx.beginPath();
    for (const ring of g.rings) { trace(ctx, ring); ctx.closePath(); }
    ctx.fillStyle = landColors[g.kind];
    ctx.fill('evenodd');
    if (g.kind === 'golf_tee') {
      ctx.save();
      ctx.clip('evenodd');
      ctx.strokeStyle = '#889563';
      ctx.lineWidth = 1.3;
      // A tile seam is a clip boundary, not an edge of the tee.
      ctx.beginPath();
      for (const ring of g.rings) for (let i = 0; i < ring.length; i++) {
        const a = ring[i], end = ring[(i+1) % ring.length];
        if (a[1] === end[1] && (a[1] === b.minZ || a[1] === b.maxZ)) continue;
        ctx.moveTo(a[0],a[1]); ctx.lineTo(end[0],end[1]);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (g.kind === 'golf_fairway') {
      ctx.save();
      ctx.clip('evenodd');
      ctx.strokeStyle = 'rgba(229,235,191,.095)';
      ctx.lineWidth = 7;
      const ring = g.rings[0];
      const phases = ring.map(([x,z]) => x - z * .48);
      const zs = ring.map(([,z]) => z);
      const startZ = Math.min(...zs)-8, endZ = Math.max(...zs)+8;
      ctx.beginPath();
      for (let u = 16*Math.floor(Math.min(...phases)/16)-16; u < Math.max(...phases)+16; u += 16) {
        ctx.moveTo(u + startZ*.48,startZ);
        ctx.lineTo(u + endZ*.48,endZ);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (g.kind === 'parking' && g.rings.length) {
      if (yard === 'east-s9' && pointInRing(2598, -360, g.rings[0])) paintMarketLot(ctx, stallLine);
      else stripeLot(ctx, g.rings[0], stallLine);
    }
    if (g.kind === 'swimming_pool') { ctx.lineWidth = .45; ctx.strokeStyle = '#dbd9c9'; ctx.stroke(); }
    if (g.kind === 'pitch') { ctx.lineWidth = .45; ctx.strokeStyle = '#e9e7db'; ctx.stroke(); }
  }
  // After every cover: the park polygon paints over The Meadow's own outline.
  for (const g of covers) if (keptGreen(g)) {
    ctx.beginPath();
    for (const ring of g.rings) { trace(ctx, ring); ctx.closePath(); }
    keepGreen(ctx, 'evenodd');
  }
  yield 'board land';
  paintActiveOval(ctx, data.bounds, quality);
  paintWinnPark(ctx, data);
  paintSkatepark(ctx, data);
  paintSmallDogPark(ctx, data);
  paintParkTavern(ctx, data);
  paintPinnacleLot(ctx, data);
  if (b.minX === 1800 && b.minZ === -3300) {
    paintHenderson(ctx, quality === 'high');
    paintWoodys(ctx);
  }
  // The surrounding garden cover otherwise buries the lawn. Keep the
  // planting inside the surveyed beds, before the path pass.
  if (b.minX === -1000 && b.minZ === -4100) for (const g of covers) {
    const rose = g.name === 'Rose Garden';
    const lawn = g.name === 'Great Lawn';
    if (!rose && !lawn && g.name !== 'Perennial Border' && g.name !== 'Conifer Garden') continue;
    ctx.save();
    ctx.beginPath();
    for (const ring of g.rings) { trace(ctx, ring); ctx.closePath(); }
    ctx.clip('evenodd');
    ctx.fillStyle = lawn ? '#96b968' : '#456b45';
    ctx.fill('evenodd');
    if (lawn) {
      ctx.translate(1590, -3926);
      ctx.rotate(-.58);
      ctx.fillStyle = 'rgba(235,242,185,.15)';
      for (let x = -32; x < 32; x += 10) ctx.fillRect(x, -23, 5, 46);
    } else if (rose) {
      ctx.translate(1645, -3941);
      for (const radius of [12, 8, 4]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * .7, radius, .15, 0, Math.PI * 2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = radius === 8 ? '#e2b097' : '#b96365';
        ctx.stroke();
      }
    } else {
      const conifer = g.name === 'Conifer Garden';
      for (const [i, [x,z]] of g.rings[0].entries()) {
        ctx.fillStyle = conifer ? '#668654' : i % 2 ? '#cca460' : '#b58094';
        ctx.beginPath();
        ctx.arc(x, z, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    // Flower colours fail the green-hue test. Mark these beds at alpha 0.5
    // for dormantMap, leaving the summer colours and later paths intact.
    if (rose || g.name === 'Perennial Border') {
      ctx.save();
      ctx.beginPath();
      for (const ring of g.rings) { trace(ctx, ring); ctx.closePath(); }
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = ctx.strokeStyle = 'rgba(0,0,0,.5)';
      ctx.fill('evenodd');
      // Pad by one texel so filtered edge pixels still cover the last
      // petals on Low. The overlap inside the bed also maps to full fade.
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2 * texelM;
      ctx.stroke();
      ctx.restore();
    }
  }
  if (yard === 'east-s9') {
    paintMarketWalks(ctx);
    paintEdgeTerrace(ctx);
  }

  if (underpass) for(const span of underpass.spans){
    if(span.finish!=='disused-ballast')continue;
    // Coarse aggregate and small islands of weeds remain on these trackless
    // beds. Feather the old formation back into the land beyond the abutments.
    const random=rng(Math.round(span.start*1000));
    const width=span.end-span.start, reach=underpass.halfWidth+10;
    const ring=(points:P2[],color:string,alpha:number)=>{
      ctx.globalAlpha=alpha;
      ctx.beginPath();trace(ctx,points.map(([s,t])=>underpass.point(s,t)));ctx.closePath();
      ctx.fillStyle=color;ctx.fill();
    };
    const density=(t:number)=>Math.min(1,Math.max(0,(reach-Math.abs(t))/7));
    ctx.save();
    for(let t=-reach;t<reach;t+=2){
      const end=Math.min(reach,t+2);
      ring([[span.start,t],[span.end,t],[span.end,end],[span.start,end]],'#928777',density((t+end)/2));
    }
    const colors=['#736d64','#a79a87','#817b68','#84865e','#96916e'];
    for(let i=0;i<width*reach*.7;i++){
      const s=span.start+.55+random()*(width-1.1),t=(2*random()-1)*(reach-1);
      const r=.22+random()*.7;
      ring([[s-r*.5,t-r],[s+r*.45,t-r*.35],[s+r*.6,t+r],[s-r*.6,t+r*.5]],
        colors[Math.floor(random()*colors.length)],.65*density(t));
    }
    ctx.restore();
  }

  // The ballast shoulder is paint on the same ground triangles as the bank.
  // It narrows into the existing 4.2 m track ribbons at both ends.
  const railCover = underpass?.spans.find(span => span.type === 'rail-ballast');
  if (underpass && railCover) {
    for (const run of data.terrainTransport?.rail ?? []) {
      const line = new Line(run.pts);
      let previous: P2[] | undefined;
      for (let d = 0; line.length; d = Math.min(d+3,line.length)) {
        const p = line.at(d), [s,t] = underpass.local(p.x,p.z);
        const station = s - (railCover.bankSkew ?? 0)*t;
        const within = station >= railCover.start && station <= railCover.end && Math.abs(t)<55;
        const half = 2.05 + 1.55*Math.max(0,Math.min(1,(55-Math.abs(t))/15));
        const row: P2[] = [[p.x-p.nx*half,p.z-p.nz*half],[p.x+p.nx*half,p.z+p.nz*half]];
        if(within && previous){
          ctx.beginPath();trace(ctx,[previous[0],previous[1],row[1],row[0]]);
          ctx.closePath();ctx.fillStyle=PAL.ballastFreight;ctx.fill();
        }
        previous=within ? row : undefined;
        if(d===line.length)break;
      }
    }
  }

  yield 'board parks';
  const roads: PaintRoad[] = [...data.roads.filter(r => !r.bridge && !r.tunnel),
    ...(data.terrainTransport?.roads.filter(r => r.kind === 'ground') ?? [])].filter(r => !eastGroundRoad(data,r) && (!isConnectorCity(data) || !surveyedRoad(r)));
  const priority = (r: PaintRoad) => paths.has(r.cls) ? 0 : r.cls === 'service' ? 1 : 2;
  roads.sort((a, b) => priority(a) - priority(b));
  // A separately mapped sidewalk can continue above an OSM tunnel endpoint.
  // Follow the lower-road direction through the surveyed spans; a transverse
  // upper-street sidewalk still belongs on the board.
  const lowerSpans = underpass && [underpass.spans[0].start, underpass.spans.at(-1)!.end];
  const underpassWays = new Set<PaintRoad>();
  let hideRing: P2[] = [];
  if (underpass && lowerSpans) {
    const [start,end] = lowerSpans;
    const stations = [start,...underpass.breaks.filter(s => s>start && s<end),end];
    const half = underpass.halfWidth + 8;
    hideRing = [...stations.map(s => underpass.point(s,-half)),...stations.reverse().map(s => underpass.point(s,half))];
    for (const road of roads) {
      if (road.name === underpass.roadName) { underpassWays.add(road); continue; }
      if (road.sub !== 'sidewalk') continue;
      const points = road.pts.map(([x,z]) => underpass.local(x,z));
      const follows = points.some(([s,t],i) => {
        if (!i) return false;
        const [u,v] = points[i-1], ds=s-u;
        if (Math.abs(ds) < Math.max(4,3*Math.abs(t-v))) return false;
        const left=Math.max(start,Math.min(s,u)),right=Math.min(end,Math.max(s,u));
        if (right<=left) return false;
        const offset=v+(t-v)*((left+right)/2-u)/ds;
        return Math.abs(offset) < underpass.halfWidth + 2;
      });
      if (follows) underpassWays.add(road);
    }
  }
  function stroke(r: PaintRoad, width: number, color: string | CanvasPattern, pts = r.pts) {
    const hidden = underpassWays.has(r);
    if (hidden) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ);
      trace(ctx,hideRing);
      ctx.closePath();
      ctx.clip('evenodd');
    }
    ctx.beginPath(); trace(ctx, pts);
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
    if (hidden) ctx.restore();
  }
  // Sidewalks go down first so a casing can't cut across the next intersection.
  const stubs = data.groundStubs ?? [];
  yield 'board roads';
  for (const r of [...roads, ...stubs]) {
    if (sliced && ++batch % 32 === 0) yield 'ground batch';
    if (streets.has(r.cls)) stroke(r, roadWidth(r) + 5, PAL.sidewalk);
  }
  const localStreets = roads.filter(r => r.cls === 'residential' && ansleyStreet(r));
  const pavers = localStreets.length ? paverSurface(quality === 'high') : PAL.sidewalk;
  for (const r of localStreets) {
    if (sliced && ++batch % 32 === 0) yield 'ground batch';
    const width = roadWidth(r);
    stroke(r, width+5, pavers);
    stroke(r, width+1.9, '#819272');
    stroke(r, width+.6, '#aba99f');
  }
  const sidepaths = westsidePaths(data);
  for (const r of roads) if (sidepaths.has(r)) paintMangumVerge(ctx, r.pts);
  const crosswalks = roads.filter(markedCrossing);
  yield 'board sidewalks';
  const markings = junctionMarkings(roads.filter(r => streets.has(r.cls)));
  const mark = (r: PaintRoad, width: number, color: string) => {
    const paths = markings.get(r);
    if (!paths) stroke(r, width, color);
    else for (const pts of paths) stroke(r, width, color, pts);
  };
  if (yard === 'east-s9') paintYardApron(ctx);
  const crossings = roads.filter(ansleyCrossing);
  paintTrailShoulders(ctx, roads, board);
  for (const r of stubs) stroke(r, roadWidth(r), paths.has(r.cls) ? PAL.sidewalk : PAL.asphalt);
  for (const r of roads) {
    if (sliced && ++batch % 32 === 0) yield 'ground batch';
    if (markedCrossing(r) || ansleyCrossing(r)) continue;
    if (yard === 'east-s9' && apronAccess(r)) {
      stroke(r, 3.2, '#c4c0b3');
      continue;
    }
    if (yard && hulseyServiceWay(r)) {
      // Mapped truck lanes alongside the sidings share the worn concrete finish.
      stroke(r, 3.2, yard === 'east-s9' ? '#c1bcaf' : '#aaa08a');
      continue;
    }
    const wylie = yard === 'east-s9' ? hulseyTrail(r) : undefined;
    if (wylie) {
      const width = roadWidth(r);
      stroke(r, width + .7, '#89976c', wylie);
      stroke(r, width, pathConcrete, wylie);
      paintPathPanels(ctx, wylie, texelM, width);
      continue;
    }
    if (sidepaths.has(r)) {
      stroke(r, pathWidth, pathConcrete);
      paintPathPanels(ctx, r.pts, texelM);
      continue;
    }
    if (eastTrail(board, r)) {
      stroke(r, TRAIL_WIDTH, pathConcrete);
      paintTrailJoints(ctx, r.pts, texelM);
      continue;
    }
    const w = roadWidth(r);
    stroke(r, w, r.sub === 'sidewalk' && ansleyStreet(r) ? pavers : paths.has(r.cls) ? PAL.sidewalk : r.cls === 'motorway' ? PAL.asphaltHwy : PAL.asphalt, ga13Rim(r, b));
  }
  for (const r of roads) {
    if (sliced && ++batch % 32 === 0) yield 'ground batch';
    const profile = streetProfile(r);
    if (profile) {
      const pieces = markings.get(r) ?? [r.pts];
      for (let i = 1; i < profile.lanes.length; i++) {
        const a = profile.lanes[i-1], b = profile.lanes[i];
        const opposing = a.direction !== b.direction;
        ctx.setLineDash(opposing ? [] : [3,6]);
        for (const pts of pieces) stroke(r, opposing ? .32 : .24,
          opposing ? STREET_LINE : PAL.lineWhite, parallelPath(pts, (a.offset + b.offset) / 2));
      }
      ctx.setLineDash([]);
    } else if (r.cls === 'motorway' && r.sub !== 'link') {
      const rim = ga13Rim(r,b);
      if (rim !== r.pts) { ga13Lines(ctx,rim); continue; }
      ctx.setLineDash([4, 8]); stroke(r, .55, PAL.lineWhite); ctx.setLineDash([]);
    } else if (dividedIvanAllen(r)) {
      ctx.setLineDash([3, 6]); mark(r, .24, PAL.lineWhite); ctx.setLineDash([]);
    } else if (streets.has(r.cls) && r.cls !== 'residential' && roadWidth(r) >= 9) {
      // Wide residential streets (Ansley's circles) carry no centreline.
      mark(r, .4, STREET_LINE);
    }
  }
  yield 'board streets';
  paintStreetBridgeApproaches(ctx, data);
  paintJunctionApproaches(ctx, data);
  if ((data as TerrainCity & { name?: string }).name === 'brookwood-station')
    paintNorthboundWallShoulder(ctx, roadsidePoint);
  yield 'board approaches';
  paintConnector(ctx, data, texelM);
  yield 'board connector';
  // Junction boxes: one surface where at-grade carriageways cross (junction-boxes.ts; F2 only so far).
  paintJunctionBoxes(ctx, data);
  paintI85Corridor(ctx, (data as TerrainCity & { name?: string }).name ?? '');
  ctx.setLineDash(zebraPattern);
  for (const r of crosswalks) stroke(r, 2.8, PAL.lineWhite);
  ctx.setLineDash([]);

  paintPradoIslands(ctx, data.bounds);
  if (crossings.length) {
    ctx.save();
    clipCarriageways(ctx, roads.filter(r => streets.has(r.cls) || r.cls === 'living_street')
      .map(r => ({pts:r.pts, width:roadWidth(r)})));
    ctx.setLineDash([Math.max(.72,markTexel),Math.max(.78,markTexel)]);
    for (const r of crossings) stroke(r, 3.1, '#e3dfcf');
    ctx.restore();
  }

  // Supplement mapped crossing ways with point-only zebras snapped to at-grade streets.
  if (data.points?.crossing?.length) {
    type Segment = { a: P2; b: P2; road: PaintRoad };
    const index = new PlacementIndex<Segment>(24);
    for (const r of roads) {
      if (sliced && ++batch % 32 === 0) yield 'ground batch';
      if (!streets.has(r.cls) && !markedCrossing(r) && !ansleyCrossing(r)) continue;
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i];
        index.add({ a, b, road: r }, [a, b], 3);
      }
    }
    ctx.setLineDash(zebraPattern);
    for (const [x, z] of data.points.crossing) {
      let best: Segment | undefined, dist = 3;
      for (const seg of index.at(x, z)) {
        const d = segDist(x, z, seg.a, seg.b);
        if ((markedCrossing(seg.road) || ansleyCrossing(seg.road)) && d <= 3) { best = undefined; break; }
        if (d < dist) { best = seg; dist = d; }
      }
      if (!best) continue;
      const dx = best.b[0] - best.a[0], dz = best.b[1] - best.a[1], len = Math.hypot(dx, dz);
      if (!len) continue;
      const half = roadWidth(best.road) / (2 * len);
      ctx.beginPath();
      ctx.moveTo(x + dz * half, z - dx * half); ctx.lineTo(x - dz * half, z + dx * half);
      ctx.strokeStyle = PAL.lineWhite; ctx.lineWidth = 2.8; ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
