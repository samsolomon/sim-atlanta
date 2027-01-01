import { expect, it } from 'vitest';
import { northWay } from './north-way';
import { Selection } from './selection';
import { terminalClearance, terminalTriangles } from './atlanta-terminal';

it('leaves room before the High boot draw exhausts its 16-bit indices', () => {
  const ledger = new Selection('high');
  const way = northWay({tier:'high'}, 'high', {ground:()=>-90, clear:()=>true}, ledger, (1<<20)-1, true);
  try {
    const g = way.mesh.geometry;
    expect(g.index!.array).toBeInstanceOf(Uint16Array);
    expect(65535 - g.attributes.position.count).toBeGreaterThanOrEqual(700);
    const p = g.attributes.position;
    const ends = [717.677, 2905.605];
    for (const x of ends) {
      const rail = Array.from({length:p.count}, (_,i)=>i).filter(i=>
        Math.hypot(p.getX(i)-x,p.getZ(i)+6500)<1 && Math.abs(p.getY(i)+89.79)<.001);
      expect(rail.length).toBe(4);
      way.updateTerminal(1,()=>-75);
      expect(p.getY(rail[0])).toBeCloseTo(-74.79);
      way.updateTerminal(2,()=>-90);
    }
  } finally { way.dispose(); ledger.dispose(); }
});

it('keeps the 44-triangle Clear Creek crossing on Low through R16 return', () => {
  const ledger = new Selection('low');
  const way = northWay({tier:'low'},'low',undefined,ledger,0,true);
  try {
    way.setR16(true);
    const g=way.mesh.geometry, p=g.attributes.position;
    const deck = Array.from(g.index!.array.slice(0,g.drawRange.count)).filter(i=>
      p.getX(i)>830 && p.getX(i)<890 && p.getZ(i)<-6540 && p.getZ(i)>-6590);
    expect(deck.length/3).toBe(44);
    expect(terminalTriangles.low).toBeGreaterThanOrEqual(44);
  } finally { way.dispose(); ledger.dispose(); }
});

it('excludes trunks on the bed, both creeks and the rounded South Fork', () => {
  for (const [x,z] of [[717.68,-6500],[2905.6,-6500],[836,-6617],[894,-6558],[1746,-6869],[2744,-6814]])
    expect(terminalClearance(x,z,2)).toBe(true);
  expect(terminalClearance(1730,-7000,2)).toBe(false);
});
