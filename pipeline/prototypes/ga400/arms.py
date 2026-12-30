"""The streets on either side of the Lenox Road and Peachtree Road decks, and the open beams beside the Lenox Road deck.

    python arms.py SURVEY      reads the survey archive once and writes arms.json: mapped lines and street levels

mainline_pack.py adds faces(). Every street lies on one sheet of LATTICE metre triangles fitted to the bare ground, so
roads, islands, kerbs and paint share its folds. ground.py keeps the terrain below it.
"""
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely as sh
from shapely.geometry import LineString, Point, Polygon, box

import decks

HERE = Path(__file__).parent
LATTICE = 12         # metres, near a deck. Four such cells make one further out
NEAR = 9             # how far from a deck the small cells reach
EASE = 28            # metres a lane takes to move over where a road splits or widens
SIDE = .5            # road beyond the outer lane line
WALKWAY = 2.4        # a sidewalk's width, estimated
BASE = 323.8          # City's zero, from which the pack counts
DROP = .02           # a street's surface lies this far below the kit's tread, but level with the deck where they meet
SETTLE = 4           # over this many metres a street slopes to meet the deck
UNDER = .6           # how far a street runs in under a deck's edge
CLOSE = {'Lenox Road over GA 400': 13, 'Peachtree Road over GA 400': 9}      # ground up to twice this wide between streets is an island
OVER = .04
SMALL = 26            # square metres. Smaller islands are left as road
RIM = .35            # the pale kerb along a street's right side, drawn flat
STOP = .6            # a stop line's width
FOLD = .03          # how far a painted line may leave the sheet's folds
AREAS = {'Lenox Road over GA 400': [(1893, -10960), (1893, -10800), (2010, -10812), (2150, -10812), (2150, -10970), (1960, -10970)],
         'Peachtree Road over GA 400': [(2150, -10510), (2325, -10510), (2325, -10302), (2150, -10302)]}
# Drawn as ramps of GA 400 by mainline.py. The streets start where these end; 187141950 changes over at the area's edge.
RAMPS = {'678209709', '885011445', '963910198', '963910199', '29346974'}
CHANGES = {'187141950'}
LEAVE = 30           # over this many metres each street narrows to the blurred paint that carries on from it
PAINTED = {'Lenox Road over GA 400': 10}      # its width: WIDTH in tile_surface.py less the blur. Peachtree Road's is as wide as the street

# The open beams over GA 400 beside the Lenox Road deck. Stations along median.csv of the first and last beam, how many,
# and the inner end's offset there: counted and measured on the USGS NAIP aerial. Levels are lidar returns.
ROW, UNDERCUT = 3.5, 6           # metres between the rows of ground.py's cuts, and how far they reach in under a deck
BEAMS = [('nb', 2573, 2621.7, 22, 7.9, 7.3), ('nb', 2669, 2729.3, 27, 5.4, 5.1), ('sb', 2594.5, 2616.5, 11, -8.0, -8.1), ('sb', 2664, 2697.7, 15, -8.2, -8.3)]
BEAM = (148, 141, 124)           # the kit's concrete, one step off in red: road-indices.mjs leaves these out of the far road
THICK, TALL = .45, .95           # a beam's width and depth. The returns lie in two layers 0.9 m apart
POST, POSTS = .8, 24             # its inner girder's columns, estimated: width, and most metres between two


# Where a street leaves the drawn area it comes down to the ground and takes on the look of the ground paint that carries
# on from it. Each end: the axis its edge lies across (0 is x, 1 is z), the edge, the way in, where along the edge its two
# roadways lie, how far each tread stands above the ground just outside (measured), and the level there.
ENDS = [(0, 1893, 1, (-10862, -10839), (.37, .48), 294.3), (0, 2150, -1, (-10950, -10927), (.31, .33), 291.8),
        (1, -10302, -1, (2151, 2167), (.30, .31), 304.3), (1, -10510, 1, (2300, 2319), (.31, .34), 301.6)]
DOWN, CLEAR, ASIDE, INTO = 20, .06, 40, 60      # over this many metres its height, lines and asphalt all change, to this far above
# the ground. This far beside the roadways and into the area a face is still the end's. At the eastern Lenox approach carry lines along the narrowing road.
SOFT = (28, 29, 34)                   # #5d5f66, the painted streets in tile_paving.py, as the packs hold a colour


def blend(c):
    """Whether a colour is asphalt on its way to SOFT. Used within DOWN of an edge and nowhere else; strip_road.py and
    road-indices.mjs keep the same."""
    c = np.asarray(c)
    r, g, b = (c[..., k].astype(int) for k in range(3))
    return (c != decks.ROAD).any(-1) & (r >= 23) & (r <= SOFT[0]) & (g-r >= 1) & (g-r <= 2) & (b-g >= 4) & (b-g <= 5)


def grey(c):
    """A line's colour, one step greyer where it would pass for that asphalt."""
    c = np.array(c)
    c[..., 2] = np.where(blend(c), c[..., 1]+3, c[..., 2])
    return c


