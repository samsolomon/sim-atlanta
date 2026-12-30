"""Seat the I-85 post bottoms on the drawn strip and audit the two road packs.

python i85_feet.py OVERLAY OLD-PIERS.json NEW-PIERS.json REPORT_DIR [--seat]

Use fresh kit outputs with --seat. Without it the same checks read the final packets.
Kit coordinates outside the strip belong to Midtown. Keep them in the inventory.
"""
import base64
import csv
import gzip
import json
import math
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from shapely import Point, Polygon, STRtree, box as bounds, polygons

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]/'scripts'))
from strip_road import arrays, checked  # noqa: E402

EDGE = -6500
DATUM = 223.8  # packet y zero in NAVD88
SEAT = .10


class Surface:
    """Read the actual indexed triangles, including cuts, rather than extending a grid's last slope."""
    def __init__(self, root):
        self.folder = root/'strip/v1'
        self.strip = json.loads(self.read(json.loads((root/'road-pin.json').read_bytes())['strip']))
        self.rows = {row['key']: row for row in self.strip['rows']}

    def read(self, ref):
        body = ref.get('base64', ref)
        raw = checked((self.folder/(body['hash']+'.'+ref.get('ext', 'json'))).read_bytes(), body)
        return checked(base64.b64decode(json.loads(raw)), ref) if 'base64' in ref else raw

    @lru_cache(None)
    def mesh(self, key, kind):
        row = self.rows[key]
        x, z, right, _ = row['coverage']
        ref = row[kind]
        v = arrays(ref, self.read(ref))['p'].reshape(-1, 3)/40 + [x, 0, z]
        width = str(right-x)
        index = self.strip['shared'][row.get('far', 'far'+width) if kind == 'coarse' else width]
        t = v[arrays(index, self.read(index))['idx'].reshape(-1, 3)]
        return t, STRtree(polygons(t[:, :, [0, 2]]))

    def __call__(self, x, z, kind='terrain'):
        # Along a square rim either neighbour holds the exact same drawn edge.
        i, j = math.floor((x+30600)/800), math.floor((z+32100)/800)
        for col, row in ((i, j), (i-1, j), (i, j-1), (i-1, j-1)):
            key = f'0/{col}/{row}'
            if key not in self.rows:
                continue
            a, b, c, d = self.rows[key]['coverage']
            if not a <= x <= c or not b <= z <= d:
                continue
            t, tree = self.mesh(key, kind)
            for n in tree.query(Point(x, z), predicate='intersects'):
                p, q, r = t[n]
                m = np.stack([(q-p)[[0, 2]], (r-p)[[0, 2]]], axis=1)
                if abs(np.linalg.det(m)) > 1e-9:
                    u, v = np.linalg.solve(m, [x-p[0], z-p[2]])
                    return float(p[1]+u*(q[1]-p[1])+v*(r[1]-p[1]))
        raise ValueError(f'No drawn {kind} under I-85 pier at {x}, {z}')


def columns(path):
    boxes = [b for b in json.loads(path.read_text()) if math.hypot(b[0], b[2]) < 3]
    by_xy = {(b[12], b[14]): b for b in boxes}
    if len(by_xy) != len(boxes):
        raise ValueError('Duplicate pier. Start with fresh kit output.')
    return by_xy


def inventory(before, after, folder):
    with (folder/'changes.csv').open('w') as stream:
        out = csv.writer(stream, lineterminator='\n')
        out.writerow(['x', 'z', 'area', 'change', 'old_kit_bottom', 'new_kit_bottom'])
        for xy in sorted(before.keys() | after.keys()):
            old, new = before.get(xy), after.get(xy)
            state = 'added' if not old else 'removed' if not new else 'same' if old == new else 'resized'
            out.writerow([*xy, 'strip' if xy[1] <= EDGE else 'Midtown', state,
                          *(round(b[13]-b[5]/2+323.8, 4) if b else '' for b in (old, new))])
    print('Kit columns', len(before), 'to', len(after), 'added', len(after.keys()-before.keys()),
          'removed', len(before.keys()-after.keys()))


def packets(squares):
    for key, data in squares.items():
        _, i, j = map(int, key.split('/'))
        v = data['v']
        xyz = v[:, :3]/40+[i*800-30900, DATUM, j*800-32400]
        yield v, xyz


