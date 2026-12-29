"""Where GA 400's retaining walls stand and how high they are. Writes walls.json for mainline_pack.py.

    python walls.py SURVEY.tif

The strip's corrected ground (tile_ground.py) is flat to about 8 m from each road's centre and then steps up to
the uncut bank. Each wall stands just behind the kit's guard, and a grass top reaches from it back to the bank,
so the bare step is never seen. Free ends run down into the ground. Lines and heights follow the ground. Tier: inferred.
"""
import csv
import json
import sys
from pathlib import Path

import numpy as np
import rasterio

HERE = Path(__file__).parent
sys.path.append(str(HERE.parents[1]/'scripts'))
import downtown_terrain as dt  # noqa: E402
from tile_ground import TABLE, correct  # noqa: E402

LEFT, TOP = -1120, -11420       # the strip's halo grid
SPANS = [(1255, 1850), (1850, 2045), (2045, 2200), (2440, 2930)]  # banks, tunnel, Peachtree, Lenox Road
FACE = 7.6                      # metres from the road's centre. The kit's guard ends at 7.2
OUT = 28                        # how far the step can reach
LEAST = 1.2                     # a lower step reads as a bank
SAME = .15                      # corrected and surveyed ground agree within this
STEEP = .85                     # rise per metre, about 40 degrees
COVER, REAR = .12, .02          # the grass top clears the ground by this much, and meets the bank at its back
TAPER, SLOPE, STEP = 12, 2.5, 3  # a free end runs down over 12 m or 2.5 times its height, in 3 m steps
LID = (1840, 2060)              # the Financial Center meets these ends


def ground(path):
    """The survey, and the survey with GA 400's cut in it."""
    xx, zz = np.meshgrid(np.arange(LEFT, 3621, 5), np.arange(TOP, -6379, 5))
    with rasterio.open(path) as src:
        dem = dt.pack(dt.read_ground(src, xx, zz)).astype(float)
    # Only the cut itself. The rail embankments further south need the bake's graded ground, not the bare survey.
    table = json.loads(TABLE.read_text())
    table['runs'] = [r for r in table['runs'] if r['id'].startswith(('GA 400', 'Red median'))]
    return dem/10, correct(dem, LEFT, TOP, table)/10


def sample(grid, x, z):
    """The drawn surface: two triangles a cell, split from northwest to southeast."""
    u, v = (np.asarray(x)-LEFT)/5, (np.asarray(z)-TOP)/5
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    u, v = u-i, v-j
    return (grid[j, i]*(1-np.maximum(u, v))+grid[j+1, i+1]*np.minimum(u, v)
            + grid[j, i+1]*np.maximum(u-v, 0)+grid[j+1, i]*np.maximum(v-u, 0))


def profile(r, run, old, new):
    """One station: the road level, how far out the cut reaches, the bank there, and the lowest top that hides it."""
    sign = -1 if run == 'sb' else 1
    off = np.arange(FACE, OUT+.1, .25)
    at = lambda o: (r['x']-r['tz']*(r[run+'_off']+sign*o), r['z']+r['tx']*(r[run+'_off']+sign*o))
    a, b = sample(old, *at(off)), sample(new, *at(off))
    # Our cut, and any bank the survey itself shows steeper than STEEP. Between two walls it needs one too.
    cut = np.flatnonzero((np.abs(a-b) > SAME) | (np.gradient(b, off) > STEEP))
    if len(cut):                    # not a separate bank further out
        cut = cut[:np.flatnonzero(np.r_[np.diff(off[cut]) > 2, True])[0]+1]
    far = off[min(cut[-1]+1, len(off)-1)] if len(cut) else FACE
    return dict(s=r['s'], y=r[run+'_y'], reach=float(far), off=off, ground=b, at=at)


def between(rows, s):
    """The survey at any station."""
    k = min(max(int(np.searchsorted([r['s'] for r in rows], s)), 1), len(rows)-1)
    a, b = rows[k-1], rows[k]
    t = (s-a['s'])/(b['s']-a['s'])
    return {key: a[key]+(b[key]-a[key])*t for key in a if key in b}