def end_at(q):
    """The street end a face lies near, in City's heights, or None."""
    m = q.mean(0)
    for e in ENDS:
        axis, edge, way, along, _, level = e
        d, o = (m[[0, 2]][axis]-edge)*way, m[[2, 0]][axis]
        if -2 < d < INTO and along[0]-ASIDE < o < along[1]+ASIDE and abs(m[1]+BASE-level) < 2.5:
            return e


def inward(e, p):
    """Metres into the drawn area from its edge."""
    return np.maximum((p[:, [0, 2]][:, e[0]]-e[1])*e[2], 0)


def slit(t, s):
    """A triangle or convex ribbon cut where s is 0."""
    s = np.where(abs(s) < .05, 0, s)        # a corner beside the cut is on it, or a neighbour that is not cut leaves a hair of a gap
    if (s > -.05).all() or (s < .05).all():
        return [t]
    out = []
    for side in (1, -1):
        ring = []
        for i in range(len(t)):
            j = (i+1) % len(t)
            if s[i]*side >= 0:
                ring.append(t[i])
            if s[i]*s[j] < 0:
                a, b = (i, j) if s[i] < s[j] else (j, i)        # the same way round for both sides
                ring.append(t[a]+(t[b]-t[a])*s[a]/(s[a]-s[b]))
        out += [np.array([ring[0], ring[k], ring[k+1]]) for k in range(1, len(ring)-1)]
    return out


def lowered(e, x, z, over=0):
    """How far down a point comes near an edge, `over` metres more for what stands on the road."""
    p = np.array([[x, 0, z]])
    return float((np.clip(1-inward(e, p)/DOWN, 0, 1)*(np.interp((z, x)[e[0]], e[3], e[4])-CLEAR+over))[0])


def run_out(faces):
    """Brings each street down to the ground before the edge. Heights go by place alone, so no gap opens."""
    out = []
    for q, col in faces:
        e = end_at(q)
        if e is None:
            out.append((q, col))
            continue
        flat = lambda t: abs(np.cross(t[1]-t[0], t[2]-t[0])[1]) > .8*np.linalg.norm(np.cross(t[1]-t[0], t[2]-t[0]))
        # Cut a narrow paint ribbon before triangulating it. Cutting the diagonal too
        # adds two triangles to the same stripe and consumes the near-square budget.
        ribbon = tuple(col) in (decks.WHITE, decks.YELLOW) or tuple(col) == decks.CONCRETE and flat(q)
        some = [q] if len(q) == 3 or ribbon else [q[[0, 1, 2]], q[[0, 2, 3]]]
        # A short dash can follow the fold in one piece when the largest possible
        # interpolation error at the break is below a single 2.5 cm packet step.
        d = inward(e, q)-DOWN
        a, b = max(0, -d.min()), max(0, d.max())
        if not ribbon or a*b*(max(e[4])-CLEAR) > .025*DOWN*(a+b):
            some = [p for t in some for p in slit(t, inward(e, t)-DOWN)]
        for t in some:
            t = t.copy()
            near = np.clip(1-inward(e, t)/DOWN, 0, 1)
            lip = np.interp(t[:, [2, 0]][:, e[0]], e[3], e[4])
            # A sidewalk and the top of its kerb come down on the road as well.
            over = np.ones(len(t)) if tuple(col) == decks.WALK else (t[:, 1] > t[:, 1].mean()) if tuple(col) == decks.CONCRETE and not flat(t) else np.zeros(len(t))
            t[:, 1] -= near*(lip-CLEAR+over*decks.KERB)
            out.append((t, col))
    return out


def tones(p, col, up):
    """Colours of a face's corners: near an edge the road turns into its paint, and its lines and kerbs into the road."""
    plain = np.tile(col, (len(p), 1))
    if not up or tuple(col) not in (decks.ROAD, decks.WHITE, decks.YELLOW, decks.CONCRETE) or (e := end_at(p)) is None:
        return plain
    eye = lambda a, b, t: np.rint(((1-t)*(np.array(a)/255)**(1/2.2)+t*(np.array(b)/255)**(1/2.2))**2.2*255).astype(int)
    d = inward(e, p)[:, None]
    road = eye(SOFT, decks.ROAD, np.clip(d/DOWN, 0, 1))
    if tuple(col) == decks.ROAD:
        return road
    t = np.clip(d/DOWN, 0, 1)
    return grey(eye(road, plain, t*t*(3-2*t)))


def right(way):
    return np.c_[-way[:, 1], way[:, 0]]


