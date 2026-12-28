"""Section along the Red Line and GA 400: the baked strip ground now, and the ground the rebake should give.

python section.py WORLD TRACK OUT
WORLD is a strip bake's `world` folder, TRACK the track owner's buckhead-track.json, OUT a folder.
Reads only. "Corrected" applies the rule in `corrected` to the 5 m grid nodes in memory and samples
the result between them, so it shows what the grid can hold. It is not a bake.
"""
import csv
import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

HERE = Path(__file__).parent
UNDER = .2          # ground sits this far under a bed or tread, so grid rounding never shows through
MOUTH, SPAN, DECK, BANK = -8106, (-8247, -8282), -8659, (-9478, -9758)   # bore mouth, two bridges, walled bank
ROAD, RAIL = 14.2, 8   # reach of each claim: half a 14.25 m road plus one grid diagonal, and the ballast pair plus slack


class Ground:
    """The packed 5 m strip grid: 800 m leaves, decimetres NAVD88."""
    def __init__(self, folder):
        self.folder, self.leaves = Path(folder), {}

    def __call__(self, x, z):
        i, j = math.floor((x+30600)/800), math.floor((z+32100)/800)
        if (i, j) not in self.leaves:
            path = self.folder/f'0-{i}-{j}.raw'
            self.leaves[i, j] = None
            if path.exists():
                a = np.fromfile(path, '<i2')
                self.leaves[i, j] = a[:a.size//4].reshape(161, -1)*.1
        g = self.leaves[i, j]
        if g is None:
            return math.nan
        u, v = (x+30600-800*i)/5, (z+32100-800*j)/5
        a, b = min(int(u), g.shape[1]-2), min(int(v), 159)
        u, v = u-a, v-b
        return float((g[b, a]*(1-u)+g[b, a+1]*u)*(1-v)+(g[b+1, a]*(1-u)+g[b+1, a+1]*u)*v)


def kind(z):
    if z > MOUTH:
        return 'bore'
    if SPAN[1] < z < SPAN[0] or BANK[0] < z < DECK:
        return 'deck'
    return 'bank' if BANK[1] < z <= BANK[0] else 'open'


def corrected(ground, rows, smooth=True):
    """Ground after the rule, sampled like the real grid. The lowest claim on a node wins.

    A road claims every node of every cell it touches. The walled bank claims nothing: its walls
    stand 1 to 3 m from the road, which a 5 m grid cannot hold, so the bank is built as a mesh.
    Smooth: on open track beside the road, the rail never claims more than the lower road. Otherwise nodes alternate
    between bed and road level and the median ripples.
    """
    def dense(points, level):
        p, y = np.array(points), np.array(level)
        n, i = np.arange(0, len(p)-1, .1), np.arange(len(p))
        return cKDTree(np.c_[np.interp(n, i, p[:, 0]), np.interp(n, i, p[:, 1])]), np.interp(n, i, y)
    claims = []
    for k in ('sb', 'nb'):
        on = [r for r in rows if not math.isnan(r.get(k, math.nan))]
        claims.append(dense([(r['x']-r['tz']*r[k+'_off'], r['z']+r['tx']*r[k+'_off']) for r in on], [r[k] for r in on]))
    rail, bed = dense([(r['x'], r['z']) for r in rows], [np.nanmin([r['bed'], *(r.get(k, math.nan) for k in ('sb', 'nb') if smooth and kind(r['z']) == 'open')]) for r in rows])
    nodes = {}

    def node(a, b):
        if (a, b) not in nodes:
            x, z = a*5., b*5.
            y, want = ground(x, z), []
            for tree, level in claims:
                d, i = tree.query((x, z))
                if d <= ROAD:
                    want.append(level[i]-UNDER)
            d, i = rail.query((x, z))
            what = kind(rail.data[i][1])
            if d <= RAIL and what == 'open':
                want.append(bed[i]-UNDER)
            elif d <= RAIL and what == 'deck' and not want:
                want.append(min(y, bed[i]-UNDER))
            nodes[a, b] = round(min(want), 1) if want else y
        return nodes[a, b]

    def at(x, z):
        u, v = x/5, z/5
        a, b = math.floor(u), math.floor(v)
        u, v = u-a, v-b
        return (node(a, b)*(1-u)+node(a+1, b)*u)*(1-v)+(node(a, b+1)*(1-u)+node(a+1, b+1)*u)*v
    return at


def main(world, track, out):
    ground, num = Ground(world), lambda v: float(v) if v else math.nan
    rows = []
    with (HERE/'median.csv').open() as f:
        table = [{k: v if k.endswith('tier') else num(v) for k, v in r.items()} for r in csv.DictReader(f)]
    # South of station 0 the two tracks are the North Line. Follow the northbound one back into the bore.
    red = np.array(json.loads(Path(track).read_text())['RED'][1])
    red = red[red[:, 1] >= table[0]['z']]
    red = np.vstack([red, [table[0]['x'], table[0]['z'], table[0]['e_bed']]])
    along = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(red[:, :2], axis=0).T))])
    along -= along[-1]
    for s in np.arange(math.ceil(along[0]/10)*10, 0, 10):
        x, z, bed = (np.interp(s, along, red[:, i]) for i in range(3))
        rows.append(dict(s=int(s), x=x, z=z, bed=bed))
    for r in table:
        bed = r['design_bed']
        if math.isnan(bed):
            bed = np.nanmean([r['w_bed'], r['e_bed']])
        rows.append(dict(s=int(r['s']), x=r['x'], z=r['z'], bed=bed, tx=r['tx'], tz=r['tz'],
                         sb=r['sb_y'], sb_off=r['sb_off'], nb=r['nb_y'], nb_off=r['nb_off']))
    after, rough = corrected(ground, rows), corrected(ground, rows, smooth=False)
    for r in rows:
        r['kind'] = kind(r['z'])
        r['now'] = ground(r['x'], r['z'])
        r['new'], r['rough'] = after(r['x'], r['z']), rough(r['x'], r['z'])
        for k in ('sb', 'nb'):
            if not math.isnan(r.get(k, math.nan)):
                off = r[k+'_off']
                r[k+'_now'], r[k+'_new'] = (f(r['x']-r['tz']*off, r['z']+r['tx']*off) for f in (ground, after))
                # The whole width has to stay clear, not only the centre.
                edge = max(after(r['x']-r['tz']*(off+d), r['z']+r['tx']*(off+d)) for d in (-7, -3.5, 0, 3.5, 7))
                if edge > r[k]:
                    print(f'ground {edge-r[k]:.2f} m above the {k} road at station {r["s"]}')
    names = 's x z kind bed now new sb sb_now sb_new nb nb_now nb_new'.split()
    head = 'station x z rail_is rail_bed rail_ground_now rail_ground_new west_road west_ground_now west_ground_new east_road east_ground_now east_ground_new'
    with (out/'section.csv').open('w') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(head.split())
        for r in rows:
            cells = [r.get(k, '') for k in names]
            w.writerow([f'{v:.2f}' if isinstance(v, float) and not math.isnan(v) else '' if isinstance(v, float) else v for v in cells])
    draw(rows, out)
    ripple(rows, out)


