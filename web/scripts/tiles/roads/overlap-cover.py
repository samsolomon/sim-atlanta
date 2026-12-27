"""Colour 5A terrain for the named jump destinations, without a GPU texture."""
from pathlib import Path
import json
import sys

import numpy as np
from PIL import Image

kit, out = map(Path, sys.argv[1:])
root = kit / 'serve/strip'
index = json.loads((root / json.loads((kit/'BUILD.json').read_text())['pin']).read_bytes())
# Projected leaves at the three fixed study cameras including the 2200 m look.
keys = {'0/39/31', '0/39/30', '0/38/27', '0/38/28', '0/38/29', '0/41/30', '0/42/30'}


def read(spec):
    data = (root/spec['hash']).read_bytes()
    assert len(data) == spec['bytes']
    kinds = {'Uint16Array': '<u2', 'Int16Array': '<i2', 'Int8Array': 'i1', 'Uint8Array': 'u1'}
    return {name: np.frombuffer(data, kinds[t], n, offset) for name, (t, offset, n) in spec['layout'].items()}


def cover(row):
    x, z, right, bottom = row['coverage']
    cols, rows = (right-x)//5, (bottom-z)//5
    src = read(row['terrain'])
    # Preserve all 5 m exterior vertices. Elsewhere use a 10 m grid.
    ids, faces = {}, []

    def vertex(u, v):
        return ids.setdefault((u, v), len(ids))

    for v in range(0, rows, 2):
        for u in range(0, cols, 2):
            corners = [(u, v), (u, v+2), (u+2, v+2), (u+2, v)]
            if u and v and u+2 < cols and v+2 < rows:
                a, b, c, d = [vertex(*p) for p in corners]
                faces.extend([a, b, c, a, c, d])
            else:
                ring = []
                for (i, j), (k, l) in zip(corners, corners[1:]+corners[:1]):
                    ring.append(vertex(i, j))
                    if (i == k and i in (0, cols)) or (j == l and j in (0, rows)):
                        ring.append(vertex((i+k)//2, (j+l)//2))
                for a, b in zip(ring, ring[1:]+ring[:1]):
                    faces.extend([a, b, vertex(u+1, v+1)])
    uv = np.array(list(ids))
    take = uv[:, 1]*(cols+1)+uv[:, 0]
    image = Image.open(root/row['paint']['192']['hash']).convert('RGB')
    i, j = np.rint(uv/[cols, rows]*191).astype(int).T
    rgb = np.asarray(image)[j, i]/255
    linear = np.where(rgb < .04045, rgb/12.92, ((rgb+.055)/1.055)**2.4)
    # Both parts use the skyline's existing origin and 40 units per metre.
    p = src['p'].reshape(-1, 3)[take].astype(int) + [12000, -8952, 12000]
    sky = read(row['skyline'])
    n = len(ids)
    assert p.min() >= 0 and p.max() <= 65535 and n + len(sky['style']) < 65535
    shape = {
        'position': ('Uint16Array', 3, True, p.ravel(), 'p'),
        'normal': ('Int8Array', 3, True, src['n'].reshape(-1, 3)[take].ravel(), 'n'),
        'color': ('Uint8Array', 3, True, np.rint(linear*255).ravel(), 'c'),
        'aStyle': ('Int8Array', 1, False, np.full(n, -1), 'style'),
        'aBase': ('Int16Array', 1, False, np.ones(n), 'base'),
        'index': ('Uint16Array', 1, False, faces, 'idx'),
    }
    layout, data = {}, bytearray()
    for name, (kind, width, norm, values, field) in shape.items():
        extra = sky[field] + n if name == 'index' else sky[field]
        array = np.concatenate([values, extra]).astype(sky[field].dtype)
        data.extend(bytes(-len(data) % 4))
        layout[name] = [kind, len(data), len(array), width, norm]
        data.extend(array.tobytes())
    file = row['key'].replace('/', '-')+'.bin'
    (out/file).write_bytes(data)
    return dict(file=file, layout=layout, bytes=len(data), triangles=layout['index'][2]//3)


covers = {r['key']: cover(r) for r in index['rows'] if r['key'] in keys}
assert keys == covers.keys()
(out/'covers.json').write_text(json.dumps(covers))