class Streets:
    """The mapped streets beyond one deck."""
    def __init__(self, name, data, deck):
        self.deck, self.data = deck, data
        self.area = Polygon(AREAS[name])
        self.big = {}
        self.nodes = {tuple(map(int, k.split(','))): v for k, v in data['levels'].items()}
        at = defaultdict(lambda: ([], []))
        node = lambda p: (round(p[0], 1), round(p[1], 1))
        for k, w in data['ways'].items():
            at[node(w['pts'][0])][1].append(k)
            at[node(w['pts'][-1])][0].append(k)
        self.lanes, self.turns = {}, set()
        for k, w in data['ways'].items():
            if k in RAMPS:
                continue
            line = LineString(w['pts'])
            s = np.unique(np.r_[np.arange(0, line.length, 8), line.length, *[line.project(Point(g.coords[0])) for g in sh.get_parts(line & self.area.exterior) if not g.is_empty], [line.project(Point(p)) for p in w['pts']]])
            p = np.array([line.interpolate(v).coords[0] for v in s])
            t = np.gradient(p, s, axis=0)
            t /= np.hypot(*t.T)[:, None]
            half, off = np.full(len(s), w['lanes']/2), np.zeros(len(s))
            for end, along in ((0, s), (1, line.length-s)):
                into, out = at[node(w['pts'][-end])]
                mine, other = (out, into) if end == 0 else (into, out)
                ease = np.clip(1-along/min(EASE, line.length), 0, 1)
                ease = ease*ease*(3-2*ease)
                if len(mine) > 1 and other:
                    # The road splits or joins here: each branch starts on its own side of it.
                    whole = max(data['ways'][o]['lanes'] for o in other)
                    side = [self.turn(data['ways'][m]['pts'], end) for m in mine]
                    mid = (min(side)+max(side))/2
                    here = side[mine.index(k)]
                    off += ease*(whole-w['lanes'])/2*(1 if here > mid else -1)
                elif len(mine) == 1 and not other and (side := self.beside(k, end)):
                    # A turn lane that opens part way along a wider road starts in the lane on that side of it.
                    off += ease*side
                    if side < 0:
                        self.turns.add(k)
                elif len(mine) == 1 and len(other) == 1 and data['ways'][other[0]]['lanes'] < w['lanes']:
                    half -= ease*(w['lanes']-data['ways'][other[0]]['lanes'])/2
            self.lanes[k] = p+right(t)*off[:, None]*decks.LANE, right(t), half*decks.LANE, w['lanes'], s
        # Under the deck, the slope beside it, and the rest: each is laid by itself.
        beside = deck.shape.buffer(SETTLE, join_style='mitre')
        self.bands = [deck.shape.buffer(OVER, join_style='mitre'), beside-deck.shape, sh.box(*deck.shape.buffer(500).bounds)-beside]
        self.ends, leaving = {}, []
        for k, (p, n, half, _, s) in self.lanes.items():
            line = LineString(p)
            out = [line.project(Point(g.coords[0])) for g in sh.get_parts(line & self.area.exterior) if not g.is_empty]
            if not out or name not in PAINTED or k in CHANGES or k == '215904111':
                continue
            at = out[0]
            left = np.abs(s-at)
            t = np.clip(1-left/LEAVE, 0, 1)
            self.ends[k] = half+SIDE+(PAINTED[name]/2-half-SIDE)*t*t*(3-2*t)
            leaving.append(sh.ops.substring(line, max(0, at-LEAVE), min(line.length, at+LEAVE)).buffer(half.max()+4, cap_style='flat'))
        self.leaving = sh.union_all(leaving)
        room = self.area-deck.shape.buffer(-UNDER)
        self.solid = {k: self.strip(k, SIDE) & room for k in self.lanes}
        self.ramps = sh.union_all([LineString(w['pts']).buffer(w['lanes']*decks.LANE/2+1, cap_style='flat') for k, w in data['ways'].items() if k in RAMPS])
        road = sh.union_all(list(self.solid.values()))
        every = sh.union_all([road, self.ramps, deck.shape]).buffer(.05)
        closed = every.buffer(CLOSE[name], join_style='mitre').buffer(-CLOSE[name], join_style='mitre')
        cut = decks.load_cut()
        self.islands = [p.simplify(.4) for q in sh.get_parts(closed-every-cut-self.leaving) for p in sh.get_parts(q.buffer(-.5, join_style='mitre'))
                        if p.geom_type == 'Polygon' and p.area > SMALL]
        # A narrow gap between two lanes is road.
        self.road = (sh.union_all([road, *[p for p in sh.get_parts(closed-every-cut-self.leaving) if p.area > .3]]) & room)-self.ramps
        # Two ways that meet at an angle leave a wedge between their square ends.
        self.road = self.road.buffer(.4, join_style='mitre').buffer(-.38, join_style='mitre').simplify(.55)-(cut-deck.shape)
        # Filler that touches neither the deck nor a street is a loose scrap.
        self.road = sh.union_all([p for p in sh.get_parts(self.road) if p.area > (2 if p.distance(deck.shape) < .1 else 100)])
        self.walks = [p for line in data['walks'] for p in sh.get_parts((LineString(line).simplify(.4).buffer(WALKWAY/2, cap_style='flat', join_style='mitre') & self.area)-self.road-deck.shape-self.ramps-cut)
                      if p.geom_type == 'Polygon' and p.area > 4 and p.distance(self.road) < 4]

    def beside(self, k, end):
        """How many lanes from the middle of a passing road this lane opens, right of it positive, or 0."""
        pts = self.data['ways'][k]['pts']
        p = Point(pts[-end])
        for o, w in self.data['ways'].items():
            line = LineString(w['pts'])
            if o != k and o not in RAMPS and line.distance(p) < .3 and .5 < line.project(p) < line.length-.5:
                s = line.project(p)
                along = [line.interpolate(min(max(v, 0), line.length)).coords[0] for v in ((s, s+20) if end == 0 else (s, s-20))]
                lean = self.turn(pts, end)-self.turn(along if end == 0 else along[::-1], end)
                return math.copysign((w['lanes']-self.data['ways'][k]['lanes'])/2, math.remainder(lean, 2*math.pi))
        return 0

    @staticmethod
    def turn(pts, end):
        """How far right a branch leans 20 m from where it leaves the others."""
        line = LineString(pts if end == 0 else pts[::-1])
        a, b = np.array(line.interpolate(0).coords[0]), np.array(line.interpolate(min(20, line.length)).coords[0])
        angle = math.atan2(*(b-a)[::-1])
        return angle if end == 0 else -angle

    def edge(self, k, across):
        p, n, half, *_ = self.lanes[k]
        return p+n*(half*across)[:, None] if np.ndim(across) == 0 else p+n*across[:, None]

    def strip(self, k, more):
        p, n, half, *_ = self.lanes[k]
        wide = self.ends[k]+more-SIDE if k in self.ends else half+more
        return Polygon(np.r_[p+n*wide[:, None], (p-n*wide[:, None])[::-1]]).buffer(0)

    def cover(self):
        """Everything drawn here, from above."""
        return sh.union_all([self.road, *self.islands, *self.walks])

    # The sheet: square cells, each cut along the same diagonal.
    def level(self, q):
        return self.settle(np.atleast_2d(q), self.sheet(q))

    def settle(self, q, y, under=False):
        """Levels on the sheet, sloped to the deck beside it. Under the deck a street lies flat, just below it."""
        if under:
            return self.deck.level(*q.T)-.03
        near = np.clip(1-sh.distance(self.deck.shape, sh.points(q))/SETTLE, 0, 1)
        return y+near*(self.deck.level(*q.T)+self.rounding(q)+DROP-y)

    def rounding(self, q):
        """How far the pack's 2.5 cm steps move the deck's edge beside a point: it rounds the corners only."""
        ring = self.deck.shape.exterior
        c = np.array(ring.coords)
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
        y = self.deck.level(*c.T)+decks.LIFT
        return np.interp(sh.line_locate_point(ring, sh.points(q)), s, np.round((y-BASE)*40)/40+BASE-y)

    def sheet(self, q):
        q = np.atleast_2d(q)/LATTICE
        c = np.floor(q).astype(int)
        f = q-c
        h = lambda i, j: np.array([self.nodes[a+i, b+j] for a, b in c.tolist()])
        low = f[:, 0] >= f[:, 1]
        return np.where(low, h(0, 0)+f[:, 0]*(h(1, 0)-h(0, 0))+f[:, 1]*(h(1, 1)-h(1, 0)),
                        h(0, 0)+f[:, 1]*(h(0, 1)-h(0, 0))+f[:, 0]*(h(1, 1)-h(0, 1)))

    def coarse(self, a, b):
        """Whether the big cell a, b (two small cells each way) is one pair of flat triangles."""
        if (a, b) not in self.big:
            size = 2*LATTICE
            self.big[a, b] = box(a*size, b*size, (a+1)*size, (b+1)*size).distance(self.deck.shape) > NEAR
        return self.big[a, b]

    def cells(self, shape):
        """The sheet's triangles that a shape touches."""
        x0, z0, x1, z1 = shape.bounds
        size = 2*LATTICE
        for a in range(math.floor(x0/size), math.floor(x1/size)+1):
            for b in range(math.floor(z0/size), math.floor(z1/size)+1):
                if self.coarse(a, b):
                    mid = lambda p, q, i, j: [((p[0]+q[0])/2, (p[1]+q[1])/2)] if not self.coarse(a+i, b+j) else []
                    c = [(2*(a+u), 2*(b+v)) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))]
                    # A corner halfway along an edge that small cells share, so no gap opens there.
                    yield from (Polygon(np.array(t)*LATTICE) for t in (
                        [c[0], *mid(c[0], c[1], 0, -1), c[1], *mid(c[1], c[2], 1, 0), c[2]],
                        [c[0], c[2], *mid(c[2], c[3], 0, 1), c[3], *mid(c[3], c[0], -1, 0)]))
                    continue
                for i, j in ((2*a, 2*b), (2*a+1, 2*b), (2*a, 2*b+1), (2*a+1, 2*b+1)):
                    p, q, r, t = (np.array([i+u, j+v])*LATTICE for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)))
                    yield Polygon((p, q, r))
                    yield Polygon((p, r, t))

    def halves(self, i, j):
        """The two big-cell corners a small corner lies halfway between, if it has to lie flat between them."""
        if i % 2 == 0 and j % 2 == 0:
            return None
        a, b = i//2, j//2
        beside = [(a, b)]+([(a, b-1)] if j % 2 == 0 else [])+([(a-1, b)] if i % 2 == 0 else [])
        if any(self.coarse(*c) for c in beside):
            return (i-i % 2, j-j % 2), (i+i % 2, j+j % 2)

    def lay(self, shape, lift):
        """Triangles of a flat shape on the sheet, facing up."""
        for t in self.cells(shape):
            # A little over its edges: pieces that only touch leave pinholes, which the ink draws as dots.
            for under, part in ((not k, p) for k, band in enumerate(self.bands) for p in sh.get_parts(shape & band & t.buffer(OVER, join_style='mitre'))):
                if part.geom_type != 'Polygon' or part.area < .05:
                    continue
                for piece in sh.get_parts(sh.constrained_delaunay_triangles(part)):
                    ring = np.array(piece.exterior.coords)[:3]
                    # Within its own triangle of the sheet, so points on a fold are read from this side.
                    corner = np.array(t.exterior.coords)[:-1]
                    plane = np.linalg.lstsq(np.c_[corner-corner[0], np.ones(len(corner))], self.sheet(corner+(corner.mean(0)-corner)*1e-9), rcond=None)[0]
                    q = np.c_[ring[:, 0], self.settle(ring, np.c_[ring-corner[0], np.ones(3)]@plane, under)+lift, ring[:, 1]]
                    yield q if np.cross(q[1]-q[0], q[2]-q[0])[1] > 0 else q[::-1]

    def rim(self, shape, low, high, near=None):
        """Upright faces around a shape, only along `near`."""
        ring = LineString(sh.geometry.polygon.orient(shape).exterior.coords)
        for a, b in zip(ring.coords, ring.coords[1:]):
            seg = LineString([a, b])
            if seg.length < .05 or (near is not None and near.distance(seg.centroid) > .6):
                continue
            a, b = np.array(a), np.array(b)
            ya, yb = self.level([a+(b-a)*1e-6, b-(b-a)*1e-6])
            q = np.array([[a[0], ya+low, a[1]], [a[0], ya+high, a[1]], [b[0], yb+high, b[1]], [b[0], yb+low, b[1]]])
            yield decks.facing(q, np.array([(b-a)[1], -(b-a)[0]]))

    def ribbon(self, line, wide, colour):
        """A painted line as quads that bend only where the sheet does."""
        p = np.array(line.coords)
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        cross = [v for t in self.cells(line) for g in sh.get_parts(line & t.exterior) if g.geom_type == 'Point' for v in [line.project(g)]]
        at = np.unique(np.r_[s, cross].round(2))
        q = np.array([line.interpolate(v).coords[0] for v in at])
        y = self.level(q)
        keep = [0]
        for k in range(1, len(at)):
            # As far as one flat piece stays on the sheet and on the line.
            a = keep[-1]
            if k == len(at)-1:
                keep.append(k)
                break
            t = (at[a+1:k+1]-at[a])/(at[k+1]-at[a])
            off = np.c_[q, y][a]+(np.c_[q, y][k+1]-np.c_[q, y][a])*t[:, None]-np.c_[q, y][a+1:k+1]
            if np.abs(off[:, 2]).max() > FOLD or np.hypot(*off[:, :2].T).max() > .12:
                keep.append(k)
        t = np.gradient(q[keep], axis=0)
        n = right(t/np.hypot(*t.T)[:, None])*wide/2
        h = y[keep]+decks.LIFT-DROP+decks.PAINT+FOLD
        left, side = q[keep]-n, q[keep]+n
        for a in range(len(keep)-1):
            f = np.array([[*left[a], h[a]], [*side[a], h[a]], [*side[a+1], h[a+1]], [*left[a+1], h[a+1]]])[:, [0, 2, 1]]
            yield (f if np.cross(f[1]-f[0], f[2]-f[0])[1] > 0 else f[::-1]), colour

    def paint(self):
        """Lane lines as on the decks, and stop lines before the Lenox Road deck."""
        stops = []
        for k in self.data['stops']:
            p, n, half, *_ = self.lanes[k]
            line = LineString(p)
            s = min([line.project(Point(g.coords[0])) for g in sh.get_parts(line & self.deck.shape.buffer(1.5).exterior) if not g.is_empty]+[line.length-.5])
            c = np.array(line.interpolate(s).coords[0])
            at = self.lanes[k][4]
            n, half = (np.array([np.interp(s, at, v) for v in n.T]), float(np.interp(s, at, half)))
            stops.append(max(sh.get_parts(LineString([c-n*(half-.2), c+n*(half-.2)]) & self.road-self.deck.shape), key=lambda q: q.length))
        room = self.road.buffer(.35)-self.deck.shape-sh.union_all([b.buffer(1) for b in stops])
        for line in stops:
            yield from self.ribbon(line, STOP, decks.WHITE)
        # Left of the through lanes a turn lane has one white line on its right, and they have no yellow there.
        split = {k: LineString(p+n*half[:, None]) for k, (p, n, half, *_) in self.lanes.items() if k in self.turns}
        kerb = self.road.boundary.buffer(1)
        for k, (p, n, half, count, s) in self.lanes.items():
            # The eastern Lenox ends narrow over 30 m. Clipping all paint to self.leaving
            # removed the last dashed line before it reached the 20 m colour fade.
            opening = half.min() < half.max()-.01
            east = k in self.ends and p[:, 0].max() >= ENDS[1][1]
            if east:
                half = self.ends[k]-SIDE
            free = (room if east else room-self.leaving)-sh.union_all([self.strip(o, -.25) for o in self.lanes if o != k]+[self.ramps])
            for i in range(count+1):
                line = LineString(p+n*(half*(2*i/count-1)+(SIDE-RIM/2)*(i == count))[:, None])
                if 0 < i < count:
                    if opening and i == 1:
                        continue                               # the lane that is still opening
                    runs = [sh.ops.substring(line, a, a+decks.DASH) for a in np.arange(decks.PITCH/2, line.length-decks.DASH, decks.PITCH)]
                    runs = [LineString([r.coords[0], r.coords[-1]]) for r in runs if free.contains(r) and self.road.contains(r)]
                else:
                    at = free
                    if i == 0:
                        at = free-sh.union_all([q.buffer(2, cap_style='flat') for o, q in split.items() if o != k])
                    elif k not in split:
                        at = free & kerb
                    runs = [r for r in sh.get_parts(line.simplify(.15) & at) if r.geom_type == 'LineString' and r.length > 6]
                for r in runs:
                    wide, colour = (decks.STRIPE, decks.YELLOW if i == 0 else decks.WHITE) if i < count or k in split else (RIM, decks.CONCRETE)
                    yield from self.ribbon(r, wide, colour)

    def faces(self):
        for q in self.lay(self.road, decks.LIFT-DROP):
            yield q, decks.ROAD
        yield from self.paint()
        for shape, near in [(p, None) for p in self.islands]+[(p, self.road) for p in self.walks]:
            for q in self.lay(shape, decks.LIFT+decks.KERB):
                yield q, decks.WALK
            for q in self.rim(shape, decks.LIFT-.1, decks.LIFT+decks.KERB, near):
                yield q, decks.CONCRETE


