"""The lost deck: downtown ground the bare-earth DEM dropped (Gulch undercroft, 2026-11-29).

The 2018 USGS lidar (3DEP EPT, GA_Statewide_B2_2018) classifies the decks round Georgia
International Plaza (the plaza, Andrew Young International Blvd, the arena forecourt) as building,
so the bare-earth DEM drops them 10-22 m. This script reads the lidar surface per 5 m ground node,
finds where it stands over 6 m above the DEM outside buildings, and writes the precinct's surface
as web/src/city/fixtures/lost-deck-downtown.json. City (web/src/terrain/lost-deck.ts) raises the
ground to it, and only on the grid whose sha256 the fixture names: rebuilding ground.i16 needs this
script re-run (python3 pipeline/scripts/lost_deck.py all).

  scan     lidar surface per node  -> data/raw/lost-deck/surface.npz
  sites    lost-deck sites (> 6 m) -> data/raw/lost-deck/mask.npz, printed list
  fixture  the precinct            -> web/src/city/fixtures/lost-deck-downtown.json

Then cap it under the decks City draws: (cd web && LOST_DECK_CAPS=1 npx vitest run
src/city/lost-deck.transport.test.ts), re-run `fixture`, and repeat until that test passes.
"""
import io, json, math, os, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'pipeline' / 'scripts'))
B = ROOT / 'web/public/data/scene/downtown'
OUT = ROOT / 'data/raw/lost-deck'
FIXTURE = Path(os.environ.get('LOST_DECK_FIXTURE', ROOT / 'web/src/city/fixtures/lost-deck-downtown.json'))
MAXD = 12  # EPT depth: about 1 point per 0.5 m2 over the board
# No deck here stands higher than this (metres on the scene's datum): the plaza streets are about
# 0-3 and 99% of the precinct's surface is under 6. Above it the scan saw a roof (the Russell Federal
# Building's, the arena's): taken as deck, a roof raised the ground 106 m through the courthouse.
DECK_TOP_M = 8
# The Congress Center's two south entrances (x0, x1, z0, z1): the scan's surface there is the steel
# canopies, and taken as deck it stood 9 m over the doors and buried the frontage (2026-12-01). No
# ground there rises past the forecourt's own level, which the lidar shows just south of them
# (terrain/lost-deck.ts GWCC_FRONT_Y; the landmark stands its doors on it), and the raise round them
# climbs from it no steeper than GWCC_BANK.
# Where CSX's tunnel under The CTR comes out south-east of the street, the scan sees the open slot
# a little way under the street (nodes 1-3 m low in a pocket 20 m wide): the ground there is the
# street's own level, so it covers the track right to the headwall (Sam, 2026-12-01). The mouth,
# the way the track leaves it, and the street's level there.
CTR_MOUTH, CTR_MOUTH_HEADING, CTR_MOUTH_Y, CTR_MOUTH_HALF_M = (-273.76, -344.77), (0.354, 0.937), -2.4, 12
GWCC_FRONTS, GWCC_FRONT_Y, GWCC_BANK = ((-552, -455, -545, -496), (-718, -660, -512, -486)), -2.4, 0.3
# The deck's stadium side, north of Andrew Young (x0, x1, z0, z1). Bounded by hand: here the edge is
# one wall wherever it stands over 6 m, and the ground grid agrees with it (Sam, 2026-11-30: ragged
# creases; five walls with scan holes and marginal nodes between them, and the 5 m staircase of
# raised nodes zig-zagging across the line).
STADIUM_EDGE = (-800, -700, -516, -300)
# Behind such a wall the grid is deck out to SNAP_M; in front of it the raised nodes go out to
# SNAP_M, and the banks filled into its gaps out to BANK_M (the widest bank is 30 m).
SNAP_M, BANK_M = 7.5, 35
# The south end of that wall runs straight from its first point past the lower terrace: the traced
# outline bulged 4 m either way over 20 m, a ragged knot at the wall's end.
STRAIGHT_END = (-775, -760, -323, -306)
# The real precinct (scene x, z). The lidar cannot tell a deck on the ground from a viaduct over the
# rail gulch, so the raise is bounded by hand (2026-12-01): south of this line, and under the Gulch
# garage, the ground stays bare and the streets stand on piers. West to east along its south side:
# the end of the stadium's forecourt, just past Centennial Olympic Park Dr's junction (the street
# comes down to Martin Luther King Jr. Drive on piers from there: with raised ground under its
# lower half, its deck climbed 6 m to clear it), and the south-east side of the street that runs over
# the CSX portal by the Omni.
PRECINCT = ((-745, -700), (-190, -700), (-190, -415), (-230, -380), (-262, -352), (-266, -348), (-281, -342),
            (-285, -334), (-309, -314), (-328, -303), (-341, -295), (-353, -284), (-374, -287), (-388, -275),
            (-409, -272), (-420, -266), (-440, -246), (-465, -242), (-480, -234), (-499, -234), (-516, -225),
            (-523, -207), (-523, -189), (-529, -168), (-532, -167), (-545, -187), (-560, -195), (-570, -138),
            (-598, -136), (-612, -158), (-615, -186), (-625, -206), (-645, -213), (-660, -217), (-678, -222), (-688, -206),
            (-699, -185), (-702, -161), (-708, -140), (-715, -113), (-721, -106), (-776, -108), (-1000, -108), (-1000, -500), (-761.5, -512), (-757, -548), (-745, -575))
