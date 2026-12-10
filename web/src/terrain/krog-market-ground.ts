import { paintCitizenPatios } from '../city/citizen-o4w';
import type { P2 } from '../vignette/geom';

type Paint = CanvasRenderingContext2D;

function fill(ctx: Paint, points: P2[], colour: string) {
  ctx.beginPath();
  points.forEach(([x, z], i) => i ? ctx.lineTo(x, z) : ctx.moveTo(x, z));
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

// The north forecourt at Lake and the west pedestrian entrance beneath the old
// iron link. Service lanes and public paths are painted over these surfaces.
export function paintMarketWalks(ctx: Paint) {
  paintCitizenPatios(ctx);
  // Junction's trail-side public porch and planted outer edge stop inside
  // the parcel. City paints mapped paths and the Eastside Trail afterwards.
  // Carry the paving under the stepped-back glazing between the porch wings.
  fill(ctx, [[2438,-398],[2457,-397],[2441,-305],[2421,-305]], '#c3bdb0');
  fill(ctx, [[2454,-385],[2456,-385],[2453,-366],[2451,-366]], '#838968');
  fill(ctx, [[2448,-352],[2450,-352],[2447,-333],[2445,-333]], '#858b6e');
  // The west court is inset between the office wings. Its paved service
  // approach meets Auburn, while the northern sidewalk turns onto Irwin.
  fill(ctx, [[2387,-327],[2409,-326],[2410,-318],[2404,-309],[2399,-310],
    [2405,-321],[2382,-325],[2388,-363],[2394,-393],[2400,-401],
    [2448,-402],[2448,-398],[2403,-397],[2399,-388],[2393,-388]], '#beb8ac');
  fill(ctx, [[2388,-370],[2401,-369],[2397,-351],[2385,-353]], '#a5a096');
  fill(ctx, [[2385,-346],[2387,-358],[2389,-358],[2387,-346]], '#858b69');
  // SPX Alley's long dining terrace, with breaks between planting beds.
  fill(ctx, [[2430,-290],[2440,-288],[2416,-152],[2406,-154]], '#d1b89e');
  for (let i=0;i<6;i++) {
    const x=2436-i*3.75, z=-278+i*21;
    fill(ctx, [[x,z],[x+1.8,z+.3],[x-.3,z+12],[x-2,z+11.7]], '#858b68');
  }
  // Lofts entry court, central garden openings and the walk to the deck.
  fill(ctx, [[2309,-325],[2368,-323],[2377,-316],[2376,-308],[2309,-311]], '#c6bcac');
  fill(ctx, [[2338,-310],[2349,-309],[2342,-156],[2331,-157]], '#b6ae95');
  fill(ctx, [[2338,-309],[2341,-309],[2334,-156],[2331,-157]], '#788363');
  // The aerial shows a double-loaded parking aisle between the lofts and
  // townhouses. Its eastern row follows the angle of the three blocks.
  fill(ctx, [[2378,-296],[2414,-290],[2391,-155],[2371,-155]], '#8a8880');
  for (let i=0;i<43;i++) {
    const z=-288+i*3, west=2376.0-(z+288)*.044, east=2413.3-(z+288)*.167;
    if (i%9>1) {
      ctx.fillStyle='#d8d0bb';
      ctx.fillRect(west+2,z,5.0,.19);
      ctx.fillRect(east-5.5,z,4.8,.19);
    } else {
      ctx.fillStyle='#7c8668';
      ctx.fillRect(west+.3,z,3.8,2.7);
    }
  }
  fill(ctx, [[2281,-155],[2371,-154],[2370,-150],[2281,-151]], '#c4beb1');
  fill(ctx, [[2280,-151],[2284,-151],[2284,-121],[2280,-121]], '#bbb4a9');
  for (let i=0;i<7;i++) {
    ctx.fillStyle='#d8d0bd';
    ctx.fillRect(2282+i*2.8,-267,.2,5.2);
  }
  fill(ctx, [[2529, -400], [2552, -399], [2554, -385], [2574, -379], [2578, -369],
    [2553, -368], [2530, -359], [2518, -355], [2519, -370], [2525, -372]], '#c6bcaa');
  fill(ctx, [[2518, -368], [2529, -368], [2528, -356], [2517, -356]], '#cfbca5');
  fill(ctx, [[2530, -399], [2549, -399], [2549, -396], [2531, -396]], '#777f57');
  fill(ctx, [[2555, -384], [2569, -383], [2573, -380], [2557, -381]], '#796d57');
  fill(ctx, [[2557, -383.7], [2568, -382.9], [2570, -381.4], [2558, -382]], '#637653');
  // Gravel's Lake gateway, east entrance walk and narrow planting terrace.
  fill(ctx, [[2474,-400],[2517,-400],[2512,-358],[2508,-359],[2513,-395],[2474,-395]], '#bfbaad');
  fill(ctx, [[2478,-399.6],[2500,-399.6],[2500,-397.3],[2478,-397.3]], '#828761');
  fill(ctx, [[2468,-365],[2509,-364],[2516,-361],[2515,-355.2],[2467,-356.6]], '#c5bdad');
  // Stove Works motor court. The mapped parking surround is painted earlier;
  // a kerbed drop-off and a paved crossing continue underneath the roof here.
  fill(ctx, [[2448,-252],[2509,-252],[2509,-240],[2448,-240]], '#b8aea0');
  fill(ctx, [[2485,-233],[2491,-233],[2491,-209],[2483,-209]], '#c6bead');
  fill(ctx, [[2491,-231],[2495,-231],[2495,-212],[2491,-212]], '#c3bcaa');
  fill(ctx, [[2491.5,-230.5],[2494.5,-230.5],[2494.5,-212.5],[2491.5,-212.5]], '#778162');
  fill(ctx, [[2511,-354],[2517,-354],[2515.2,-333],[2514.9,-300],[2515.5,-259],[2511,-259]], '#c3baaa');
  // Butler's passage next to the market and the garage approach to the south.
  fill(ctx, [[2527,-271],[2568,-274],[2568,-268],[2530,-265]], '#b9b2a6');
  fill(ctx, [[2530,-270.5],[2541,-271.4],[2541,-269.5],[2530,-268.6]], '#748165');
  fill(ctx, [[2522.5,-267],[2531,-267],[2536.7,-204],[2528.7,-203]], '#bdb7a9');
  for (const z of [-258,-243,-228,-213]) {
    const x=2522.8+(z+267)*.096;
    fill(ctx, [[x,z],[x+2,z],[x+2.5,z+5],[x+.5,z+5]], '#747e59');
  }
  fill(ctx, [[2535,-204],[2550,-205],[2565,-191],[2566,-186],[2537,-188]], '#9c9990');
  for (let i=0; i<4; i++) {
    ctx.fillStyle = '#d9d1ba';
    ctx.fillRect(2538+i*2.75,-195,.18,5.2);
  }
}

// Called with the mapped market parking polygon as the current path. The
// north and east perimeter bays and the double row leave the two access aisles open.
export function paintMarketLot(ctx: Paint, lineWidth: number) {
  ctx.save();
  ctx.clip('evenodd');
  ctx.fillStyle = '#747272';
  ctx.fillRect(2540, -399, 80, 73);
  ctx.strokeStyle = '#d6cbb7';
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  function row(x: number, z: number, count: number, dx: number, dz: number, depth: number) {
    const scale = depth / Math.hypot(dx, dz);
    for (let n = 0; n <= count; n++) {
      ctx.moveTo(x, z);
      ctx.lineTo(x - dz * scale, z + dx * scale);
      x += dx;
      z += dz;
    }
  }
  row(2559, -395, 8, 2.75, .09, 5);
  row(2591, -393, 5, 2.75, .09, 5);
  row(2609, -377, 13, -.25, 2.75, 5);
  row(2594.8, -374, 10, -.25, 2.75, 4.8);
  row(2594.8, -374, 10, -.25, 2.75, -4.8);
  ctx.stroke();
  // Kerbed planting islands at the heads of the stall rows.
  for (const [x, z, w, d] of [[2581, -396, 3, 5], [2590, -378, 10, 2.7], [2587, -344, 10, 2.6], [2605, -340, 3, 5]]) {
    ctx.fillStyle = '#c5bca9';
    ctx.fillRect(x, z, w, d);
    ctx.fillStyle = '#73805b';
    ctx.fillRect(x + .45, z + .45, w - .9, d - .9);
  }
  ctx.restore();
}
