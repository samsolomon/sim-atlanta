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
  fill(ctx, [[2529, -400], [2552, -399], [2554, -385], [2574, -379], [2578, -369],
    [2553, -368], [2530, -359], [2518, -355], [2519, -370], [2525, -372]], '#c6bcaa');
  fill(ctx, [[2518, -368], [2529, -368], [2528, -356], [2517, -356]], '#cfbca5');
  fill(ctx, [[2530, -399], [2549, -399], [2549, -396], [2531, -396]], '#777f57');
  fill(ctx, [[2555, -384], [2569, -383], [2573, -380], [2557, -381]], '#796d57');
  fill(ctx, [[2557, -383.7], [2568, -382.9], [2570, -381.4], [2558, -382]], '#637653');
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