# The stretches of that line with no traced wall: a wall wherever the deck stands over WALL_DROP_M
# above the ground in front (each walked east to west, the deck on its right).
PRECINCT_WALLS = (((-570, -138), (-598, -136), (-612, -158), (-615, -186), (-625, -206), (-645, -213), (-660, -217),
                   (-678, -222), (-688, -206), (-699, -185), (-702, -161), (-708, -140), (-715, -113), (-721, -106), (-776, -108)),
                  ((-281, -342), (-285, -334), (-309, -314), (-328, -303), (-341, -295), (-353, -284)),
                  ((-190, -415), (-230, -380), (-262, -352), (-266, -348)))
# Where a traced wall ends, carried on (nothing traced is cut): the stadium side's runs on to the
# Congress Center, where the bank past its end was torn (2026-12-03).
WALL_EXTENSIONS = (((-761, -511), (-757, -548), (-745, -575)),)
# Traced walls this far outside the line are the line's own; further out they are cut away.
PRECINCT_SLACK_M, WALL_DROP_M = 3, 3


def grid():
    m = json.load(open(B / 'ground.json'))
    H = np.frombuffer(open(B / 'ground.i16', 'rb').read(), dtype='<i2').reshape(m['rows'], m['cols']) * 0.1 - m['vertical']['sceneZeroNavd88M']
    return m, H


def scan():
    import laspy
    from pyproj import Transformer
    from king_memorial_corridor import EPT, RAW, fetch
    from vignette import R, K
    m, H = grid(); b = m['bounds']; Z0 = m['vertical']['sceneZeroNavd88M']
    LON0, LAT0 = m['horizontal']['originLon'], m['horizontal']['originLat']
    ll = lambda x, z: (LON0 + math.degrees(x / (R * K)), LAT0 - math.degrees(z / R))
    w, n = ll(b['minX'] - 5, b['minZ'] - 5); e, s = ll(b['maxX'] + 5, b['maxZ'] + 5)
    meta = json.loads(fetch(f"{EPT}/ept.json", RAW / "ept/ept.json"))
    t3857 = Transformer.from_crs(4326, 3857, always_xy=True)
    x0, y0 = t3857.transform(w, s); x1, y1 = t3857.transform(e, n)
    eb = meta['bounds']; chunks = []
    def hierarchy(key): return json.loads(fetch(f"{EPT}/ept-hierarchy/{key}.json", RAW / f"ept/h-{key}.json"))
    def visit(h, key):
        d, X, Y, Zk = map(int, key.split('-'))
        size = (eb[3] - eb[0]) / 2 ** d; nx0, ny0 = eb[0] + X * size, eb[1] + Y * size
        if nx0 > x1 or nx0 + size < x0 or ny0 > y1 or ny0 + size < y0 or key not in h: return
        if h[key] == -1: h = hierarchy(key)
        if h.get(key, 0) > 0:
            las = laspy.read(io.BytesIO(fetch(f"{EPT}/ept-data/{key}.laz", RAW / f"ept/d-{key}.laz")))
            mk = (las.x >= x0) & (las.x <= x1) & (las.y >= y0) & (las.y <= y1) & np.isin(np.asarray(las.classification), [2, 6, 17])
            if mk.any(): chunks.append(np.stack([las.x[mk], las.y[mk], las.z[mk]], 1))
        if d >= MAXD: return
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1): visit(h, f"{d+1}-{2*X+dx}-{2*Y+dy}-{2*Zk+dz}")
    visit(hierarchy('0-0-0-0'), '0-0-0-0')
    p = np.concatenate(chunks)
    lon, lat = Transformer.from_crs(3857, 4326, always_xy=True).transform(p[:, 0], p[:, 1])
    x = (np.asarray(lon) - LON0) * math.radians(1) * R * K; z = -(np.asarray(lat) - LAT0) * math.radians(1) * R; y = p[:, 2] - Z0
    print(len(y), 'points at depth <=', MAXD)
    # Per ground node (5 m): lowest dense surface = 25th percentile of returns within 2.5 m.
    j = np.round((np.asarray(x) - b['minX']) / 5).astype(int); i = np.round((np.asarray(z) - b['minZ']) / 5).astype(int)
    ok = (i >= 0) & (i < m['rows']) & (j >= 0) & (j < m['cols'])
    key = i[ok] * m['cols'] + j[ok]; yy = y[ok]
    order = np.argsort(key, kind='stable'); key, yy = key[order], yy[order]
    surf = np.full(m['rows'] * m['cols'], np.nan); count = np.zeros(m['rows'] * m['cols'], int)
    starts = np.r_[0, np.flatnonzero(np.diff(key)) + 1, len(key)]
    for a, c in zip(starts[:-1], starts[1:]):
        k = key[a]; v = yy[a:c]; count[k] = len(v)
        if len(v) >= 4: surf[k] = np.percentile(v, 25)
    np.savez_compressed(OUT / 'surface.npz', surf=surf.reshape(m['rows'], m['cols']), count=count.reshape(m['rows'], m['cols']), dem=H)
    print('saved; nodes with surface', int(np.isfinite(surf).sum()))


