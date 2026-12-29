"""Where cars on I-85's ground paint would meet another road on Low, for the traffic layer.

    python low_paint_lanes.py WORLD RAW     (a strip bake's world folder, and the archive's raw folder it was made from)

Low draws GA 400 but not I-85: its lanes are paint on the ground there. This writes low-i85-mask.json: for every main
lane of I-85 in lane-table.json, the ground's height along it and the stretches where another road is in the way.
No part of any page. Tier: inferred.
"""
import json
import sys
from pathlib import Path

import numpy as np
import shapely as sh

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parents[1]/'scripts')]
STEP = 4            # metres between samples along a lane
HALF = 1.3          # half a car and a little
ROOM = 4.6          # metres of clear height a truck needs
MEETS = 1.5         # GA 400 this low over the paint is running onto I-85, not passing over it
MAIN = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service'}


def stretches(hit, s):
    out, start = [], None
    for k, on in enumerate([*hit, False]):
        if on and start is None:
            start = k
        elif not on and start is not None:
            out.append((start, k-1))
            start = None
    return out


def build(world, raw):
    import lane_table
    from tile_drawn import undrawn
    from tile_paving import intervals, road_width
    from tile_strip import features
    from section import Ground
    from test_ga400_i85 import pack
    table = json.loads((HERE/'lane-table.json').read_text())
    ground = Ground(world)
    _, tri, colour = pack('mainline.json.gz')
    up = np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0])
    flat = np.abs(up[:, 1]) > .8*np.linalg.norm(up, axis=1)
    deck = tri[flat & (colour[:, None] == np.array(lane_table.TREADS)[None]).all(2).any(1)]
    tree = sh.STRtree(sh.polygons(deck[:, :, [0, 2]]))
    mapped = [{**r, 'name': p['name']} for p, g in features(Path(raw), 'roads') if g.geom_type == 'LineString' for r in intervals(p, g)]
    near = undrawn(mapped, False)
    lanes = [v for v in table['lanes'] if v['road'] == 'I-85' and v['kind'] == 'main']
    i85 = sh.union_all([sh.LineString([p[:2] for p in v['points']]).buffer(6) for v in lanes])
    # The paint of roads that cross I-85, not of I-85 itself or of a ramp that leaves or joins it: that one ends there.
    others = []
    for r in near:
        line = sh.LineString(r['pts'])
        ends = sum(i85.contains(sh.Point(r['pts'][k])) for k in (0, -1))
        if r['cls'] in MAIN and line.intersects(i85) and not (r['cls'] == 'motorway' and (ends or line.intersection(i85).length > .5*line.length)):
            others.append((line.buffer(road_width(r)/2, cap_style='flat'), r))
    otree = sh.STRtree([o[0] for o in others])
    out = []
    for v in lanes:
        p = np.array(v['points'])
        line = sh.LineString(p[:, :2])
        s = np.unique(np.r_[np.arange(0, line.length, STEP), line.length])
        at = [line.interpolate(q) for q in s]
        y = [None if np.isnan(h := ground(q.x, q.y)) else h for q in at]
        under, over = [], []
        for q, h in zip(at, y):
            car = q.buffer(HALF)
            tops = [deck[k][:, 1].min() for k in tree.query(car, predicate='intersects')]
            under.append(None if h is None or not tops else min(tops)-h)
            over.append({k for k in otree.query(car, predicate='intersects')})
        cuts = []
        for a, b in stretches([u is not None for u in under], s):
            room = [under[k] for k in range(a, b+1)]
            cuts.append(dict(kind='joins' if min(room) < MEETS else 'under', road='GA 400 or its ramps', fromM=round(float(s[a]), 1), toM=round(float(s[b]), 1), leastM=round(float(min(room)), 2), clear=bool(min(room) >= ROOM)))
        for a, b in stretches([bool(o) for o in over], s):
            names = sorted({(others[k][1]['name'] or 'unnamed')+(' ramp' if others[k][1]['sub'] == 'link' else '') for o in over[a:b+1] for k in o})
            cuts.append(dict(kind='crosses', road=', '.join(names), fromM=round(float(s[a]), 1), toM=round(float(s[b]), 1)))
        out.append(dict(id=v['id'], groundY=[[round(float(q.x), 2), round(float(q.y), 2), None if h is None else round(h, 2)] for q, h in zip(at, y)], cuts=sorted(cuts, key=lambda c: c['fromM'])))
    return out


if __name__ == '__main__':
    rows = build(*sys.argv[1:3])
    (HERE/'low-i85-mask.json').write_text('{"tier": "inferred", "levels": "NAVD88 metres, the near ground", "lanes": [\n'+',\n'.join(json.dumps(v, separators=(',', ':')) for v in rows)+'\n]}\n')
    print(len(rows), 'lanes', sum(len(v['cuts']) for v in rows), 'cuts')
