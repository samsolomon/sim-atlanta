"""A mall's surface-lot stalls beside its mapped aisles, with the lamps and trees to keep clear of.

python3 pipeline/scripts/tile_stalls.py RESERVE STRIP_WORLD OUT.json [lenox|phipps]
RESERVE and STRIP_WORLD are tile_strip.py's own input and output. web/scripts/tiles/park-lenox.mjs or
park-phipps.mjs reads OUT. Lenox's lots have painted bays. Phipps's are paved from tile_malls.json and have none.
"""
import json
import sys
from math import hypot
from pathlib import Path

import numpy as np
import shapely as sh

import tile_paving as tp
import tile_strip as ts

SITES = {'lenox': ((2380, -10660, 2960, -10020), ('0-41-26', '0-41-27')),
         'phipps': ((2440, -11300, 3000, -10800), ('0-41-26',))}
STEP, DEPTH, AISLE = 2.6, 5.5, 2.6


def stalls(roads, lots, bounds=SITES['lenox'][0]):
    """Centre and inward direction of every bay that fits beside a parking aisle."""
    box = sh.box(*bounds)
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


def paved(buildings, bounds):
    """The traced mall paving inside bounds, clear of mapped buildings."""
    malls = json.loads(Path(__file__).with_name('tile_malls.json').read_text())['malls']
    box = sh.box(*bounds)
    return sh.union_all([sh.Polygon(p[0], p[1:]) for m in malls for p in m['rings']]).intersection(box).difference(
        sh.union_all([g.buffer(1) for _, g in buildings if g.intersects(box)]))


def off_paths(found, roads, bounds):
    """The stalls whose whole bay stays half a metre off every painted footpath."""
    box = sh.box(*bounds)
    walks = sh.union_all([sh.LineString(r['pts']).buffer(tp.road_width(r)/2+.5) for r in roads
                          if r['cls'] in tp.PATHS and not r['raised'] and sh.LineString(r['pts']).intersects(box)])
    half = DEPTH/2
    return [s for s in found if not sh.LineString([(s[0]-half*s[2], s[1]-half*s[3]), (s[0]+half*s[2], s[1]+half*s[3])])
            .buffer(STEP/2, cap_style='flat').intersects(walks)]


def main(reserve, world, target, site='lenox'):
    bounds, leaves = SITES[site]
    raw = Path(reserve)/'raw'
    roads = [r for p, g in ts.features(raw, 'roads') if g.geom_type == 'LineString' for r in ts.intervals(p, g)]
    land = [dict(kind=p['class'], rings=ts.rings(g)) for p, g in ts.features(raw, 'landuse') if g.geom_type == 'Polygon']
    buildings = [(p, g) for p, g in ts.features(raw, 'buildings') if g.geom_type == 'Polygon']
    keep = []
    for leaf in leaves:
        data = json.loads((Path(world)/f'{leaf}.json').read_text())
        for kind, radius in (('trees', .6), ('lamps', .45)):
            keep += [[round(p[0], 3), round(p[2], 3), radius] for p in data[kind]
                     if bounds[0] < p[0] < bounds[2] and bounds[1] < p[2] < bounds[3]]
    lots = paved(buildings, bounds) if site == 'phipps' else tp.parking(roads, land, buildings, sh.Polygon(), [])
    found = stalls(roads, lots, bounds)
    if site == 'phipps':
        found = off_paths(found, roads, bounds)
    Path(target).write_text(json.dumps(dict(stalls=found, clear=keep)))
    print(len(found), 'stalls', len(keep), 'lamps and trees')


if __name__ == '__main__':
    main(*sys.argv[1:])