def sites():
    from scipy import ndimage
    from matplotlib.path import Path as MP
    m, dem = grid(); b = m['bounds']; R_, C = m['rows'], m['cols']
    surf = np.load(OUT / 'surface.npz')['surf']
    xs = b['minX'] + np.arange(C) * 5; zs = b['minZ'] + np.arange(R_) * 5
    X, Z = np.meshgrid(xs, zs); P = np.stack([X.ravel(), Z.ravel()], 1)
    bld = np.zeros(R_ * C, bool)
    v=json.load(open(B / 'vignette.json'))
    xs=b['minX']+np.arange(C)*5; zs=b['minZ']+np.arange(R_)*5
    X,Z=np.meshgrid(xs,zs); P=np.stack([X.ravel(),Z.ravel()],1)
    bld=np.zeros(R_*C,bool)
    for bd in v['buildings']:
        r=bd.get('rings')
        if not r or len(r[0])<3: continue
        ring=np.array(r[0]); lo=ring.min(0)-3; hi=ring.max(0)+3
        sel=(P[:,0]>=lo[0])&(P[:,0]<=hi[0])&(P[:,1]>=lo[1])&(P[:,1]<=hi[1])
        if sel.any(): bld[np.flatnonzero(sel)[MP(ring).contains_points(P[sel])]]=True
    bld=bld.reshape(R_,C)
    lift=surf-dem
    lost=np.isfinite(lift)&(lift>6)&~bld
    lab,n=ndimage.label(lost)
    np.savez_compressed(OUT / 'mask.npz',lost=lost,bld=bld,lab=lab)
    sites=[]
    for k in range(1,n+1):
        ii,jj=np.nonzero(lab==k)
        if len(ii)<8: continue  # under 200 m²
        sites.append((len(ii)*25, xs[jj].min(),xs[jj].max(),zs[ii].min(),zs[ii].max(), float(np.median(lift[ii,jj])), float(np.median(surf[ii,jj]))))
    sites.sort(reverse=True)
    print(f'{len(sites)} sites of 200 m²+ ({n} components); lost-deck nodes {int(lost.sum())} = {lost.sum()*25/1e4:.1f} ha')
    for a,x0,x1,z0,z1,l,s in sites[:25]:
        print(f'{a:7.0f} m²  x {x0:6.0f}..{x1:6.0f}  z {z0:6.0f}..{z1:6.0f}  median lift {l:5.1f} m  surface {s:6.1f}')


def simplify(pts, tol):
    """Douglas-Peucker: the indices of the vertices that keep a line within `tol` metres."""
    keep = np.zeros(len(pts), bool); keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        if b <= a + 1: continue
        p, q = pts[a], pts[b]; d = q - p; l = np.hypot(*d) or 1
        dist = np.abs((pts[a + 1:b, 0] - p[0]) * d[1] - (pts[a + 1:b, 1] - p[1]) * d[0]) / l
        k = int(np.argmax(dist))
        if dist[k] > tol:
            keep[a + 1 + k] = True; stack += [(a, a + 1 + k), (a + 1 + k, b)]
    return keep