def draw(rows, out):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    plt.rcParams.update({'font.size': 12, 'axes.spines.top': False, 'axes.spines.right': False})
    get = lambda k: np.array([r.get(k, math.nan) for r in rows], float)
    s, now, new, bed = get('s'), get('now'), get('new'), get('bed')
    fig, ax = plt.subplots(3, 1, figsize=(20, 19), sharex=True, height_ratios=[55, 34, 34], layout='constrained')
    NOW, NEW, RAIL, WEST, EAST = '#b0552b', '#2f7d4f', '#1f4e9e', '#555555', '#999999'

    def fill(a, x, lo, hi):
        a.fill_between(x, lo, hi, where=hi > lo, color=NEW, alpha=.18, lw=0, label='ground to add')
        a.fill_between(x, lo, hi, where=hi < lo, color=NOW, alpha=.25, lw=0, label='ground to cut')

    a = ax[0]
    fill(a, s, now, new)
    bank = np.array([r['kind'] == 'bank' for r in rows])
    a.fill_between(s, new, bed, where=bank, facecolor='none', edgecolor=RAIL, hatch='//', alpha=.5, lw=0, label='bank: built with the track, not by the ground')
    a.plot(s, now, color=NOW, lw=2, label='ground now, under the rail midline (baked strip)')
    a.plot(s, new, color=NEW, lw=2.2, ls=(0, (5, 2)), label='ground corrected (computed on the 5 m grid)')
    a.plot(s, bed, color=RAIL, lw=2.6, label='Red Line bed')
    a.plot(s, get('sb'), color=WEST, lw=1.6, label='GA 400 west road')
    a.plot(s, get('nb'), color=EAST, lw=1.6, label='GA 400 east road')
    a.set_ylim(249, 304)
    a.legend(loc='lower right', ncol=2, frameon=False)
    a.set_title('Under the rail', loc='left', weight='bold')
    # Shade the structures from the rows themselves, so the picture cannot drift from the rule.
    names = {'bore': 'North Line bores\n(ground stays)', 'deck': 'Canterbury deck\n(ground stays)'}
    kinds, i = [r['kind'] for r in rows], 0
    while i < len(rows):
        j = i
        while j+1 < len(rows) and kinds[j+1] == kinds[i]:
            j += 1
        if kinds[i] in names:
            a.axvspan(s[i], s[j], color='k', alpha=.05, lw=0)
            a.text((s[i]+s[j])/2, 303, names[kinds[i]] if s[j]-s[i] > 100 else 'bridge', ha='center', va='top', fontsize=11)
        i = j+1
    for lo, hi, text in ((890, 1190, 'walled bank\n(built with the track)'), (1855, 2030, 'Financial\nCenter'), (2230, 2390, 'Buckhead\nplatforms')):
        a.axvspan(lo, hi, color='k', alpha=.09 if lo == 890 else .05, lw=0)
        a.text((lo+hi)/2, 303, text, ha='center', va='top', fontsize=11)
    for x, y, text in ((1300, 298.5, 'NS and Gold over'), (1480, 296, 'Bynum over'), (2110, 296, 'Peachtree over'), (2640, 296, 'Lenox Road over')):
        a.plot([x, x], [265, y], color='k', alpha=.25, lw=1)
        a.text(x, y+.3, text, ha='center', va='bottom', fontsize=11)
    for i in (np.argmin(abs(s-r)) for r in (-1100, 0, 530, 1000, 1240, 1650, 2310, 2700, 3000)):
        a.annotate(f'{bed[i]:.1f}', (s[i], bed[i]), xytext=(0, 9), textcoords='offset points', ha='center', color=RAIL, fontsize=11)
    for b, k, name in ((ax[1], 'sb', 'west'), (ax[2], 'nb', 'east')):
        fill(b, s, get(k+'_now'), get(k+'_new'))
        b.plot(s, get(k+'_now'), color=NOW, lw=2, label='ground now, under the road')
        b.plot(s, get(k+'_new'), color=NEW, lw=2.2, ls=(0, (5, 2)), label='ground corrected')
        b.plot(s, get(k), color=WEST, lw=1.6, label=f'GA 400 {name} road')
        b.set_ylim(265, 299)
        b.set_title(f'Under the {name} road', loc='left', weight='bold')
        for lo, hi, text in ((1850, 2045, 'tunnel: walls\nand lid'), (2065, 2155, 'walls')):
            b.axvspan(lo, hi, color='k', alpha=.06, lw=0)
            b.text((lo+hi)/2, 279.5, text, ha='center', va='top', fontsize=11)
        b.legend(loc='lower right', ncol=2, frameon=False)
    # The largest error in each stretch that needs work.
    for b, now_k, new_k, spans in ((ax[0], 'now', 'new', ((-560, -300), (1980, 2220))),
                                   (ax[1], 'sb_now', 'sb_new', ((1850, 2030), (2060, 2160), (2220, 2400), (2560, 2720))),
                                   (ax[2], 'nb_now', 'nb_new', ((1850, 2060), (2090, 2160), (2220, 2400), (2560, 2720)))):
        if b is ax[0]:
            i = int(np.argmin(abs(s-900)))
            b.annotate(f'bank {bed[i]-now[i]:.1f} m high', (s[i], (bed[i]+now[i])/2), xytext=(-40, 0), textcoords='offset points', ha='right', va='center',
                       weight='bold', color=RAIL, arrowprops=dict(arrowstyle='-', color='k', lw=.8))
        d = get(new_k)-get(now_k)
        for lo, hi in spans:
            k = np.where((s >= lo) & (s <= hi))[0]
            i = k[np.nanargmax(abs(d[k]))]
            up = d[i] > 0
            b.annotate(f'{"add" if up else "cut"} {abs(d[i]):.1f} m', (s[i], get(now_k)[i]), xytext=(0, -40 if up else 22),
                       textcoords='offset points', ha='center', weight='bold', color=NEW if up else NOW,
                       arrowprops=dict(arrowstyle='-', color='k', lw=.8))
        b.grid(axis='y', alpha=.25)
        b.set_ylabel('metres, NAVD88')
    ax[2].set_xlabel('metres along the Red Line from the Canterbury split (south, North Line bores, to the left; Buckhead strip edge to the right)')
    ax[2].set_xlim(s[0], s[-1])
    fig.canvas.draw()
    box = ax[0].get_window_extent()
    stretch = box.height/np.ptp(ax[0].get_ylim())/(box.width/np.ptp(ax[0].get_xlim()))
    fig.suptitle('Red Line and GA 400 section: strip ground before and after the rebake', x=.01, ha='left', fontsize=20, weight='bold')
    fig.text(.01, -.012, f'Heights stretched {stretch:.0f} times. Ground now: the Resurgens strip bake. Corrected ground is computed, not baked. Levels: USGS 3DEP 2018 survey; '
             'bore levels and stretches under buildings and bridges are inferred.\nRoads are drawn only where they run beside the Red Line (from station 330 west, 410 east). '
             'Map lines © OpenStreetMap contributors.', fontsize=12, va='top')
    fig.savefig(out/'section.png', dpi=100, bbox_inches='tight', facecolor='white')


