"""GA 13 from the City seam to Sidney Marcus. Surveyed axes in driving order, heights in metres NAVD88."""
import csv
import gzip
import json
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point, Polygon

from ga13 import directions
from i85_plain import LANE, SHOULDER, TREAD, UNDER, TOP, SIDE, COLUMN, SQUARES, mark, square

HERE = Path(__file__).resolve().parent
BRIDGES = {'nb': '96027122', 'sb': '96024371'}
CLIMB = 55
BORDER = 3000  # between 0/41/30 and 0/42/30


class Crossing:
    """The mapped bridge and the last part of each approach, including the lane change at the north end."""
    def __init__(self, run):
        self.run = run
        axes = json.loads((HERE/'axes.json').read_text())
        ways = directions(axes)[run]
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
        # Measured way boundaries, with estimated taper lengths. Preserve the original
        # Lindbergh approaches between lo and hi.
        if s < self.lo or s > self.hi:
            if self.run == 'nb':
                return np.interp(s, [205, 235, 740, 790, 1361, 1415, 1465, 1520, 1560],
                                 [3, 2, 2, 3, 2, 2, 3, 3, 4])
            return np.interp(s, [402, 568, 1005, 1055, 1640, 1680], [2, 1, 1, 2, 2, 3])

        return np.interp(s, [self.lo, self.start, self.end, self.hi],
                         [self.before, self.width, self.width, self.after])

    def at(self, s, side=0, extra=0, up=TREAD):
        """Scene x,y,z with absolute height. Left is always the median in driving order."""
        p = np.array(self.axis.interpolate(s).coords[0])
        ahead, behind = (np.array(self.axis.interpolate(max(0, s+d)).coords[0]) for d in (6, -6))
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


# Along-road stations in metres. Keep short chords around bends and changes of grade.
# The only skew rows outside Lindbergh are on the square boundaries.
SOUTH = {
    'nb': [140, 205, 235, 315, 380, 440, 495, 550, 600, 650, 700, 740, 790,
           865, 950, 1010, 1075],
    'sb': [1600, 1540, 1470, 1400, 1340, 1280, 1220, 1160, 1100, 1055, 1005,
           945, 870, 790, 730, 690],
}
NORTH = {'nb': [1415, 1465, 1520, 1560, 1630, 1690], 'sb': [322, 250, 185, 110, 55]}


def extensions(line, short=False):
    """Yield panels as (x, y, z, station, mark side) corners. Zero is a clipped centre."""
    run = line.run

    def vertex(s, side):
        return (*line.at(s, side), s, side)

    def row(s):
        return [vertex(s, side) for side in (-1, 1)]

    def edge(x, y, z, side):
        return (x, y, z, line.axis.project(Point(x, z)), side)

    # Bisect the overlapping median shoulders at the two cuts, then follow High. The protected City ground reaches
    # 259.00 m here. Leave at least two 25 mm packet steps above it.
    if run == 'nb':
        left = edge(2187.35, 259.1, -6500, -1)
        centre = edge(2200, 259.05, -6500, 0)
        right = edge(2213.325, 258.95, -6500, 1)
        cut = edge(2200, 259, -6507.45, -1)
        yield [left, cut, centre]
        prev = [cut, centre, right]
    else:
        prev = [edge(2187.35, 259.1, -6500, -1), edge(2160.7, 259.175, -6500, 1)]
        split = [edge(2200, 259, -6507.45, -1), edge(2200, 258.875, -6522.7, 1)]
        yield prev + split[::-1]
        prev = split
    for s in SOUTH[run]:
        end = row(s)
        yield prev + end[::-1]
        if short:
            return
        prev = end

    def border(side):
        a, b = sorted((SOUTH[run][-1], line.lo if run == 'nb' else line.hi))
        for _ in range(24):
            m = (a+b)/2
            if (line.at(m, side)[2] > -7300) == (run == 'nb'):
                a = m
            else:
                b = m
        return vertex((a+b)/2, side)

    split = [border(side) for side in (-1, 1)]
    yield prev + split[::-1]
    yield split + row(line.lo if run == 'nb' else line.hi)[::-1]
    prev = row(line.hi if run == 'nb' else line.lo)
    for s in [*NORTH[run], line.axis.length if run == 'nb' else 0]:
        end = row(s)
        yield prev + end[::-1]
        prev = end


# Overture 2026-11-18.0 Buford-Spring Connector features in driving order.
# Match only these centre lines. Cross streets and the continuation onto Buford
# Highway must keep their paint, even inside a GA 13 removal polygon.
FEATURES = {
    'nb': ('7a1fe1da-c222-496c-87cb-0d3371aa6655', '86f6649a-5d27-430b-991b-0ad22b37c4e2',
           '90216c64-d7c0-4a6a-a8d5-1b1856ddd468'),
    'sb': ('3b578376-9de6-4406-969d-947cb013d340', 'd8118fba-4328-44cb-b938-08e4f3fbb420',
           'c46423db-ddb0-4aa2-be36-542527ab309a', 'd22b6bb0-1a46-41f1-b163-0604b20a9f3d'),
}


def paint_masks():
    """Allow for rounding between OSM and Overture, including both end caps."""
    for run, features in FEATURES.items():
        axis = Crossing(run).axis.simplify(.5)
        ring = axis.buffer(3, cap_style=3, join_style=2).exterior.coords
        for feature in features:
            yield dict(feature=feature, ring=np.round(ring, 3).tolist())


def build(short=False):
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
        for i in range(1, len(p)-1):
            part['idx'].extend((at, at+i, at+i+1))

    for run in BRIDGES:
        line = Crossing(run)
        for panel in extensions(line, short):
            first = 12*np.floor(min(p[3] for p in panel)/12)
            colours = []
            for x, y, z, s, side in panel:
                dash = round(2*(s-first))
                colours.append(mark(line.lanes(s), side < 0, dash) if side else (23, 18, dash))
            top = [p[:3] for p in panel]
            face(top, colours, [0, 1, 0])
            clean.append(np.round(Polygon([(x, z) for x, _, z in top]).buffer(
                1, join_style=2).exterior.coords, 2).tolist())
        if short:
            continue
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
    return dict(squares=squares, clean=clean, cleanByWay=[] if short else list(paint_masks()))


if __name__ == '__main__':
    packet = build()
    count = sum(len(p['idx'])//3 for p in packet['squares'].values())
    if count > 248:
        raise ValueError(f'{count} triangles exceeds the 248 triangle study bound')
    encoded = gzip.compress(json.dumps(packet, separators=(',', ':')).encode(), mtime=0)
    (HERE/'ga13-plain.json.gz').write_bytes(encoded)
    print(count, 'triangles,', len(encoded), 'gzip bytes')