def follow_foot(arr, keep, tol=0.8):
    """More vertices along each straight run wherever its foot leaves a straight line by `tol`
    metres (the ground in front steps down 5 m along one 45 m piece), set on the run's own line so
    the wall stays straight in plan. Moves those rows of `arr` onto the line; returns the kept mask."""
    keep = keep.copy(); idx = np.flatnonzero(keep)
    for a, c in zip(idx[:-1], idx[1:]):
        if c <= a + 1: continue
        p, d = arr[a, :2].copy(), arr[c, :2] - arr[a, :2]; l = np.hypot(*d) or 1
        along = np.clip((arr[a:c + 1, :2] - p) @ d / (l * l), 0, 1)
        extra = simplify(np.stack([along * l, arr[a:c + 1, 3]], 1), tol)
        for k in np.flatnonzero(extra[1:-1]) + 1:
            keep[a + k] = True; arr[a + k, :2] = p + d * along[k]
    return keep


def edge_distance(ring, x, z):
    return open_distance(ring + ring[:1], x, z)


def open_distance(line, x, z):
    best = math.inf
    for a, c in zip(line, line[1:]):
        dx, dz = c[0] - a[0], c[1] - a[1]; l2 = dx * dx + dz * dz or 1
        t = min(1.0, max(0.0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2))
        best = min(best, math.hypot(x - a[0] - dx * t, z - a[1] - dz * t))
    return best


def walls_within(walls, keep, step=0.25):
    """The wall runs with the stretches where keep(x, z) is false cut away (a piece is clipped where
    it crosses, its heights and normal interpolated there: dropped whole, a piece mostly outside took
    a footway's cut with it and the footway climbed 9 m). Parts under 0.5 m are left out."""
    out = []
    for w in walls:
        run = []
        def flush():
            if len(run) > 1: out.append(list(run))
            run.clear()
        for a, c in zip(w, w[1:]):
            def at(t):
                v = [float(u + (q - u) * t) for u, q in zip(a, c)]
                l = math.hypot(v[4], v[5]) or 1
                return [round(v[0], 2), round(v[1], 2), round(v[2], 2), round(v[3], 2), round(v[4] / l, 3), round(v[5] / l, 3)]
            length = math.hypot(c[0] - a[0], c[1] - a[1]); n = max(2, int(length / step) + 1)
            ts = [k / n for k in range(n + 1)]
            inside = [keep(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t) for t in ts]
            k = 0
            while k <= n:
                if not inside[k]: flush(); k += 1; continue
                j = k
                while j < n and inside[j + 1]: j += 1
                if (ts[j] - ts[k]) * length >= 0.5:
                    first = a if k == 0 else at(ts[k])
                    if not run or run[-1] != first: flush(); run.append(first)
                    run.append(c if j == n else at(ts[j]))
                if j < n: flush()
                k = j + 1
        flush()
    return out


def line_walls(line, val, dem, X, Z, b, step=6.0):
    """Walls along a line with the deck on its right as walked (seen from above, x east, z south):
    the deck's height read 4 m behind, the ground 3 m in front, kept where the drop is over
    WALL_DROP_M."""
    R_, C = val.shape
    node = lambda x, z: (int(np.clip(round((z - b['minZ']) / 5), 0, R_ - 1)), int(np.clip(round((x - b['minX']) / 5), 0, C - 1)))
    pts = []
    for a, c in zip(line, line[1:]):
        length = math.dist(a, c); n = max(1, int(math.ceil(length / step)))
        dx, dz = (c[0] - a[0]) / length, (c[1] - a[1]) / length
        # The unit normal toward the low side: to the left of the walk.
        normal = (dz, -dx)
        for k in range(n + 1):
            if k == 0 and pts: pts[-1][2] = tuple(np.add(pts[-1][2], normal)); continue
            pts.append([a[0] + dx * length * k / n, a[1] + dz * length * k / n, normal])
    runs, run = [], []
    for x, z, normal in pts:
        nx, nz = np.array(normal) / np.linalg.norm(normal)
        behind = [val[node(x - d * nx, z - d * nz)] for d in (4, 6, 9)]
        behind = [v for v in behind if np.isfinite(v)]
        foot = float(dem[node(x + 3 * nx, z + 3 * nz)])
        if not behind or behind[0] - foot <= WALL_DROP_M:
            if len(run) > 1: runs.append(run)
            run = []; continue
        run.append([round(float(x), 2), round(float(z), 2), round(float(max(behind)), 2), round(foot, 2), round(float(nx), 3), round(float(nz), 3)])
    if len(run) > 1: runs.append(run)
    for r in runs:  # light smoothing of the tops along the run
        tops = np.convolve(np.pad([v[2] for v in r], 2, mode='edge'), np.ones(5) / 5, 'valid')
        for v, top in zip(r, tops): v[2] = round(float(top), 2)
    return runs


def in_box(box, x, z):
    return box[0] <= x <= box[1] and box[2] <= z <= box[3]