def ripple(rows, out):
    """The two stretches where the grid rippled, before and after the smoothing rule."""
    import matplotlib.pyplot as plt
    get = lambda k: np.array([r.get(k, math.nan) for r in rows], float)
    s = get('s')
    fig, ax = plt.subplots(2, 1, figsize=(16, 11), layout='constrained')
    for a, (lo, hi) in zip(ax, ((1190, 1500), (2550, 3040))):
        m = (s >= lo) & (s <= hi)
        a.plot(s[m], get('bed')[m], color='#1f4e9e', lw=2.6, label='Red Line bed (what trains follow)')
        a.plot(s[m], get('rough')[m], color='#b0552b', lw=2, label='corrected ground before smoothing')
        a.plot(s[m], get('new')[m], color='#2f7d4f', lw=2.4, label='corrected ground, smoothed')
        a.plot(s[m], np.fmin(get('sb'), get('nb'))[m], color='#777777', lw=1.4, label='lower of the two roads')
        a.set_title(f'Stations {lo} to {hi}', loc='left', weight='bold')
        a.set_ylabel('metres, NAVD88')
        a.grid(axis='y', alpha=.25)
        a.margins(x=0)
    ax[0].legend(loc='upper left', frameon=False)
    ax[1].set_xlabel('metres along the Red Line from the Canterbury split')
    fig.suptitle('Ground under the rail, before and after smoothing', x=.01, ha='left', fontsize=18, weight='bold')
    fig.savefig(out/'smoothing.png', dpi=100, facecolor='white')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], Path(sys.argv[3]))
