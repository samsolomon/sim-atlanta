// Hand-drawn pen strokes for the physical Five Points sign. Points are in metres from
// the middle of the disc, with a half-width at each point. See the brand exclusion in LICENSE.
type PenPoint = readonly [x: number, y: number, halfWidth: number];

const capitalC: readonly PenPoint[] = [
  [1.20, 0.86, 0.045], [1.36, 1.18, 0.064], [1.20, 1.37, 0.070],
  [0.89, 1.32, 0.10], [0.47, 1.05, 0.16], [0.06, 0.62, 0.20],
  [-0.21, 0.12, 0.23], [-0.30, -0.36, 0.21], [-0.17, -0.70, 0.17],
  [0.14, -0.84, 0.13], [0.53, -0.81, 0.075], [0.91, -0.59, 0.048],
  [1.21, -0.28, 0.027],
];
const oval: readonly PenPoint[] = [
  [0.56, 0.30, 0.06], [0.37, 0.34, 0.075], [0.13, 0.15, 0.12],
  [-0.06, -0.16, 0.15], [-0.06, -0.43, 0.12], [0.10, -0.55, 0.10],
  [0.33, -0.48, 0.065], [0.56, -0.25, 0.052], [0.67, 0.03, 0.064],
  [0.62, 0.25, 0.05], [0.50, 0.26, 0.047], [0.49, 0.10, 0.047],
  [0.64, 0.01, 0.045], [0.86, 0.10, 0.026],
];
const littleC: readonly PenPoint[] = [
  [0.57, 0.05, 0.082], [0.65, 0.26, 0.07], [0.52, 0.35, 0.055],
  [0.29, 0.25, 0.083], [0.04, -0.02, 0.14], [-0.07, -0.33, 0.14],
  [0.03, -0.52, 0.095], [0.29, -0.52, 0.065], [0.55, -0.35, 0.04],
  [0.80, -0.08, 0.024],
];
const aStem: readonly PenPoint[] = [
  [0.78, 0.34, 0.12], [0.58, 0.00, 0.13], [0.43, -0.34, 0.13],
  [0.47, -0.51, 0.096], [0.66, -0.46, 0.059], [0.87, -0.25, 0.032],
];

export function drawOlympiaLettering(quad: (a: number[], b: number[], c: number[], d: number[]) => void) {
  // Join tapered ribbons using the tangent across each point.
  const stroke = (points: readonly PenPoint[], left = 0) => {
    const edges = points.map(([x, y, width], i) => {
      const [px, py] = points[Math.max(0, i - 1)];
      const [nx, ny] = points[Math.min(points.length - 1, i + 1)];
      const scale = width / Math.hypot(nx - px, ny - py);
      const dx = (ny - py) * scale, dy = (nx - px) * scale;
      return [[left + x - dx, y + dy], [left + x + dx, y - dy]];
    });
    for (let i = 1; i < edges.length; i++) {
      const [a, b] = edges[i - 1], [d, c] = edges[i];
      quad(a, b, c, d);
    }
  };

  stroke(capitalC, -3.82);
  stroke(oval, -2.65);
  stroke(littleC, -1.90);
  stroke(oval.slice(0, 9), -1.22);
  stroke(aStem, -1.22);
  stroke([[-0.40, 0.23, 0.074], [-0.12, 0.28, 0.068]]);
  stroke(capitalC, 0.20);
  stroke(oval, 1.35);
  stroke([
    [0.02, -0.22, 0.037], [0.49, 0.22, 0.038], [0.82, 0.67, 0.045],
    [1.01, 1.12, 0.057], [0.93, 1.25, 0.06], [0.71, 1.10, 0.085],
    [0.43, 0.72, 0.112], [0.10, 0.12, 0.13], [-0.06, -0.32, 0.13],
    [0.00, -0.53, 0.091], [0.26, -0.49, 0.065], [0.52, -0.39, 0.045], [0.79, -0.27, 0.026],
  ], 2.11);
  stroke(oval.slice(0, 9), 2.97);
  stroke(aStem, 2.97);
  stroke([[-3.90, -0.79, 0.022], [-3.42, -1.10, 0.09], [-2.69, -1.15, 0.112],
    [-1.70, -0.89, 0.076], [-0.88, -0.73, 0.062], [-0.29, -0.84, 0.118]]);
  stroke([[1.22, 1.25, 0.025], [1.73, 1.42, 0.063], [2.19, 1.34, 0.085],
    [2.84, 1.10, 0.097], [3.38, 1.16, 0.071], [3.82, 1.47, 0.021]]);
}
