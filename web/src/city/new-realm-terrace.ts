import type { Builder } from '../vignette/geom';

type Point = (u: number, y: number, v: number) => number[];
type Box = (u: number, v: number, w: number, d: number, lo: number, hi: number, colour: string, batch?: Builder) => void;

export function breweryOutdoors(body: Builder, lamps: Builder, p: Point, box: Box, roof: number, timber: string, wash: Builder) {
  const steel = '#444441';
  function taper(u: number, v: number, lo: number, hi: number, bottom: number, top: number, sides: number, colours: string[], batch = body) {
    for (let i = 0; i < sides; i++) {
      const a = i * 2 * Math.PI / sides, b = (i + 1) * 2 * Math.PI / sides;
      const edge = (angle: number, y: number, r: number) => p(u + Math.cos(angle) * r, y, v + Math.sin(angle) * r);
      const A = edge(a, hi, top), B = edge(b, hi, top);
      batch.quad(edge(a, lo, bottom), edge(b, lo, bottom), B, A, colours[i % colours.length]);
      if (top > 0) batch.tri(p(u, hi, v), A, B, colours[0]);
    }
  }
  function table(u: number, v: number, floor: number, umbrella?: string) {
    for (const x of [u - .95, u + .75]) {
      box(x, v - .36, .18, .72, floor, floor + .82, steel);
      box(x, v - .95, .18, 1.9, floor + .31, floor + .43, steel);
    }
    box(u - 1.42, v - .48, 2.84, .96, floor + .82, floor + .95, '#b88b62', wash);
    for (const z of [v - .98, v + .68]) box(u - 1.4, z, 2.8, .34, floor + .43, floor + .56, timber, wash);
    // Portable lantern on the table, a warm shade above the timber top.
    const lampU = u + .85;
    box(lampU - .17, v - .17, .34, .34, floor + .95, floor + 1.08, steel);
    taper(lampU, v, floor + 1.08, floor + 1.52, .23, .19, 6, ['#f5d092'], lamps);
    if (umbrella) {
      box(u - .07, v - .07, .14, .14, floor + .95, floor + 2.75, steel);
      taper(u, v, floor + 2.35, floor + 2.98, 1.82, .08, 8, [umbrella]);
    }
  }
  // Satellite centres in the loading yard. A cone and four legs leave open
  // air beneath each galvanized bin, visible from across the raised garden.
  for (const [u, v] of [[-26.63, 12.83], [-22.27, 12.24]]) {
    const grade = -33.3;
    for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) {
      box(u + x - .13, v + z - .13, .26, .26, grade - .8, grade + 3.85, '#555756');
    }
    taper(u, v, grade + 1.25, grade + 3.35, .28, 1.95, 14, ['#505358']);
    taper(u, v, grade + 3.35, grade + 10.9, 1.95, 1.95, 14, ['#595c60','#606367','#54575b']);
    for (const h of [3.35, 6, 8.6, 10.85]) taper(u, v, grade + h, grade + h + .12, 2.01, 2.01, 14, ['#494d50']);
    taper(u, v, grade + 10.97, grade + 11.8, 1.99, .28, 14, ['#717477']);
    taper(u, v, grade + 11.8, grade + 12.04, .32, .32, 8, ['#56595c']);
  }
  const lawn = roof - 6.45;
  box(-34, -12, 31, 8.8, lawn - 3.8, lawn, '#d3c9ad');
  box(-33.6, -11.62, 30.2, 8, lawn, lawn + .07, '#87905e', wash);
  for (const v of [-12, -3.45]) {
    for (let u = -33.9; u < -2.95; u += 3.05) box(u, v, .13, .13, lawn, lawn + 1.15, steel);
    for (const h of [.53, 1.07]) box(-34, v, 31, .15, lawn + h, lawn + h + .09, steel);
  }
  for (const h of [.53, 1.07]) {
    box(-34, -12, .15, 8.7, lawn + h, lawn + h + .09, steel);
    box(-3.15, -12, .15, 5.7, lawn + h, lawn + h + .09, steel);
  }
  for (let i = 0; i < 5; i++) {
    box(-3 + i * .35, -6.1, .35, 2.8, lawn - 2, lawn - .16 * (i + 1), '#c3baa5');
  }
  for (const [i, u] of [-29.6, -22.4, -15.2, -8].entries()) {
    table(u, -8.65, lawn + .07, i % 2 ? '#424347' : '#303746');
    table(u + 1.6, -5.25, lawn + .07);
  }

  const floor = roof + .18;
  box(.12, -2.7, 14.67, 29.25, roof, floor, timber, wash);
  // Facade of the enclosed bar, its pass-throughs and a bar-top that catches
  // their light. The front half of the terrace remains open to the sky.
  box(.55, 16.7, 13.85, 9.45, floor, floor + 3.65, '#533e33', wash);
  box(.24, 16.1, 14.48, 10.3, floor + 3.65, floor + 3.91, '#b0aba0');
  for (let u = .95; u < 14; u += 1.35) box(u, 16.18, .07, 10.14, floor + 3.91, floor + 3.98, '#939288');
  for (const u of [1.1, 5.45, 9.8]) {
    box(u, 16.61, 3.9, .12, floor + 1.07, floor + 2.95, '#ca9d5b', lamps);
    box(u + 1.85, 16.55, .13, .09, floor + 1.1, floor + 2.95, steel);
  }
  // Wrap the return with two glazed service bays, visible on the oblique approach.
  for (const v of [17.45, 21.7]) {
    box(.50, v, .08, 3.65, floor + 1.24, floor + 2.91, '#af9170', lamps);
    box(.47, v + 1.75, .1, .15, floor + 1.24, floor + 2.91, steel);
  }
  for (const u of [2.2, 4.8, 7.4, 10, 12.6]) {
    taper(u, 14.6, floor, floor + .79, .16, .09, 6, [steel]);
    taper(u, 14.6, floor + .79, floor + .94, .36, .36, 8, [timber]);
  }
  box(.97, 15.3, 12.9, 1.4, floor, floor + 1.01, '#594439', wash);
  box(.85, 15.15, 13.15, 1.42, floor + 1.01, floor + 1.17, '#bc925c', lamps);
  box(2, 22.9, 2.8, 1.45, floor + 3.91, floor + 4.56, '#92958f');
  for (const u of [3.65, 10.65]) {
    table(u, 2.4, floor);
    table(u, 7.55, floor, u < 5 ? '#3d4349' : '#303746');
    table(u, 12.5, floor);
  }
  for (const u of [.2, 13.8]) {
    for (const v of [-.9, 4.7, 10.3]) {
      box(u, v, .96, 4.95, floor, floor + .98, '#55544e');
      // Low, shielded fixtures along the inside edge pick out the deck at night.
      const edge = u < 1 ? u + .96 : u - .08;
      box(edge, v + .42, .08, 4.05, floor + .57, floor + .75, '#bb915c', lamps);
      taper(u + .48, v + 1.15, floor + .98, floor + 1.42, .54, .39, 7, ['#687254']);
      taper(u + .48, v + 3.55, floor + .98, floor + 1.49, .6, .36, 7, ['#71815b']);
    }
  }
  // The bulbs are faceted emissive volumes. Their faces are visible from the
  // roof and the trail at night, including behind the tall fascia planters.
  for (const v of [-2, 5.7, 14.4]) {
    for (const u of [.65, 14.2]) box(u - .09, v - .09, .18, .18, floor, floor + 3.95, steel);
  }
  function strand(u1: number, v1: number, u2: number, v2: number, skipEnds = false) {
    const steps = Math.ceil(Math.hypot(u2 - u1, v2 - v1) / 1.75);
    for (let i = skipEnds ? 1 : 0; i <= (skipEnds ? steps - 1 : steps); i++) {
      const t = i / steps, u = u1 + t * (u2 - u1), v = v1 + t * (v2 - v1);
      const y = floor + 3.78 - 2.7 * t * (1 - t);
      taper(u, v, y - .26, y, .12, .26, 6, ['#ffdb91'], wash);
      taper(u, v, y, y + .18, .26, .12, 6, ['#ffdb91'], wash);
    }
  }
  for (const v of [-2, 5.7, 14.4]) strand(.65, v, 14.2, v);
  for (const u of [.65, 14.2]) strand(u, -2, u, 14.4, true);
}