def snap_to_walls(val, deck, dem, walls, X, Z, box):
    """The grid made to agree with the walls in `box`: nodes behind one stand at its top, nodes in
    front are the DEM again. Nodes beyond a run's ends keep what they had."""
    val = val.copy()
    runs = [w for w in walls if any(in_box(box, v[0], v[1]) for v in w)]
    segs = [(w, k) for w in runs for k in range(1, len(w))]
    if not segs: return val
    near = (X >= box[0] - BANK_M) & (X <= box[1] + SNAP_M) & (Z >= box[2]) & (Z <= box[3])
    for i, j in zip(*np.nonzero(near)):
        x, z = X[i, j], Z[i, j]; best = None
        for w, k in segs:
            a, c = w[k - 1], w[k]
            dx, dz = c[0] - a[0], c[1] - a[1]; l2 = dx * dx + dz * dz or 1
            raw = ((x - a[0]) * dx + (z - a[1]) * dz) / l2; t = min(1.0, max(0.0, raw))
            d = math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)
            if best is None or d < best[0]:
                end = (k == 1 and raw < 0) or (k == len(w) - 1 and raw > 1)
                # The segment's own normal, turned toward its low side.
                nx, nz = -dz / math.sqrt(l2), dx / math.sqrt(l2)
                if nx * (a[4] + c[4]) + nz * (a[5] + c[5]) < 0: nx, nz = -nx, -nz
                front = (x - a[0] - dx * t) * nx + (z - a[1] - dz * t) * nz > 0
                best = (d, end, front, a[2] + (c[2] - a[2]) * t)
        d, end, front, top = best
        if end: continue
        if front:
            if d <= SNAP_M or (d <= BANK_M and not deck[i, j]): val[i, j] = np.nan
        elif d <= SNAP_M and not (deck[i, j] and np.isfinite(val[i, j])):
            val[i, j] = max(top, dem[i, j])
    return val


def trace_walls(deck, sheer, val, dem, X, Z, b, skip=lambda x, z: False, force=lambda x, z: False):
    """Wall lines along the deck's edge where the ground beside it is sheer: the deck outline as a
    smooth contour (no 5 m staircase), cut into runs where its low side is sheer, every 2 m, with the
    deck height (top), the ground at the foot and the unit normal toward the low side.
    [[x, z, top, foot, nx, nz], ...] per run."""
    import contourpy
    from scipy import ndimage
    R_, C = deck.shape
    field = ndimage.gaussian_filter(deck.astype(float), 0.8)
    deckv = np.where(deck, val, np.nan)
    _, (di, dj) = ndimage.distance_transform_edt(~deck, return_indices=True)
    node = lambda x, z: (int(np.clip(round((z - b['minZ']) / 5), 0, R_ - 1)), int(np.clip(round((x - b['minX']) / 5), 0, C - 1)))
    def bil(A, x, z):
        fx, fz = (x - b['minX']) / 5, (z - b['minZ']) / 5
        j0, i0 = int(np.clip(np.floor(fx), 0, C - 2)), int(np.clip(np.floor(fz), 0, R_ - 2)); u, w = fx - j0, fz - i0
        return A[i0, j0] * (1 - u) * (1 - w) + A[i0, j0 + 1] * u * (1 - w) + A[i0 + 1, j0] * (1 - u) * w + A[i0 + 1, j0 + 1] * u * w
    out = []
    for line in contourpy.contour_generator(X, Z, field).lines(0.5):
        seg = np.hypot(*np.diff(line, axis=0).T); cum = np.r_[0, np.cumsum(seg)]
        if cum[-1] < 30: continue  # loops round small pockets are not walls
        ss = np.arange(0, cum[-1], 2.0)
        pts = np.stack([np.interp(ss, cum, line[:, 0]), np.interp(ss, cum, line[:, 1])], 1)
        run = []
        def flush():
            if len(run) >= 3:
                arr = np.array(run)
                for k in (2, 3):  # light smoothing of the heights along the run
                    arr[:, k] = np.convolve(np.pad(arr[:, k], 2, mode='edge'), np.ones(5) / 5, 'valid')
                keep = simplify(arr[:, :2], 1.5)  # few, long straight runs (calm at overview distance)
                if any(force(*v[:2]) for v in arr):
                    for k in np.flatnonzero(keep[1:-1]) + 1:
                        if in_box(STRAIGHT_END, *arr[k, :2]): keep[k] = False
                    keep = follow_foot(arr, keep)
                kept = arr[keep]
                # A corner is mitred shut in one run (splitting it left a wedge of ground standing in the
                # corner); only a hairpin (a turn over 120 degrees, round a narrow finger) splits it.
                pieces, cur = [], [kept[0]]
                for k in range(1, len(kept)):
                    if len(cur) >= 2:
                        u = cur[-1][:2] - cur[-2][:2]; v = kept[k][:2] - cur[-1][:2]
                        if np.dot(u, v) / (np.hypot(*u) * np.hypot(*v) + 1e-9) < -0.5:
                            pieces.append(cur); cur = [cur[-1]]
                    cur.append(kept[k])
                pieces.append(cur)
                for pc in pieces:
                    if len(pc) >= 2 and sum(np.hypot(*(pc[k][:2] - pc[k - 1][:2])) for k in range(1, len(pc))) >= 8:
                        out.append([[round(float(a), 2) for a in v[:4]] + [round(float(a), 3) for a in v[4:]] for v in pc])
            run.clear()
        for k in range(len(pts)):
            a = pts[max(k - 1, 0)]; c = pts[min(k + 1, len(pts) - 1)]
            tx, tz = c - a; l = np.hypot(tx, tz) or 1; nx, nz = -tz / l, tx / l
            x, z = pts[k]
            lo = (nx, nz) if bil(field, x + nx * 2.5, z + nz * 2.5) < bil(field, x - nx * 2.5, z - nz * 2.5) else (-nx, -nz)
            i, j = node(x + lo[0] * 2.5, z + lo[1] * 2.5)
            hi_i, hi_j = node(x - lo[0] * 2.5, z - lo[1] * 2.5)
            top = deckv[hi_i, hi_j] if np.isfinite(deckv[hi_i, hi_j]) else val[di[i, j], dj[i, j]]
            foot = bil(dem, x + lo[0] * 3, z + lo[1] * 3)
            # `force`: a wall wherever the drop is over 6 m, whatever the lidar says beside it.
            if skip(x, z) or not (sheer[i, j] or (force(x, z) and top - foot > 6)): flush(); continue
            run.append([x, z, top, foot, lo[0], lo[1]])
        flush()
    return out


