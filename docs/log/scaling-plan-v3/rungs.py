"""Tiles on screen per zoom rung for a quadtree with a distance/size refine rule (docs/scaling-plan-v3.md §3.3).
Run: python3 docs/log/scaling-plan-v3/rungs.py
Camera as City's: 22 deg vertical FOV, tilt from vertical, orbit distance, fog far = 3 x orbit.
Counts leaves of the selected cut that meet the view's ground footprint (flat ground model)."""
import math, random

FOV = 22.0
ROOT = 51200.0
LEAF = 800.0
SQ = 35200.0  # the square, centred in the root for the count


def footprint(d, tilt, aspect, n=24):
    """Ground polygon (x right, z forward from the eye's nadir) the view sees, clipped at fog 3d."""
    h = d * math.cos(math.radians(tilt))
    tv = math.tan(math.radians(FOV / 2))
    th = tv * aspect
    pts = []
    # view axis: pitched down by (90 - tilt) from horizontal
    pitch = math.radians(90 - tilt)
    def ray(u, v):
        # camera space: forward f, right r, up u
        fx, fy, fz = 0.0, -math.sin(pitch), math.cos(pitch)
        ux, uy, uz = 0.0, math.cos(pitch), math.sin(pitch)
        dirx = u * th
        diry = fy + v * tv * uy
        dirz = fz + v * tv * uz
        if diry >= -1e-6:
            t = 3 * d * 4
        else:
            t = h / -diry
        # clip by view depth (fog far = 3d): depth = t (since forward component is 1)
        t = min(t, 3 * d)
        return (dirx * t, dirz * t)
    for i in range(n + 1):
        pts.append(ray(-1 + 2 * i / n, -1))
    for i in range(n + 1):
        pts.append(ray(1, -1 + 2 * i / n))
    for i in range(n + 1):
        pts.append(ray(1 - 2 * i / n, 1))
    for i in range(n + 1):
        pts.append(ray(-1, 1 - 2 * i / n))
    return h, pts


def area(poly):
    a = 0
    for i in range(len(poly)):
        x1, z1 = poly[i]; x2, z2 = poly[(i + 1) % len(poly)]
        a += x1 * z2 - x2 * z1
    return abs(a) / 2