def load():
    data = json.loads((HERE/'arms.json').read_text())
    return [Streets(d.name, data[d.name], d) for d in decks.load() if d.name in data]


def bar(a, b, wide, tall):
    """A beam from a to b, its top along them. No ends, and no underside: the camera never gets below it."""
    way = (b-a)[[0, 2]]/np.hypot(*(b-a)[[0, 2]])
    n = np.array([-way[1], 0, way[0]])*wide/2
    c = [np.array([p+n*u-(0, v, 0) for u, v in ((-1, 0), (1, 0), (1, tall), (-1, tall))]) for p in (a, b)]
    for i, out in ((0, (0, 1, 0)), (1, n), (3, -n)):
        j = (i+1) % 4
        q = np.array([c[0][i], c[0][j], c[1][j], c[1][i]])
        yield q if np.cross(q[1]-q[0], q[2]-q[0])@np.array(out) > 0 else q[::-1]


def beams():
    """Each beam from its girder beside the tracks to the wall or deck across one road. [name, inner end, outer end]"""
    data = json.loads((HERE/'arms.json').read_text())['beams']
    rows = decks.median()
    s = [r['s'] for r in rows]
    walls = [LineString([p[1:3] for p in w['points']]) for w in json.loads((HERE/'walls.json').read_text())['walls'] if w['points'][0][0] > 2400]
    deck = decks.load()[0].shape
    for (road, first, last, count, u, v), (a, b, c) in zip(BEAMS, data):
        some = []
        for k in range(count):
            at, share = first+(last-first)*k/(count-1), k/(count-1)
            r = {n: float(np.interp(at, s, [q[n] for q in rows])) for n in ('x', 'z', 'tx', 'tz')}
            place = lambda o: np.array([r['x']-r['tz']*o, r['z']+r['tx']*o])
            inner, out = u+(v-u)*share, np.sign(u)
            ray = LineString([place(inner), place(inner+out*32)])
            hits = [ray.project(Point(g.coords[0])) for w in [*walls, deck.exterior] for g in sh.get_parts(ray & w) if not g.is_empty]
            if deck.contains(Point(place(inner))) or not hits:
                continue
            end = min(hits)+.4
            if end > 3:
                y = lambda o: a+b*(at-first)+c*o
                some.append([(p[0], y(o), p[1]) for o in (inner, inner+out*end) for p in [place(o)]])
        yield road, np.array(some)