def fixture():
    from scipy import ndimage
    from matplotlib.path import Path as MP
    m, dem = grid(); b = m['bounds']; R_, C = m['rows'], m['cols']; Z0 = m['vertical']['sceneZeroNavd88M']
    surf = np.load(OUT / 'surface.npz')['surf']
    k = np.load(OUT / 'mask.npz'); lost, bld, lab = k['lost'], k['bld'], k['lab']
    xs=b['minX']+np.arange(C)*5; zs=b['minZ']+np.arange(R_)*5
    # The precinct: the component containing the plaza (-620,-380).
    pi,pj=int(round((-380-b['minZ'])/5)),int(round((-620-b['minX'])/5))
    core=lab==lab[pi,pj]
    # Bridge corridors (road and rail decks): their ground is real, never raised.
    v=json.load(open(B / 'vignette.json')); tt=v['terrainTransport']
    X,Z=np.meshgrid(xs,zs); near_bridge=np.zeros((R_,C),bool)
    for r in tt['roads']+tt['rail']:
        if r['kind']!='bridge': continue
        for (ax,az),(bx,bz) in zip(r['pts'],r['pts'][1:]):
            dx,dz=bx-ax,bz-az; l2=dx*dx+dz*dz or 1
            t=np.clip(((X-ax)*dx+(Z-az)*dz)/l2,0,1)
            near_bridge|=np.hypot(ax+t*dx-X,az+t*dz-Z)<7
    lift=surf-dem
    # Grow the core along its own lidar ramps: neighbours standing 0.5 m+ above the DEM, within 60 m.
    ramp=np.isfinite(lift)&(lift>0.5)&~bld
    region=core.copy()
    for _ in range(12):
        grown=ndimage.binary_dilation(region)&ramp&~region
        if not grown.any(): break
        region|=grown
    # Bridges inside the core sit on the deck at grade; only the growth avoids bridge corridors.
    region&=~near_bridge|core
    # Rail cuts: within 9 m of a ground freight track the measured bed stays.
    near_rail=np.zeros((R_,C),bool)
    # A band along each track, square at a track's dead end (a portal: the deck reaches the
    # headwall, Sam 2026-11-29), round at joints and bends.
    ground_rail=[r for r in tt['rail'] if r['kind']=='ground' and r['cls']=='standard_gauge']
    ends=[tuple(q) for r in ground_rail for q in (r['pts'][0],r['pts'][-1])]
    # Portal mouths: the ends of the covered spans (web/src/city/fixtures/undercroft-rail.json).
    mouths=[tuple(q) for sp in json.load(open(ROOT/'web/src/city/fixtures/undercroft-rail.json')) for q in (sp['pts'][0],sp['pts'][-1])]
    def shared(p): return not any(abs(q[0]-p[0])<1 and abs(q[1]-p[1])<1 for q in mouths)
    for r in ground_rail:
        pts=r['pts']
        for (ax,az),(bx,bz) in zip(pts,pts[1:]):
            dx,dz=bx-ax,bz-az; l2=dx*dx+dz*dz or 1
            t=((X-ax)*dx+(Z-az)*dz)/l2
            near_rail|=(t>=0)&(t<=1)&(np.abs((X-ax)*dz-(Z-az)*dx)/np.sqrt(l2)<9)
        for k,(vx,vz) in enumerate(pts):
            if (k==0 or k==len(pts)-1) and not shared((vx,vz)): continue
            near_rail|=np.hypot(X-vx,Z-vz)<9
    region&=~near_rail
    # Pits: nodes enclosed by the deck that the scan left low (small gaps, a bridge corridor) join it.
    pits=ndimage.binary_fill_holes(region)&~region&~near_rail&~bld
    region|=pits
    # A calm outline (Sam, 2026-11-29: no ragged creases): close the notches along the deck's edge
    # and drop one-node spurs; the nodes the closing adds are filled from their neighbours below.
    disk=lambda r: np.hypot(*np.mgrid[-r:r+1,-r:r+1])<=r+0.01
    calm=ndimage.binary_opening(ndimage.binary_closing(region,structure=disk(2)),structure=disk(1))&~near_rail&~bld
    pits|=calm&~region
    region=calm|(region&ndimage.binary_erosion(calm,structure=disk(1)))
    # Values: the lidar surface, lightly smoothed; building interiors inside the region filled from it.
    roof=region&(surf>DECK_TOP_M)  # filled from the deck round it, like a pit
    val=np.where(region&~pits&~roof,surf,np.nan)
    fill_extra=pits|roof
    # Building footprints on or beside the deck take the deck under them (no sunken buildings).
    inside=(ndimage.binary_fill_holes(region)|ndimage.binary_dilation(region,iterations=10))&bld&~(np.isfinite(lift)&(lift<2))
    fill=(inside&~region)|fill_extra
    for _ in range(40):
        if not fill.any(): break
        avg=ndimage.generic_filter(np.nan_to_num(val,nan=0.0),np.sum,3)/np.maximum(ndimage.generic_filter(np.isfinite(val).astype(float),np.sum,3),1)
        known=ndimage.generic_filter(np.isfinite(val).astype(float),np.sum,3)>0
        new=fill&known&~np.isfinite(val)
        val[new]=avg[new]; fill&=~np.isfinite(val)
    apply=np.isfinite(val)
    # 5x5 median over the deck's own nodes only (a padded median dragged the edge down unevenly).
    med=ndimage.generic_filter(val,np.nanmedian,size=5,mode='nearest')
    val=np.where(apply&np.isfinite(med),med,val)
    # Banks: from the deck's edge down to the grade beside it, one smooth slope (a half cosine)
    # about twice as wide as the drop, 5 to 30 m, so there is no crease along the 5 m grid. Rail cuts
    # and buildings keep their own edges.
    deck=np.isfinite(val)
    dist,(ni,nj)=ndimage.distance_transform_edt(~deck,sampling=5,return_indices=True)
    top=val[ni,nj]
    drop=top-dem
    width=np.clip(2.0*drop,5,30)
    # Retaining walls (Sam, 2026-11-29): where the lidar shows a sheer edge (the ground beside the
    # deck is the lidar's own low ground) and the drop is over 6 m, the edge is a wall, not a bank.
    # Along a rail cut City draws its own straight cut walls (terrain/lost-deck.ts deckCutWalls),
    # parallel to the outer track and ending at each portal; the traced walls stay off the cut.
    # Beside a rail cut the deck runs flat out to the cut walls (deckCutWalls): low single nodes
    # there were the scan's gaps (and pockets 20 m back), and left the cut's edge a saw-tooth of pits.
    cut_side=ndimage.binary_dilation(near_rail,iterations=4)&~near_rail&~deck&~bld&(drop>0.3)&(dist<=20)
    val[cut_side]=top[cut_side]
    deck=deck|cut_side
    sheer=~deck&(drop>6)&(np.abs(surf-dem)<2)&~bld&~near_rail
    bank=~deck&~near_rail&~bld&(drop>0.3)&(dist<width)&~sheer
    t=np.clip(dist/width,0,1)
    val[bank]=dem[bank]+0.5*(1+np.cos(np.pi*t[bank]))*drop[bank]
    dead=mouths
    def at_portal(x,z):
        if not any(np.hypot(x-q[0],z-q[1])<15 for q in dead): return False
        for r in ground_rail:
            for (ax,az),(bx,bz) in zip(r['pts'],r['pts'][1:]):
                dx,dz=bx-ax,bz-az; l2=dx*dx+dz*dz or 1; tt_=min(1,max(0,((x-ax)*dx+(z-az)*dz)/l2))
                if np.hypot(ax+tt_*dx-x,az+tt_*dz-z)<7.5: return True
        return False
    apply=np.isfinite(val)
    # Bridges: the lidar surface includes the real decks (footbridges too), but City draws its own.
    # web/src/city/lost-deck.transport.test.ts measures each raised node against the decks
    # transport really draws and, with LOST_DECK_CAPS set, writes [row, col, scene y] caps: here the
    # node stays 0.2 m under the deck. Re-run fixture and test until the test passes.
    caps_path = ROOT / 'web/src/city/fixtures/lost-deck-caps.json'
    if caps_path.exists():
        caps = json.load(open(caps_path))
        for r, c, y in caps:
            if np.isfinite(val[r, c]): val[r, c] = max(min(val[r, c], y), dem[r, c])
        print('capped under bridges', len(caps))
    # Walls are traced from the final heights, after the caps: a wall beside a bridge stood to the
    # uncapped deck, metres above the capped ground it retained.
    walls=trace_walls(deck,sheer,val,dem,X,Z,b,skip=at_portal,force=lambda x,z: in_box(STADIUM_EDGE,x,z))
    print('walls',len(walls),'runs',sum(len(w) for w in walls),'vertices')
    val=snap_to_walls(val,deck,dem,walls,X,Z,STADIUM_EDGE)
    # The precinct's own bound: outside it the ground is bare, and only the walls on its line stay.
    ring=[(float(x),float(z)) for x,z in PRECINCT]
    inside_ring=MP(ring).contains_points(np.stack([X.ravel(),Z.ravel()],1)).reshape(X.shape)
    val[~inside_ring]=np.nan
    outline=MP(ring)
    lines=[[(float(x),float(z)) for x,z in line] for line in PRECINCT_WALLS]
    def own(x,z):  # a traced wall stays inside the line, or on it where the line has no wall of its own
        if any(open_distance(line,x,z)<=PRECINCT_SLACK_M+1 for line in lines): return False
        return outline.contains_point((x,z)) or edge_distance(ring,x,z)<=PRECINCT_SLACK_M
    walls=walls_within(walls,own)
    for line in PRECINCT_WALLS+WALL_EXTENSIONS: walls+=line_walls(line,val,dem,X,Z,b)
    behind=(X-CTR_MOUTH[0])*CTR_MOUTH_HEADING[0]+(Z-CTR_MOUTH[1])*CTR_MOUTH_HEADING[1]
    across=np.abs(-(X-CTR_MOUTH[0])*CTR_MOUTH_HEADING[1]+(Z-CTR_MOUTH[1])*CTR_MOUTH_HEADING[0])
    pocket=np.isfinite(val)&(behind<-1)&(behind>-40)&(across<=CTR_MOUTH_HALF_M)&(val<CTR_MOUTH_Y)
    val[pocket]=CTR_MOUTH_Y
    if caps_path.exists():
        for r, c, y in caps:
            if np.isfinite(val[r, c]): val[r, c] = max(min(val[r, c], y), dem[r, c])
    for x0,x1,z0,z1 in GWCC_FRONTS:
        away=np.hypot(np.maximum(0,np.maximum(x0-X,X-x1)),np.maximum(0,np.maximum(z0-Z,Z-z1)))
        val=np.where(np.isfinite(val),np.minimum(val,GWCC_FRONT_Y+GWCC_BANK*away),np.nan)
    apply=np.isfinite(val)
    # Never lower the drawn ground.
    val=np.where(apply,np.maximum(val,dem),np.nan)
    rows=[]
    for i in range(R_):
        cols=np.flatnonzero(np.isfinite(val[i]))
        if not len(cols): continue
        # runs of consecutive columns
        for run in np.split(cols,np.flatnonzero(np.diff(cols)>1)+1):
            rows.append([int(i),int(run[0]),[int(round((val[i,c]+Z0)*10)) for c in run]])
    out={'version':1,'board':'downtown','gridSha256':m['sha256'],'stepM':5,'walls':walls,'snapped':list(STADIUM_EDGE),
         'source':'USGS 3DEP GA_Statewide_B2_2018 EPT, classes 2/6/17, 25th percentile per 5 m node (pipeline/scripts/lost_deck.py)',
         'units':'NAVD88 decimetres, absolute','rows':rows}
    p=FIXTURE
    json.dump(out,open(p,'w'),separators=(',',':'))
    print('nodes',int(apply.sum()),'core',int(core.sum()),'rows',len(rows),'bytes',len(open(p).read()))


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    steps = {'scan': [scan], 'sites': [sites], 'fixture': [fixture], 'all': [scan, sites, fixture]}
    for step in steps[sys.argv[1] if len(sys.argv) > 1 else 'all']: step()