def inside(poly, x, z):
    c = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, zi = poly[i]; xj, zj = poly[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi:
            c = not c
        j = i
    return c


def _cross(ax, az, bx, bz, cx, cz):
    return (bx - ax) * (cz - az) - (bz - az) * (cx - ax)


def _segs_meet(a, b, c, d):
    d1 = _cross(c[0], c[1], d[0], d[1], a[0], a[1]); d2 = _cross(c[0], c[1], d[0], d[1], b[0], b[1])
    d3 = _cross(a[0], a[1], b[0], b[1], c[0], c[1]); d4 = _cross(a[0], a[1], b[0], b[1], d[0], d[1])
    return (d1 > 0) != (d2 > 0) and (d3 > 0) != (d4 > 0)


def box_hits(poly, bb, x0, z0, s):
    """Exact test: the tile's square meets the view's ground polygon."""
    if x0 > bb[2] or x0 + s < bb[0] or z0 > bb[3] or z0 + s < bb[1]:
        return False
    for (px, pz) in poly:
        if x0 <= px <= x0 + s and z0 <= pz <= z0 + s:
            return True
    corners = [(x0, z0), (x0 + s, z0), (x0 + s, z0 + s), (x0, z0 + s)]
    if any(inside(poly, cx, cz) for (cx, cz) in corners):
        return True
    n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        for j in range(4):
            if _segs_meet(a, b, corners[j], corners[(j + 1) % 4]):
                return True
    return False


def select(h, poly, eye, K, counts, x0, z0, s, bb):
    if not box_hits(poly, bb, x0, z0, s):
        return
    dx = max(x0 - eye[0], 0, eye[0] - (x0 + s)); dz = max(z0 - eye[1], 0, eye[1] - (z0 + s))
    r = math.sqrt(dx * dx + dz * dz + h * h)
    if s > LEAF and r < K * s:
        hs = s / 2
        for (a, b) in ((0, 0), (hs, 0), (0, hs), (hs, hs)):
            select(h, poly, eye, K, counts, x0 + a, z0 + b, hs, bb)
    else:
        lvl = int(round(math.log2(s / LEAF)))
        counts[lvl] = counts.get(lvl, 0) + 1


def run(name, aspect, K, rungs, trials=3000, tilts=(35, 55, 70, 70)):
    random.seed(7)
    print(f"\n{name}: aspect {aspect:.3f}, refine while eye distance < {K} x tile size")
    for label, d in rungs:
        worst = None; worst_total = -1; mean_total = 0; amin = 1e30; amax = 0
        for t in range(trials):
            tilt = random.choice(tilts)
            bearing = random.uniform(0, 2 * math.pi)
            ox, oz = random.uniform(-LEAF * 4, LEAF * 4), random.uniform(-LEAF * 4, LEAF * 4)
            h, poly = footprint(d, tilt, aspect)
            a = area(poly) / 1e6
            amin = min(amin, a); amax = max(amax, a)
            cb, sb = math.cos(bearing), math.sin(bearing)
            # The orbit target sits near the root's centre; the eye stands back from it along the heading.
            back = d * math.sin(math.radians(tilt))
            eye = (ROOT / 2 + ox + sb * back, ROOT / 2 + oz - cb * back)
            wp = [(eye[0] + x * cb - z * sb, eye[1] + x * sb + z * cb) for (x, z) in poly]
            bb = (min(p[0] for p in wp), min(p[1] for p in wp), max(p[0] for p in wp), max(p[1] for p in wp))
            counts = {}
            select(h, wp, eye, K, counts, 0, 0, ROOT, bb)
            total = sum(counts.values()); mean_total += total
            if total > worst_total:
                worst_total = total; worst = (tilt, dict(sorted(counts.items())))
        print(f"  {label:>12} orbit {d/1000:6.1f} km  ground in view {amin:8.2f}-{amax:8.2f} km2  tiles mean {mean_total/trials:5.1f} worst {worst_total:3d} at tilt {worst[0]} by level {worst[1]}")


def fit_orbit(aspect, tilt=35.0, bearing=15.0, margin=1.08):
    """Smallest orbit (m) at which the square's four corners are inside the view, times a margin."""
    tv = math.tan(math.radians(FOV / 2)); th = tv * aspect
    pitch = math.radians(90 - tilt); b = math.radians(bearing)
    def fits(d):
        h = d * math.cos(math.radians(tilt)); back = d * math.sin(math.radians(tilt))
        for (cx, cz) in ((-SQ / 2, -SQ / 2), (SQ / 2, -SQ / 2), (SQ / 2, SQ / 2), (-SQ / 2, SQ / 2)):
            # rotate the corner into the camera's ground frame (x right, z forward), eye at z = -back
            x = cx * math.cos(b) - cz * math.sin(b); z = cx * math.sin(b) + cz * math.cos(b) + back
            depth = z * math.cos(pitch) + h * math.sin(pitch)
            up = z * math.sin(pitch) - h * math.cos(pitch)
            if depth <= 0 or abs(x) > depth * th or abs(up) > depth * tv:
                return False
        return True
    lo, hi = 1e3, 2e6
    for _ in range(60):
        mid = (lo + hi) / 2
        if fits(mid): hi = mid
        else: lo = mid
    return hi * margin


phone = 384 / 692
desk = 1440 / 900
whole_desk = fit_orbit(desk)
whole_phone = fit_orbit(phone)
print('whole-square orbit (35 deg tilt, 15 deg bearing, 8% margin): desktop', round(whole_desk), 'phone(A16)', round(whole_phone), ' portrait phone 411x891', round(fit_orbit(411 / 891)))
f_a16 = 346 / math.tan(math.radians(11)); f_desk = 450 / math.tan(math.radians(11))
print('focal px: A16', round(f_a16), 'desktop CSS', round(f_desk), 'device', round(f_desk * 2))
for thing, m in (('person 1.7 m', 1.7), ('car 4.5 m', 4.5), ('train car 23 m', 23), ('6-car train 137 m', 137)):
    print(f"  {thing}: A16 px at 0.3/1/3/10/100 km:", [round(m / r * f_a16, 1) for r in (300, 1000, 3000, 10000, 100000)],
          ' 3 px at', round(m * f_a16 / 3), 'm (A16),', round(m * f_desk * 2 / 3), 'm (desktop device px)')
R = [('300 m', 300), ('1 km', 1000), ('3 km', 3000), ('10 km', 10000)]
run('Low, A16 384x692', phone, 1.25, R + [('whole square', whole_phone)])
run('High, 1440x900', desk, 2.5, R + [('whole square', whole_desk)])
# The opening shots: 1,287 m at a 67-70 degree tilt on a desktop; a portrait phone backs off by up to 3x (opening-shots.ts).
run('Low opener, A16', phone, 1.25, [('opener', 1287 * min(3, 1.6 / phone)), ('full board', 23000)], tilts=(67, 70))
run('Low opener, A16, K=2.5', phone, 2.5, [('opener', 1287 * min(3, 1.6 / phone))], tilts=(67, 70))
run('Low full board, A16', phone, 1.25, [('full board', 23000)], tilts=(35,))
run('High opener', desk, 2.5, [('opener', 1287)], tilts=(67, 70))
run('High full board', desk, 2.5, [('full board', 20000)], tilts=(35,))
