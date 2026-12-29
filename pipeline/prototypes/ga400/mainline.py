"""Write the road kit's input for the GA 400 mainline: mapped ways with the agreed levels, over the corrected ground.

python mainline.py WORLD OUT
WORLD is a strip bake. Its ground is corrected in memory by the bake's own code. OUT is a scratch file.
"""
import csv
import json
import sys
from pathlib import Path

import numpy as np

from section import Corrected, Ground

HERE = Path(__file__).parent
BOUNDS = dict(minX=1900, maxX=3100, minZ=-11300, maxZ=-7200)


def chain(ways, first):
    """Way ids from `first` onward, following shared end nodes along the mainline."""
    order = [first]
    while True:
        end = ways[order[-1]]['pts'][-1]
        following = [k for k, w in ways.items() if w['pts'][0] == end and k not in order]
        if len(following) != 1:
            return order
        order.append(following[0])


def main(world, out):
    source = json.loads((HERE/'study.json').read_text())['ways']
    ways = {k: w for k, w in source.items() if w['road'] == 'GA 400' and not w['link']}
    with (HERE/'carriageways.csv').open() as f:
        rows = list(csv.DictReader(f))
    result, roads = {}, []
    for run, first in (('sb', '678209707'), ('nb', '38985097')):
        line = np.array([[float(r[k]) for k in ('x', 'z', 'tread')] for r in rows if r['run'] == run])
        for key in chain(ways, first):
            w = ways[key]
            a, b = np.array(w['pts'][0]), np.array(w['pts'][-1])
            i, j = (int(np.hypot(*(line[:, :2]-p).T).argmin()) for p in (a, b))
            inner = line[min(i, j):max(i, j)+1]
            inner = inner if i <= j else inner[::-1]
            inner = inner[[np.hypot(*(p[:2]-q)) > 3 for p in inner for q in (a,)]] if len(inner) else inner
            inner = inner[[np.hypot(*(p[:2]-b)) > 3 for p in inner]] if len(inner) else inner
            level = lambda p: float(np.interp(-p[1], -line[np.argsort(-line[:, 1]), 1], line[np.argsort(-line[:, 1]), 2]))
            pts = [[*map(float, a), level(a)], *inner.tolist(), [*map(float, b), level(b)]]
            pts = [p for p in pts if BOUNDS['minZ']-60 < p[1]]
            result[key] = {**w, 'pts': [[round(v, 3) for v in p[:2]] for p in pts]}
            roads.append(dict(way=int(key), cls='motorway', kind='bridge', name=w.get('name'), rampApproach=w['kind'] != 'bridge',
                              span=w['kind'] == 'bridge', run=run, pts=result[key]['pts'], deckNavd88M=[round(p[2], 3) for p in pts]))
    ground = Corrected(Ground(world))
    b = BOUNDS
    xs, zs = np.arange(b['minX'], b['maxX']+1, 5), np.arange(b['minZ'], b['maxZ']+1, 5)
    heights = [round((ground(x, min(z, -7650)) if False else ground(x, z))*100-25000) for z in zs for x in xs]
    manifest = dict(version=1, bounds=b, vertical=dict(crs='EPSG:5703', sceneZeroNavd88M=323.8),
                    encoding='signed int16 little-endian', scaleM=.01, offsetM=250, noData=-32768,
                    rows=len(zs), cols=len(xs), stepM=5, sha256='ga400-mainline')
    Path(out).write_text(json.dumps(dict(ways=result, patches=dict(mainline=dict(manifest=manifest, heights=heights, roads=roads, rail=[])))))
    print({r['way']: (r['run'], len(r['pts']), r['span']) for r in roads})


if __name__ == '__main__':
    main(*sys.argv[1:])
