"""Write the road kit's input for the GA 400 mainline: mapped ways with the agreed levels, over the corrected ground.

python mainline.py WORLD OUT
WORLD is a strip bake. Its ground is corrected in memory by the bake's own code. OUT is a scratch file.
"""
import csv
import json
import sys
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point

from section import Corrected, Ground

HERE = Path(__file__).parent
BOUNDS = dict(minX=1900, maxX=3100, minZ=-11300, maxZ=-6850)


def mainline():
    """Both carriageways' mapped ways in driving order."""
    axes = json.loads((HERE/'axes.json').read_text())
    ways = {k: v for k, v in axes.items() if v['tags'].get('highway') == 'motorway' and v['tags'].get('ref') == 'GA 400'}
    north = lambda k: -ways[k]['pts'][0][1]
    south = lambda k: ways[k]['pts'][-1][1] > ways[k]['pts'][0][1]
    return ways, {'sb': sorted(filter(south, ways), key=north, reverse=True),
                  'nb': sorted((k for k in ways if not south(k)), key=north)}


def main(world, out):
    ways, order = mainline()
    with (HERE/'carriageways.csv').open() as f:
        rows = list(csv.DictReader(f))
    result, roads = {}, []
    for run, keys in order.items():
        line = np.array([[float(r[k]) for k in ('x', 'z', 'tread')] for r in rows if r['run'] == run])
        axis = LineString(line[:, :2])
        along = [axis.project(Point(p)) for p in line[:, :2]]
        for last, key in zip([None, *keys], keys):
            w, tags = ways[key], ways[key]['tags']
            if last and ways[last]['pts'][-1] != w['pts'][0]:
                raise ValueError(f'Gap in the mainline before {key}')
            bridge = bool(tags.get('bridge'))
            # Keep the mapped line and take only levels from the survey rows, every 10 m.
            shape = LineString(w['pts'])
            at = sorted({0, shape.length, *(shape.project(Point(q)) for q in w['pts'][1:-1]), *np.arange(10, shape.length-5, 10)})
            at = [at[0], *(s for r, s in zip(at, at[1:]) if s-r > 1 or s == shape.length)]
            plan = [shape.interpolate(s).coords[0] for s in at]
            pts = [[x, z, float(np.interp(axis.project(Point(x, z)), along, line[:, 2]))] for x, z in plan]
            result[key] = dict(version=1, lanes=int(tags['lanes']), link=False, road='GA 400', kind='bridge' if bridge else 'ground',
                               hov=False, pts=[[round(v, 3) for v in p[:2]] for p in pts])
            roads.append(dict(way=int(key), cls='motorway', kind='bridge', name=tags.get('name'), rampApproach=not bridge,
                              span=bridge, run=run, pts=result[key]['pts'], deckNavd88M=[round(p[2], 3) for p in pts]))
    ground = Corrected(Ground(world))
    b = BOUNDS
    xs, zs = np.arange(b['minX'], b['maxX']+1, 5), np.arange(b['minZ'], b['maxZ']+1, 5)
    heights = [round(ground(x, z)*100-25000) for z in zs for x in xs]
    manifest = dict(version=1, bounds=b, vertical=dict(crs='EPSG:5703', sceneZeroNavd88M=323.8),
                    encoding='signed int16 little-endian', scaleM=.01, offsetM=250, noData=-32768,
                    rows=len(zs), cols=len(xs), stepM=5, sha256='ga400-mainline')
    Path(out).write_text(json.dumps(dict(ways=result, patches=dict(mainline=dict(manifest=manifest, heights=heights, roads=roads, rail=[])))))
    print({r['way']: (r['run'], len(r['pts']), r['span']) for r in roads})


if __name__ == '__main__':
    main(*sys.argv[1:])
