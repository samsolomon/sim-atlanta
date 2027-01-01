import { BufferAttribute, MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { signalPhase } from '../traffic-signals';
import { StreetLamps, STREET_CAPS, streetLampCapacity, streetLampCost, type StreetSpots } from './street-lamps';
import spots from './street-spots.json';
import { controlledSpots, groundPlan } from './ground-traffic';

const flat = new Map([['a', { groundAt: (x: number, z: number) => x >= 0 && x <= 800 && z >= -8000 && z <= -7200 ? 10 : null }]]);
const source: StreetSpots = {
  lamps: [[100, -7500, 0], [400, -7500, 90], [2000, -7500, 0]],
  signals: [{ key: '200,-7500', heads: [[200, -7500, 0, 0], [210, -7510, 90, 1]] }],
};
const triangles = (s: StreetLamps) => s.mesh.geometry.drawRange.count / 3;

describe('strip lamps and signals', () => {
  it.each([['low', 2], ['high', 4]] as const)('draws the lamp of every pool on %s: no pool without a lamp', (tier, sharp) => {
    // Pools are baked, so every lamp on the tier's sharp squares must fit its cap. Sharp squares
    // are 800 m (500 m at the east edge), so the densest `sharp` of them bound any camera.
    const perSquare = new Map<string, number>();
    for (const [x, z] of (spots as unknown as StreetSpots).lamps) {
      const key = Math.floor((x + 1000) / 800) + '/' + Math.floor((z + 11300) / 800);
      perSquare.set(key, (perSquare.get(key) ?? 0) + 1);
    }
    const densest = [...perSquare.values()].sort((a, b) => b - a).slice(0, sharp).reduce((a, b) => a + b, 0);
    expect(Math.max(0, densest - STREET_CAPS[tier].lamps)).toBe(0);
  });

  it('stands a seated lamp at its seat, not on the terrain under it', () => {
    // The Lenox bank lamp: the cut terrain below is far under the bank it stands on.
    const lamp: StreetSpots = { lamps: [[1984.5, -10939.3, 95, -30.59]], signals: [] };
    const cut = new Map([['a', { groundAt: () => -46 }]]);
    const street = new StreetLamps('high', new MeshLambertMaterial(), cut, lamp);
    street.update(1984.5, -10939.3, 0);
    const p = street.mesh.geometry.attributes.position, count = street.mesh.geometry.drawRange.count;
    const index = street.mesh.geometry.index!;
    const lowest = Math.min(...Array.from({ length: count }, (_, i) => p.getY(index.getX(i))));
    expect(lowest).toBeCloseTo(-30.59, 0);
    street.dispose();
  });

  it('holds the triangle caps in one draw', () => {
    // 280 lamps of 20 triangles and 33 heads of 24 on Low; 545 of 22 and 100 of 24 on High.
    expect(streetLampCapacity('low').triangles).toBe(280 * 20 + 33 * 24);
    expect(streetLampCapacity('high').triangles).toBe(545 * 22 + 2400);
    expect(545 * 22).toBeLessThanOrEqual(12_000);
    expect(STREET_CAPS.low.heads * 24).toBeLessThanOrEqual(800);
    for (const tier of ['low', 'high'] as const) {
      expect(streetLampCost(tier).draws).toBe(1);
      expect(streetLampCapacity(tier).vertices).toBeLessThan(65536);
    }
  });

  it('stands spots on loaded ground only and recolours a head with its phase', () => {
    const street = new StreetLamps('low', new MeshLambertMaterial(), flat, source);
    street.update(100, -7500, 0);
    // Two lamps are on the loaded square, the third is not.
    expect(triangles(street)).toBe(2 * 20 + 2 * 24);
    const p = street.mesh.geometry.attributes.position;
    expect(p.getY(0)).toBeGreaterThanOrEqual(10);
    const colour = street.mesh.geometry.attributes.color;
    const style = street.mesh.geometry.attributes.aStyle;
    // Lamp heads and signal heads are both self-lit; signal heads start full red.
    const head = Array.from({ length: style.count }, (_, i) => i).find(i => style.getX(i) === -5 && colour.getX(i) === 1)!;
    const seen = new Set<string>();
    for (let t = 0; t < 84; t++) {
      street.update(100, -7500, t);
      const want = signalPhase('200,-7500', 0, t);
      const rgb = [colour.getX(head), colour.getY(head), colour.getZ(head)];
      expect(rgb[1] > rgb[0]).toBe(want === 'green');
      seen.add(want);
    }
    expect([...seen].sort()).toEqual(['amber', 'green', 'red']);
    street.dispose();
  });

  it('shows a phase on the face toward its approach and nowhere else', () => {
    const street = new StreetLamps('low', new MeshLambertMaterial(), flat, source);
    street.update(200, -7500, 0);
    const { aStyle, normal } = street.mesh.geometry.attributes;
    // Self-lit: two lamps of a 24-vertex box, then one face of four for each of the two heads.
    const lit = Array.from({ length: aStyle.count }, (_, i) => i).filter(i => aStyle.getX(i) === -5);
    expect(lit).toHaveLength(2 * 24 + 2 * 4);
    // The fixture's heads face 0 and 90 degrees.
    const faces = lit.slice(-8).map(i => `${Math.round(normal.getX(i))},${Math.round(normal.getZ(i))}`);
    expect(new Set(faces)).toEqual(new Set(['0,1', '1,0']));
  });

  it('asks for the colour upload again when a phase changes without a refill', () => {
    const street = new StreetLamps('low', new MeshLambertMaterial(), flat, source);
    const colour = street.mesh.geometry.attributes.color as BufferAttribute;
    street.update(100, -7500, 0);
    let seen = colour.version, uploads = 0;
    for (let t = 1; t < 84; t++) {
      const before = signalPhase('200,-7500', 0, t - 1) + signalPhase('200,-7500', 1, t - 1);
      street.update(100, -7500, t);
      if (before === signalPhase('200,-7500', 0, t) + signalPhase('200,-7500', 1, t)) continue;
      expect(colour.version).toBeGreaterThan(seen);
      seen = colour.version;
      uploads++;
    }
    expect(uploads).toBeGreaterThan(2);
  });

  it('uploads the whole colour buffer after a refill and phase changes', () => {
    const street = new StreetLamps('low', new MeshLambertMaterial(), flat, source);
    const colour = street.mesh.geometry.attributes.color as BufferAttribute;
    for (let t = 0; t < 84; t++) {
      // Alternate the target so most frames refill, with no render in between.
      street.update(t % 2 ? 100 : 300, -7500, t);
      expect(colour.updateRanges).toEqual([]);
    }
  });

  it('warms the lamp heads at night, as Midtown does', () => {
    const street = new StreetLamps('low', new MeshLambertMaterial(), flat, source);
    const colour = street.mesh.geometry.attributes.color, style = street.mesh.geometry.attributes.aStyle;
    street.update(100, -7500, 0, 0);
    const lamp = Array.from({ length: style.count }, (_, i) => i).find(i => style.getX(i) === -5)!;
    const day = colour.getZ(lamp);
    street.update(100, -7500, 1, 1);
    expect(colour.getX(lamp)).toBeCloseTo(1, 1);
    expect(colour.getZ(lamp)).toBeGreaterThan(day);
    expect(colour.getZ(lamp)).toBeLessThan(colour.getY(lamp));
    expect(colour.getY(lamp)).toBeLessThan(colour.getX(lamp));
  });

  it('keeps the nearest lamps when the cap bites', () => {
    const many: StreetSpots = { lamps: Array.from({ length: 400 }, (_, i) => [i, -7500, 0]), signals: [] };
    const street = new StreetLamps('low', new MeshLambertMaterial(), flat, many);
    street.update(399, -7500, 0);
    expect(triangles(street)).toBe(280 * 20);
    const p = street.mesh.geometry.attributes.position;
    let min = Infinity;
    for (let i = 0; i < street.mesh.geometry.drawRange.count; i++) min = Math.min(min, p.getX(street.mesh.geometry.index!.getX(i)));
    expect(min).toBeGreaterThan(118);
  });

  it('ships one signal head per spot', () => {
    const heads = spots.signals.flatMap(c => c.heads);
    heads.forEach((a, i) => heads.slice(i + 1).forEach(b => {
      const apart = Math.hypot(a[0] - b[0], a[1] - b[1]), turn = Math.abs((a[2] - b[2] + 540) % 360 - 180);
      expect(apart).toBeGreaterThanOrEqual(6);
      // Close and facing the same way is one approach: it shows one phase.
      expect(apart < 20 && turn < 45).toBe(false);
    }));
  });

  it('ships spots inside the strip with signals on the main roads', () => {
    const inside = ([x, z]: number[]) => x >= -1000 && x < 3500 && z >= -11300 && z < -6500;
    expect(spots.lamps.length).toBeGreaterThan(800);
    expect(spots.lamps.every(inside)).toBe(true);
    expect(spots.signals.length).toBeGreaterThan(20);
    for (const c of spots.signals) {
      expect(c.heads.length).toBeGreaterThan(0);
      expect(c.heads.length).toBeLessThanOrEqual(4);
      expect(c.heads.every(h => inside(h) && (h[3] === 0 || h[3] === 1))).toBe(true);
    }
  });
});

it('drops only traffic-controlled scenery heads even with a stationary camera',()=>{
  const street = new StreetLamps('high',new MeshLambertMaterial(),flat,source);
  try {
    street.update(100,-7500,0);
    expect(triangles(street)).toBe(2*22+2*24);
    street.excludeTrafficHeads(new Map([['200,-7500',[{heading:0,key:'200,-7500',axis:0}]]]));
    street.update(100,-7500,0);
    expect(triangles(street)).toBe(2*22+24);
    street.excludeTrafficHeads(new Map());
    street.update(100,-7500,0);
    expect(triangles(street)).toBe(2*22+2*24);
  } finally { street.dispose(); }
});

it.each(['2085,-9451','2179,-8618'])('keeps the uncovered side street at %s',key=>{
  const plan=groundPlan('high',{target:()=>({x:0,z:0}),height:()=>0,revision:()=>0});
  const cluster=spots.signals.find(c=>c.key===key)!;
  const areas=new Map([['flat',{groundAt:()=>0}]]);
  for(const head of cluster.heads) {
    const street=new StreetLamps('high',new MeshLambertMaterial(),areas,
      {lamps:[],signals:[{key,heads:[head as [number,number,number,number]]}]});
    try {
      street.excludeTrafficHeads(controlledSpots(plan.courses));
      street.update(head[0],head[1],0);
      expect(triangles(street),String(head)).toBe(head[3]===1 ? 24 : 0);
    } finally { street.dispose(); }
  }
});

it('withdraws the spare 74° West Paces head while the four-arm clock owns the junction',()=>{
  const key='1082,-9509';
  const plan=groundPlan('high',{target:()=>({x:1082,z:-9509}),height:()=>0,revision:()=>0});
  const head=spots.signals.find(c=>c.key===key)!.heads.find(h=>h[2]===74)!;
  expect(head.slice(0,2)).toEqual([1109.5,-9511.4]);
  const street=new StreetLamps('high',new MeshLambertMaterial(),new Map([['flat',{groundAt:()=>0}]]),
    {lamps:[],signals:[{key,heads:[head as [number,number,number,number]]}]});
  try {
    street.excludeTrafficHeads(controlledSpots(plan.courses));
    street.update(1082,-9509,0);
    expect(triangles(street)).toBe(0);
    street.excludeTrafficHeads(new Map());
    street.update(1082,-9509,0);
    expect(triangles(street)).toBe(24);
  } finally { street.dispose(); }
});
