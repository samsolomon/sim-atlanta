"""Lenox's surface-lot stalls on the painted aisles, with the lamps and trees to keep clear of.

python3 pipeline/scripts/tile_stalls.py RESERVE STRIP_WORLD OUT.json
RESERVE and STRIP_WORLD are tile_strip.py's own input and output. web/scripts/tiles/park-lenox.mjs reads OUT.
"""
import json
import sys
from math import hypot
from pathlib import Path

import numpy as np
import shapely as sh

import tile_paving as tp
import tile_strip as ts

BOX = (2380, -10660, 2960, -10020)
LEAVES = ('0-41-26', '0-41-27')
STEP, DEPTH, AISLE = 2.6, 5.5, 2.6


def stalls(roads, lots):
    """Centre and inward direction of every bay the strip paints beside a parking aisle."""
    box = sh.box(*BOX)
    lanes = sh.union_all([sh.LineString(r['pts']).buffer(AISLE if r['sub'] == 'parking_aisle' else tp.road_width(r)/2)
                          for r in roads if r['cls'] not in tp.PATHS and sh.LineString(r['pts']).intersects(box)])
    out = []
    for r in roads:
        line = sh.LineString(r['pts'])
        if r['sub'] != 'parking_aisle' or r['raised'] or not line.intersects(box):
            continue
        ticks = {}
        for i, a in enumerate(np.arange(STEP, line.length-1, STEP)):
            p, q = line.interpolate(a-1), line.interpolate(a+1)
            dx, dz = q.x-p.x, q.y-p.y
            n = hypot(dx, dz)
            if n < .1:  # the aisle doubles back here; the painter skips it too
                continue
            x, z = (p.x+q.x)/2, (p.y+q.y)/2
            for s in (-1, 1):
                d = -s*dz/n, s*dx/n
                if lots.contains(sh.LineString([(x+d[0]*k, z+d[1]*k) for k in (3.3, 8)])):
                    ticks[i, s] = (x, z), d
        for s in (-1, 1):
            for (i, side), ((x, z), d) in ticks.items():
                if side != s or (i+1, s) not in ticks:
                    continue
                (x2, z2), e = ticks[i+1, s]
                if d[0]*e[0]+d[1]*e[1] < .99:
                    continue
                cx, cz = (x+x2)/2+(3+DEPTH/2)*d[0], (z+z2)/2+(3+DEPTH/2)*d[1]
                body = sh.LineString([(cx-2.4*d[0], cz-2.4*d[1]), (cx+2.4*d[0], cz+2.4*d[1])]).buffer(.9, cap_style='flat')
                if body.intersection(lanes).area < .4 and lots.contains(sh.Point(cx, cz)) \
                        and all(hypot(cx-o[0], cz-o[1]) > 2.3 for o in out):
                    out.append([round(v, 3) for v in (cx, cz, *d)])
    return out


def main(reserve, world, target):
    raw = Path(reserve)/'raw'
    roads = [r for p, g in ts.features(raw, 'roads') if g.geom_type == 'LineString' for r in ts.intervals(p, g)]
    land = [dict(kind=p['class'], rings=ts.rings(g)) for p, g in ts.features(raw, 'landuse') if g.geom_type == 'Polygon']
    buildings = [(p, g) for p, g in ts.features(raw, 'buildings') if g.geom_type == 'Polygon']
    keep = []
    for leaf in LEAVES:
        data = json.loads((Path(world)/f'{leaf}.json').read_text())
        for kind, radius in (('trees', .6), ('lamps', .45)):
            keep += [[round(p[0], 3), round(p[2], 3), radius] for p in data[kind]
                     if BOX[0] < p[0] < BOX[2] and BOX[1] < p[2] < BOX[3]]
    found = stalls(roads, tp.parking(roads, land, buildings, sh.Polygon(), []))
    Path(target).write_text(json.dumps(dict(stalls=found, clear=keep)))
    print(len(found), 'stalls', len(keep), 'lamps and trees')


if __name__ == '__main__':
    main(*sys.argv[1:])
