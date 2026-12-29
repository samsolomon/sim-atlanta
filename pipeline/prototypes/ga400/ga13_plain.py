"""GA 13 over Lindbergh Drive. Surveyed axes in driving order, heights in metres NAVD88."""
import csv
import gzip
import json
from pathlib import Path

import numpy as np
from shapely.geometry import LineString

from i85 import chains
from i85_plain import LANE, SHOULDER, TREAD, UNDER, TOP, SIDE, COLUMN, SQUARES, mark, square

HERE = Path(__file__).resolve().parent
BRIDGES = {'nb': '96027122', 'sb': '96024371'}
CLIMB = 55
BORDER = 3000  # between 0/41/30 and 0/42/30


class Crossing:
    """The mapped bridge and the last part of each approach, including the lane change at the north end."""
    def __init__(self, run):
        axes = json.loads((HERE/'axes.json').read_text())
        ways = chains(axes, 'GA 13')[run]
        with (HERE/'ga13.csv').open() as f:
            self.s, self.y = np.array([(float(r['s']), float(r['tread'])) for r in csv.DictReader(f)
                                       if r['run'] == run]).T
        self.axis = LineString([p for k in ways for p in axes[k]['pts']])
        i = ways.index(BRIDGES[run])
        self.start = sum(LineString(axes[k]['pts']).length for k in ways[:i])
        self.end = self.start + LineString(axes[ways[i]]['pts']).length
        self.before, self.width, self.after = [int(axes[k]['tags']['lanes']) for k in ways[i-1:i+2]]
        self.lo, self.hi = self.start-CLIMB, self.end+CLIMB

    def lanes(self, s):
        return np.interp(s, [self.lo, self.start, self.end, self.hi],
                         [self.before, self.width, self.width, self.after])

    def at(self, s, side=0, extra=0, up=TREAD):
        """Scene x,y,z with absolute height. Left is always the median in driving order."""
        p = np.array(self.axis.interpolate(s).coords[0])
        ahead, behind = (np.array(self.axis.interpolate(s+d).coords[0]) for d in (6, -6))
        tangent = ahead-behind
        offset = side*(self.lanes(s)*LANE/2+SHOULDER+extra)
        x, z = p + offset*np.array([-tangent[1], tangent[0]])/np.linalg.norm(tangent)
        return np.array([x, np.interp(s, self.s, self.y)+up, z])

    def edge_crossing(self, side):
        """Clip each side at the square edge before encoding the median bit."""
        a, b = self.lo, self.hi
        west = self.at(a, side)[0] < BORDER
        if (self.at(b, side)[0] < BORDER) == west:
            raise ValueError('Approach no longer straddles the square boundary')
        for _ in range(24):
            m = (a+b)/2
            if (self.at(m, side)[0] < BORDER) == west:
                a = m
            else:
                b = m
        return (a+b)/2

    def rows(self):
        border = tuple(self.edge_crossing(side) for side in (-1, 1))
        stations = [self.lo, self.start, (self.start+self.end)/2, self.end, self.hi]
        return sorted([border]+[(s, s) for s in stations if s < min(border)-2 or s > max(border)+2], key=sum)

    def supports(self):
        """Estimated rectangular posts parallel to Lindbergh. Straddle each carriageway and use its protected median."""
        # Interpolate the station at each bent separately for each column. A square bent across GA 13
        # would put the outer columns in Lindbergh's lanes on this skew crossing.
        for z in (-7410, -7424.5, -7440):
            for offset in ([-4, 4] if self.width == 3 else [0]):
                def point(s):
                    half = self.lanes(s)*LANE/2+SHOULDER
                    return self.at(s, offset/half, up=UNDER)

                a, b = self.start, self.end
                for _ in range(20):
                    m = (a+b)/2
                    if (point(m)[2] > z) == (point(a)[2] > z):
                        a = m
                    else:
                        b = m
                x, y, actual = point((a+b)/2)
                if abs(actual-z) > .05:
                    raise ValueError('Column outside bridge')
                yield x, y, z


def build():
    """Build the plain packet. Each panel starts at the preceding 12 m dash cycle."""
    squares, clean = {}, []

    def face(points, colours, outward):
        p = np.array(points)
        n = np.cross(p[1]-p[0], p[2]-p[0])
        if n@outward < 0:
            p, colours, n = p[::-1], colours[::-1], -n
        key = square(*p.mean(0)[[0, 2]])
        x, z = SQUARES[key]
        part = squares.setdefault(key, dict(v=[], idx=[]))
        at = len(part['v'])//9
        normal = np.rint(127*n/np.linalg.norm(n)).astype(int).tolist()
        for q, colour in zip(p, colours):
            pos = np.rint(40*(q-[x-300, 223.8, z-300])).astype(int).tolist()
            part['v'].extend([*pos, *normal, *colour])
        part['idx'].extend(at+i for i in (0, 1, 2, 0, 2, 3))

    for run in BRIDGES:
        line = Crossing(run)
        rows = line.rows()
        for a, b in zip(rows, rows[1:]):
            corners = [(a[0], -1), (b[0], -1), (b[1], 1), (a[1], 1)]
            top = [line.at(s, side) for s, side in corners]
            first = 12*np.floor(min(a)/12)
            face(top, [mark(line.lanes(s), side < 0, round(2*(s-first))) for s, side in corners], [0, 1, 0])
            bottom = [line.at(s, side, up=UNDER) for s, side in corners]
            face(bottom, [COLUMN]*4, [0, -1, 0])
            for i, j in ((0, 1), (3, 2)):
                # End the rail flush with the tread on the approaches.
                rim = []
                for k in (j, i):
                    s, side = corners[k]
                    height = 0 if s in (line.lo, line.hi) else TOP-TREAD
                    q = top[k].copy()
                    q[1] += height
                    rim.append(q)
                face([bottom[i], bottom[j], *rim], [SIDE]*4, top[i]-line.at(corners[i][0]))
        # The approach ends meet ground paint. Its removal polygon follows the same straight panels.
        clean.append(np.round([line.at(row[k], side, 2)[[0, 2]]
                               for k, side in enumerate((-1, 1)) for row in rows[::-side]], 2).tolist())
        for x, y, z in line.supports():
            # Both carriageways are at 248.5–248.7 m in the crossing register. Embed the foot below them.
            ring = np.array([[x+u, 247.5, z+v] for u, v in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))])
            for a, b in zip(ring, np.roll(ring, -1, axis=0)):
                lift = [0, y+.15-a[1], 0]
                face([a, b, b+lift, a+lift], [COLUMN]*4, (a+b)/2-[x, a[1], z])
    return dict(squares=squares, clean=clean)


if __name__ == '__main__':
    packet = build()
    count = sum(len(p['idx'])//3 for p in packet['squares'].values())
    if count > 250:
        raise ValueError(f'{count} triangles exceeds the 250 triangle allowance')
    encoded = gzip.compress(json.dumps(packet, separators=(',', ':')).encode(), mtime=0)
    (HERE/'ga13-plain.json.gz').write_bytes(encoded)
    print(count, 'triangles,', len(encoded), 'gzip bytes')