def feet(squares, boxes, plain):
    """Find every occurrence of each corner, including copies for hard normals or square borders."""
    by_post = {}
    for v, xyz in packets(squares):
        if plain:
            # Four consecutive side quads per post. Its colour is unique in this packet.
            for ids in np.flatnonzero((v[:, 6:] == (99, 91, 79)).all(1)).reshape(-1, 16):
                x, _, z = xyz[ids].mean(0)
                for side in ids.reshape(4, 4):
                    for i in side[np.argsort(xyz[side, 1])[:2]]:
                        by_post.setdefault((x, z), []).append((v[i], xyz[i]))
        else:
            for (x, z), box in boxes.items():
                if z > EDGE:
                    continue
                # Match the four transformed unit-box corners, not a radius which could
                # also pick up the edge of an adjacent cap at the Midtown seam.
                m = np.array(box).reshape(4, 4)
                ring = np.array([[-.5, 0, -.5, 1], [.5, 0, -.5, 1], [.5, 0, .5, 1], [-.5, 0, .5, 1]])@m
                outline = Polygon(ring[:, [0, 2]]).intersection(bounds(x-2, z-2, x+2, EDGE))
                for px, pz in list(outline.exterior.coords)[:-1]:
                    near = ((abs(xyz[:, 0]-px) < .013) & (abs(xyz[:, 2]-pz) < .013) &
                            (xyz[:, 1] < box[13]+box[5]/2+323.8-.35) &
                            (v[:, 6:] == (149, 141, 124)).all(1))
                    # Clipping at the seam also creates a vertex partway up each diagonal.
                    if near.any():
                        for i in np.flatnonzero(near & (xyz[:, 1] == xyz[near, 1].min())):
                            by_post.setdefault((x, z), []).append((v[i], xyz[i]))
    if not plain:
        expected = {xy for xy in boxes if xy[1] <= EDGE}
        if expected != by_post.keys():
            raise ValueError(f'Missing packed feet {expected-by_post.keys()}')
    if not by_post:
        raise ValueError('No feet found')
    yield from sorted(by_post.items())


def audit(surface, pack, boxes, tier, writer, seat):
    plain = tier == 'plain'
    squares = pack['squares'] if plain else pack
    for data in squares.values():
        data['v'] = np.asarray(data['v']).reshape(-1, 9)
    count = 0
    for (x, z), corners in feet(squares, boxes, plain):
        count += 1
        if len({(p[0], p[2]) for _, p in corners}) < 4:
            raise ValueError(f'Incomplete foot {x}, {z}')
        errors = []
        for v, (u, y, w) in corners:
            h = surface(u, w)
            if seat:
                v[1] = round((h-SEAT-DATUM)*40)
                y = v[1]/40+DATUM
            errors.append((y-h, y-surface(u, w, 'coarse')))
        high, low = np.max(errors, axis=0), np.min(errors, axis=0)
        writer.writerow([tier, round(x, 3), round(z, 3),
                         *(round(float(max(0, q)), 4) for q in (high[0], -low[0], high[1], -low[1]))])
        if high[0] > .3 or low[0] < -.3:
            raise ValueError(f'{tier} foot at {x}, {z} outside tolerance: {errors}')
    for data in squares.values():
        data['v'] = data['v'].ravel().tolist()
    print(tier, count, 'feet')


def main(root, old, new, folder, seat=False):
    folder.mkdir(exist_ok=True, parents=True)
    boxes = columns(new)
    before = columns(old)
    inventory(before, boxes, folder)
    surface = Surface(root)
    # A missing sample can also cause the kit to omit a former pier entirely.
    for x, z in before.keys() | boxes.keys():
        if z <= EDGE:
            surface(x, z)
    outputs = {}
    with (folder/'feet.csv').open('w') as stream:
        writer = csv.writer(stream, lineterminator='\n')
        writer.writerow(['pack', 'x', 'z', 'near_gap', 'near_burial', 'far_gap', 'far_burial'])
        for name, tier in [('i85', 'sharp'), ('i85-plain', 'plain')]:
            path = HERE/(name+'.json.gz')
            pack = json.loads(gzip.decompress(path.read_bytes()))
            audit(surface, pack, boxes, tier, writer, seat)
            outputs[path] = pack
    if seat:
        for path, pack in outputs.items():
            path.write_bytes(gzip.compress(json.dumps(pack, separators=(',', ':')).encode(), mtime=0))


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:5]), seat='--seat' in sys.argv[5:])
