import { Line, type P2 } from '../../src/vignette/geom';
import type { Median } from './median';

export function medianFixture(kind: 'straight' | 'curved' | 'skew'): Median {
  const points: P2[] = Array.from({ length: 61 }, (_, i) => {
    const x = 10 * (i - 30);
    return [x, kind === 'curved' ? x * x / 2400 : 0];
  });
  const axis = new Line(points);
  // Line.offset appends its endpoint after sampling. An exact multiple
  // of the step would leave a zero final tangent and collapse the gauge.
  const track = (offset: number) => {
    const line = axis.offset(offset);
    const n = line.cum.length;
    return line.cum[n - 2] === line.length ? new Line(line.pts.slice(0, -1)) : line;
  };
  const skew = kind === 'skew' ? 36 : 0;
  return {
    tracks: [track(-2.4), track(2.4)],
    bridge: new Line(points.slice(22, 39)),
    roads: [{ axis: new Line([[-skew, -40], [skew, 40]]), halfWidth: 6, top: 0.8 }],
    ground: () => 0,
  };
}