def beam_faces():
    ground = json.loads((HERE/'walls.json').read_text())['walls']
    for road, some in beams():
        for a, b in some:
            for q in bar(a, b, THICK, TALL):
                yield q, BEAM
        ends = some[:, 0]
        for q in bar(ends[0], ends[-1], THICK, TALL+.15):
            yield q, BEAM
        long = np.hypot(*(ends[-1]-ends[0])[[0, 2]])
        low = min(p[3] for w in ground if w['run'] == road and w['points'][0][0] > 2400 for p in w['points'] if 2560 < p[0] < 2740)
        for t in np.linspace(0, 1, int(math.ceil(long/POSTS))+1):
            p = ends[0]+(ends[-1]-ends[0])*t
            ring = [p[[0, 2]]+np.array(o)*POST/2 for o in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for m, n in zip(ring, ring[1:]+ring[:1]):
                q = np.array([[m[0], low-1, m[1]], [m[0], p[1]-.3, m[1]], [n[0], p[1]-.3, n[1]], [n[0], low-1, n[1]]])
                yield decks.facing(q, (m+n)/2-p[[0, 2]]), BEAM


def faces():
    for street in load():
        yield from street.faces()
    yield from beam_faces()


def cuts():
    """For ground.py: lines that cover every street, island and sidewalk, with the level the ground stays below."""
    for street in load():
        def runs(name, line, reach):
            for n, part in enumerate(p for p in sh.get_parts(line) if p.length > 3):
                at = np.linspace(0, part.length, max(2, math.ceil(part.length/4)+1))
                q = np.array([part.interpolate(v).coords[0] for v in at])
                low = street.level(q)
                near = sh.distance(street.deck.shape, sh.points(q)) < 6
                low[near] = np.minimum(low[near], street.deck.level(*q[near].T)-street.deck.depth/4)
                yield f'{name} {n}', reach, np.c_[q, low]
        # Straight rows across everything drawn, and on in under the deck's edge.
        shape = street.cover().buffer(.6)
        shape |= street.deck.shape-street.deck.shape.buffer(-UNDERCUT)
        shape = (shape & street.area.buffer(1))-decks.load_cut()
        x0, z0, x1, z1 = shape.bounds
        for i, x in enumerate(np.arange(x0+1, x1+1, ROW)):
            yield from runs(f'Street {street.deck.name.split()[0]} {i}', LineString([(x, z0-1), (x, z1+1)]) & shape, ROW/2+.5)


def trees():
    """Small trees along the planted median west of the Lenox Road deck: [x, z, height, radius], estimated."""
    street = load()[0]
    shape = max((p for p in street.islands if p.centroid.x < 1965), key=lambda p: p.length)
    ring = shape.minimum_rotated_rectangle.exterior.coords
    a, b, c = (np.array(ring[k]) for k in range(3))
    if np.hypot(*(b-a)) < np.hypot(*(c-b)):
        a, b, c = b, c, np.array(ring[3])
    long, wide = b-a, c-b
    out = []
    for t in np.arange(4, np.hypot(*long), 8)/np.hypot(*long):
        p = a+long*t-wide
        cross = LineString([p, p+wide*3]) & shape
        if not cross.is_empty and cross.length > 1.4:
            m = cross.interpolate(.5, normalized=True)
            out.append([round(m.x*2)/2, round(m.y*2)/2, 5.5, 1.5])         # strip-bake.mjs takes half metres
    return out


def survey(folder):
    import csv
    import xml.etree.ElementTree as ET

    from scipy.sparse import coo_matrix
    from scipy.sparse.linalg import lsqr

    import centreline as c
    ways = {}
    for path in sorted(folder.glob('*.xml')):
        root = ET.parse(path).getroot()
        at = {n.get('id'): (round(math.radians(float(n.get('lon'))-c.LON0)*c.R*c.K, 2), round(-math.radians(float(n.get('lat'))-c.LAT0)*c.R, 2)) for n in root.iter('node')}
        for w in root.iter('way'):
            pts = [at[n.get('ref')] for n in w.iter('nd') if n.get('ref') in at]
            if len(pts) > len(ways.get(w.get('id'), ([],))[0]):
                ways[w.get('id')] = pts, {t.get('k'): t.get('v') for t in w.iter('tag')}
    real, out = c.Survey(folder), {'about': 'Streets beside the decks. Lines: OpenStreetMap. levels: NAVD88 at the corners of a square lattice, fitted to the '
                                   'USGS 3DEP bare ground, the decks and the ramps. beams: level, and slope along and across, from lidar returns. Written by arms.py. Tier: inferred.'}
    with (HERE/'ramps.csv').open() as f:
        ramp = [(float(r['x']), float(r['z']), float(r['tread'])) for r in csv.DictReader(f) if r['bridge'] == '0']
    for deck in decks.load():
        if deck.name not in AREAS:
            continue
        area, kinds = Polygon(AREAS[deck.name]), ('secondary', 'trunk', 'motorway_link', 'primary_link')
        near = {k: dict(pts=p, lanes=int(t.get('lanes', 1)), **({'deck': 1} if t.get('bridge') else {})) for k, (p, t) in ways.items()
                if t.get('highway') in kinds and LineString(p).intersects(area.buffer(5))}
        foot = lambda kind: [p for p, t in ways.values() if t.get('highway') == 'footway' and kind(t) and LineString(p).intersects(area)]
        # Lanes that end at the four signals beside the deck.
        stops = [k for k, w in near.items() if 'deck' not in w and k not in RAMPS and deck.name.startswith('Lenox')
                 and deck.shape.buffer(10).contains(Point(w['pts'][-1])) and k not in ('187141957', '187141954')]
        data = out[deck.name] = dict(ways=near, walks=foot(lambda t: t.get('footway') == 'sidewalk'), stops=stops, levels={})
        x0, z0, x1, z1 = area.bounds
        cells = [(i, j) for i in range(math.floor(x0/LATTICE)-1, math.floor(x1/LATTICE)+3) for j in range(math.floor(z0/LATTICE)-1, math.floor(z1/LATTICE)+3)]
        index = {q: n for n, q in enumerate(cells)}
        data['levels'] = {f'{i},{j}': 0. for i, j in cells}
        street = Streets(deck.name, data, deck)
        want = sh.union_all([street.road, *street.islands, *street.walks])
        rows = []
        for x in np.arange(x0, x1, 2.5):
            for z in np.arange(z0, z1, 2.5):
                p = Point(x, z)
                d = deck.shape.distance(p)
                if d == 0 and deck.shape.exterior.distance(p) < 5:
                    rows.append((x, z, float(deck.level(x, z)), 12.5))
                elif d > 6 and want.contains(p):
                    rows.append((x, z, real.bare(p), 1))
        rows += [(*r, 12) for r in ramp if want.buffer(3).contains(Point(r[:2])) and deck.shape.distance(Point(r[:2])) > 10]
        rows = np.array(rows)
        smooth = [[(i-di, j-dj), (i, j), (i+di, j+dj)] for i, j in cells for di, dj in ((1, 0), (0, 1), (1, 1)) if (i-di, j-dj) in index and (i+di, j+dj) in index]
        q = rows[:, :2]/LATTICE
        cell = np.floor(q).astype(int)
        u, v = (q-cell).T
        low = u >= v
        mix = [((0, 0), np.where(low, 1-u, 1-v)), ((1, 0), np.where(low, u-v, 0)), ((0, 1), np.where(low, 0, v-u)), ((1, 1), np.where(low, v, u))]
        flat = [(q, street.halves(*q)) for q in cells]
        flat = [(index[q], index[h[0]], index[h[1]]) for q, h in flat if h and h[0] in index and h[1] in index]
        w, base = rows[:, 3].copy(), rows[:, 2].mean()
        own = {q for q, *_ in flat}
        tie = coo_matrix(([1]*(len(cells)-len(flat))+[.5]*2*len(flat), ([n for n in range(len(cells)) if n not in own]+[q for q, *_ in flat]*2,
                          [n for n in range(len(cells)) if n not in own]+[f[1] for f in flat]+[f[2] for f in flat])), shape=(len(cells),)*2).tocsr()
        for _ in range(12):
            r, cc, val = [], [], []
            for (a, b), m in mix:
                r += range(len(rows)); cc += [index[i+a, j+b] for i, j in cell.tolist()]; val += (m*w).tolist()
            for n, trio in enumerate(smooth):
                r += [len(rows)+n]*3; cc += [index[t] for t in trio]; val += [.35, -.7, .35]
            # Corners inside a big cell are no unknowns: each is the mean of two others.
            A = coo_matrix((val, (r, cc)), shape=(len(rows)+len(smooth), len(cells))).tocsr()@tie
            y = lsqr(A, np.r_[(rows[:, 2]-base)*w, np.zeros(len(smooth))], iter_lim=4000, atol=1e-10, btol=1e-10)[0]
            miss = (A[:len(rows)]@y)/np.maximum(w, 1e-9)-(rows[:, 2]-base)
            w = rows[:, 3]/np.maximum(1, np.abs(miss)/.12)**2          # a wall's edge or a parked car is no street
        y = tie@np.round(y+base, 3)
        for q, n in index.items():
            data['levels'][f'{q[0]},{q[1]}'] = round(float(y[n]), 4)
        on = rows[:, 3] == 1
        print(deck.name, len(near), 'ways', len(rows), 'levels. Ground less sheet, percentiles 5 50 95:', np.percentile(-miss[on], (5, 50, 95)).round(2),
              '| at the deck, most', np.abs(miss[rows[:, 3] == 12.5]).max().round(3), '| at ramps', np.abs(miss[rows[:, 3] == 12]).max().round(3) if (rows[:, 3] == 12).any() else '')
    rows, out['beams'] = decks.median(), []
    s = [r['s'] for r in rows]
    for road, first, last, count, u, v in BEAMS:
        got = []
        for at in np.arange(first, last, 2):
            r = {n: float(np.interp(at, s, [q[n] for q in rows])) for n in ('x', 'z', 'tx', 'tz')}
            for o in np.arange(8.5, 17, 1.5)*np.sign(u):
                p = Point(r['x']-r['tz']*o, r['z']+r['tx']*o)
                high = [y for _, a in real.near(p, 1.5) for y in a[(a[:, 3] == 1) & (a[:, 2] > 289), 2]]
                if len(high) > 5:
                    got.append((1, at-first, o, float(np.percentile(high, 80))))
        got = np.array(got)
        keep = np.ones(len(got), bool)
        for _ in range(4):
            fit = np.linalg.lstsq(got[keep, :3], got[keep, 3], rcond=None)[0]
            keep = np.abs(got[:, :3]@fit-got[:, 3]) < .4
        out['beams'].append([round(float(f), 5) for f in fit])
        print('beams', road, first, len(got), 'levels', fit.round(3), 'kept', int(keep.sum()), 'miss', np.abs(got[keep, :3]@fit-got[keep, 3]).max().round(2))
    (HERE/'arms.json').write_text(json.dumps(out, separators=(',', ':'))+'\n')


if __name__ == '__main__':
    survey(Path(sys.argv[1]))