def taper(rows, run, end, way, old, new):
    """Points past a wall's free end, where its top comes down to the ground."""
    s, _, _, y, top, x, z, _ = end
    near = min(rows, key=lambda r: abs(r['s']-s))
    sign = -1 if run == 'sb' else 1
    back = sign*((z-near['z'])*near['tx']-(x-near['x'])*near['tz'])-sign*near[run+'_off']
    n = int(np.ceil(max(TAPER, SLOPE*(top-y))/STEP))
    for k in range(1, n+1):
        at = s+way*k*STEP
        if not rows[0]['s'] <= at <= rows[-1]['s']:
            return
        p = profile(between(rows, at), run, old, new)
        left = 1-k/n
        wide = FACE+(back-FACE)*(.1+.9*left)
        front, rear = (float(np.interp(o, p['off'], p['ground'])) for o in (FACE, wide))
        # The last point lies just under the ground.
        yield [round(float(v), 2) for v in (at, *p['at'](FACE), p['y'], max(p['y']+(top-y)*left, front+COVER*left-.05*(k == n)),
                                            *p['at'](wide), rear+REAR-.05*(k == n))]


def main(path):
    old, new = ground(path)
    with (HERE/'median.csv').open() as f:
        rows = [{k: float(v) for k, v in r.items() if v and not k.endswith('tier')} for r in csv.DictReader(f)]
    out = []
    for run in ('sb', 'nb'):
        for lo, hi in SPANS:
            some = [profile(r, run, old, new) for r in rows if lo <= r['s'] <= hi and run+'_y' in r and run+'_off' in r]
            reach = np.array([p['reach'] for p in some])
            # Smooth the back edge outwards, so the top does not zigzag from one 5 m cell to the next.
            wide = np.array([reach[max(0, i-2):i+3].max() for i in range(len(some))])+.75
            bank = np.array([np.interp(w, p['off'], p['ground']) for w, p in zip(wide, some)])
            rise = np.array([b-p['y'] for b, p in zip(bank, some)])
            on = (rise > LEAST) & (reach > FACE)
            # A gap of up to three stations is a dip in one wall.
            for i in range(1, len(on)):
                for j in range(i+1, min(i+4, len(on))):
                    if on[i-1] and on[j] and (rise[i:j] > .5).all():
                        on[i:j] = True
            edge = np.flatnonzero(np.diff(np.r_[0, on.astype(int), 0]))
            for a, b in zip(edge[::2], edge[1::2]):
                if b-a < 3:
                    continue
                low = []
                for p, w, h in zip(some[a:b], wide[a:b], bank[a:b]):
                    inside = (p['off'] > FACE+.2) & (p['off'] < w)
                    t = (p['off'][inside]-FACE)/(w-FACE)
                    need = (p['ground'][inside]+REAR+COVER*(1-t)-(h+REAR)*t)/(1-t)
                    low.append(max(p['y']+.75*(h-p['y']), need.max()))
                low = np.array(low)
                top = np.array([low[max(0, i-1):i+2].max() for i in range(len(low))])
                line = [[round(float(v), 2) for v in (p['s'], *p['at'](FACE), p['y'], t, *p['at'](w), h+REAR)]
                        for p, t, w, h in zip(some[a:b], top, wide[a:b], bank[a:b])]
                own = [r for r in rows if run+'_y' in r and run+'_off' in r]
                free = lambda q: not LID[0] < q[0] < LID[1]
                before = [*taper(own, run, line[0], -1, old, new)][::-1] if free(line[0]) else []
                after = [*taper(own, run, line[-1], 1, old, new)] if free(line[-1]) else []
                out.append(dict(run=run, points=[*before, *line, *after]))
                q = out[-1]['points']
                print(run, q[0][0], q[-1][0], 'rows', len(q), 'wall', round(min(k[4]-k[3] for k in q), 1), 'to',
                      round(max(k[4]-k[3] for k in q), 1), 'top reaches back', round(float(max(wide[a:b]))-FACE, 1))
    (HERE/'walls.json').write_text(json.dumps(dict(
        about='GA 400 retaining walls. Each point: station, wall x, z, road level, wall top, then the back of the '
              'planted top x, z, level. NAVD88. Generated by pipeline/prototypes/ga400/walls.py. Tier: inferred.',
        walls=out), separators=(',', ':'))+'\n')


if __name__ == '__main__':
    main(*sys.argv[1:])
