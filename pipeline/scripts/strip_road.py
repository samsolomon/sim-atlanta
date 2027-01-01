"""Overlay GA 400 on a private copy of a v2 strip. The input pin stays intact.

Run with the City Python environment and the two road kit packet files (the
one embedded in the old pin and the replacement including decks). The output
is a second immutable index and road-pin.json, used only by opt-in builds.
"""
import base64
import gzip
import hashlib
import json
from io import BytesIO
from PIL import Image, ImageDraw
from pathlib import Path
import subprocess
import sys

import numpy as np
import shapely as sh
from scipy.spatial import Delaunay
from tile_ground import far_points, ga13_terminal, TABLE

TYPES = {'Uint16Array': '<u2', 'Int16Array': '<i2', 'Int8Array': 'i1',
         'Uint8Array': 'u1', 'Uint32Array': '<u4'}
ROOT = Path(__file__).resolve().parents[2]
# Red of the surfaces to drive on and the wall tops: asphalt, the pale street decks, wall tops. road-indices.mjs keeps the same.
ROAD = (23, 108, 92)
PLAIN = ROOT/'pipeline/prototypes/ga400/i85-plain.json.gz'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def checked(data, ref):
    if len(data) != ref['bytes'] or digest(data) != ref['hash']:
        raise ValueError('Mismatched input ' + ref['hash'])
    return data


def arrays(ref, raw):
    return {name: np.frombuffer(raw, TYPES[t], size, offset)
            for name, (t, offset, size) in ref['layout'].items()}


def strip_old(mesh, old):
    if old is None:
        return mesh
    # addRoad appends vertices but prepends triangles. Check both, because
    # assuming the wrong pack here would silently delete buildings or trees.
    v = np.array(old['v']).reshape(-1, 9)
    start = len(mesh['style']) - len(v)
    idx = mesh['idx']
    tail = idx[len(old['idx']):]
    if (start < 0 or not np.array_equal(idx[:len(old['idx'])], np.array(old['idx'])+start)
            or tail.max() >= start or any(not np.array_equal(mesh[k][3*start:], a.ravel())
                                         for k, a in zip('pnc', np.hsplit(v, 3)))):
        raise ValueError('Wrong near road source')
    return {k: tail if k == 'idx' else a[:start*(3 if k in 'pnc' else 1)] for k, a in mesh.items()}


def packet(road):
    v = np.array(road['v']).reshape(-1, 9)
    ix = list(road['idx'])
    # The bank and planted deck tops share the one solid draw at both scales.
    for key, colour in [('bank', [92, 89, 72]), ('bed', [45, 65, 33])]:
        p = np.array(road.get(key, [])).reshape(-1, 3)
        ix.extend(range(len(v), len(v)+len(p)))
        v = np.vstack([v, np.c_[p, np.tile([0, 127, 0, *colour], (len(p), 1))]])
    return dict(vertices=v.astype(int).tolist(), indices=ix)


def plain_paint(strip, plain, read, put):
    """Take I-85's paint off the ground under the plain road. Alpha is the lamps' light: it stays."""
    grow = 4                                       # drawn this much larger, for soft edges
    for row in strip['rows']:
        if row['key'] not in plain['squares']:
            continue
        x, z, right, bottom = row['coverage']
        bare = Image.open(BytesIO(read(row['outer']['paint']))).convert('RGB')
        for size, ref in row['paint'].items():
            if size == str(row['high']['width']):
                continue                                 # drawn with the sharp I-85 on it, so it has no paint
            image = Image.open(BytesIO(read(ref)))
            light = image.getchannel('A') if image.mode == 'RGBA' else None
            w, h = image.size
            scale = np.array([w/(right-x), h/(bottom-z)])*grow

            def mask(rings):
                m = Image.new('L', (w*grow, h*grow))
                for ring in rings:
                    ImageDraw.Draw(m).polygon([tuple(q) for q in (np.array(ring)-(x, z))*scale], 255)
                return m.resize((w, h), Image.Resampling.BOX)
            out = image.convert('RGB')
            out.paste(bare.resize((w, h), Image.Resampling.LANCZOS), mask=mask(plain['clean']))
            if light:
                out.putalpha(light)
            png = BytesIO()
            out.save(png, format='PNG')
            row['paint'][size] = put(png.getvalue(), 'png')


def road_file(rows, parts, put, plain={}, bare=(), permanent=None):
    result = subprocess.run(['node', ROOT/'web/scripts/tiles/road-indices.mjs'],
                            input=json.dumps(parts), text=True, capture_output=True, timeout=45)
    if result.returncode:
        raise ValueError(result.stderr)
    vertices, runs, indices = [], [], []
    # `bare` are squares with the plain deck and no other road.
    reduced = [*zip(rows, parts, json.loads(result.stdout), strict=True), *((r, None, []) for r in bare)]
    for row, part, far in reduced:
        v = np.array(part['vertices'] if part else [], float).reshape(-1, 9)
        x, z = row['coverage'][:2]
        v[:, :3] = v[:, :3]/40 + [x-300, -100, z-300]
        near = part['indices'] if part else []
        if part and (not far or len(far) > len(near)):
            raise ValueError('Invalid reduction')
        run = dict(key=row['key'], near=len(near), far=len(far))
        # The Lenox leg has no alternate sharp deck. Keep the entire kit
        # section, including the anchored sides, in both lists outside cover().
        if permanent and row['key'] in permanent:
            leg = permanent[row['key']]
            points = np.array(leg['v'], float).reshape(-1, 9)
            points[:, :3] = points[:, :3]/40 + [x-300, -100, z-300]
            extra = [i+len(v) for i in leg['idx']]
            v = np.vstack([v, points])
            near, far = near+extra, far+extra
            run.update(near=len(near), far=len(far))
        if row['key'] in plain:
            # The same at every distance, so it goes past the reducer and ends both lists.
            deck = plain[row['key']]
            p = np.array(deck['v'], float).reshape(-1, 9)
            p[:, :3] = p[:, :3]/40 + [x-300, -100, z-300]
            tail = [i+len(v) for i in deck['idx']]
            v = np.vstack([v, p])
            near, far = near+tail, far+tail
            run.update(near=len(near), far=len(far), plain=len(tail))
        indices.extend(i+len(vertices) for i in near+far)
        vertices.extend(v)
        runs.append(run)
    if len(vertices) >= 65536:
        raise ValueError('Road vertex overflow')
    v = np.array(vertices)
    data = b''.join(a.tobytes() for a in [v[:, :3].astype('<f4'), v[:, 3:6].astype('i1'),
                                         v[:, 6:].astype('u1'), np.array(indices, '<u2')])
    return dict(**put(data), vertices=len(v), runs=runs)


def driven(v):
    """Which packet vertices are road or wall top, and asphalt on its way to ground paint where a street ends (arms.py)."""
    r, g, b = (v[:, k].astype(int) for k in (6, 7, 8))
    return np.isin(r, ROAD) | ((r > 23) & (r <= 28) & (g-r >= 1) & (g-r <= 2) & (b-g >= 4) & (b-g <= 5))


def surface(part):
    v = np.array(part['vertices'])
    tri = v[np.array(part['indices']).reshape(-1, 3)]
    # Match the complete retaining-wall top as well as the carriageway
    # and street decks. Exclude slivers vertical after 25 mm rounding.
    tri = tri[driven(tri[:, 0]) & (tri[:, 0, 4] > 0), :, :3].astype(float)
    a, b = (tri[:, 1:] - tri[:, :1]).transpose(1, 0, 2)
    tri = tri[a[:, 0]*b[:, 2] != a[:, 2]*b[:, 0]]
    tri[:, :, [0, 2]] = (tri[:, :, [0, 2]]-12000)/200
    tri[:, :, 1] += 8952
    return tri


def plane(tri):
    return np.linalg.solve(np.stack([tri[:, :, 0], tri[:, :, 2],
                                     np.ones(tri.shape[:2])], axis=2), tri[:, :, 1, None])[:, :, 0]


def conflicts(mesh, heights, tread, rails):
    """Extrema of two planar triangles occur at vertices of their intersection."""
    faces = mesh.simplices
    terrain = mesh.points[faces]
    ground = sh.polygons(terrain)
    lanes = sh.polygons(tread[:, :, [0, 2]])
    a, b = sh.STRtree(ground).query(lanes, predicate='intersects')
    q, owner = sh.get_coordinates(sh.intersection(lanes[a], ground[b]), return_index=True)
    limit = (plane(tread)[a[owner]] * np.c_[q, np.ones(len(q))]).sum(1) - 2
    if rails is None:
        corners = faces[b[owner]]
        orig = mesh.points[corners]
        delta = orig[:, :2]-orig[:, 2:]
        w = np.linalg.solve(delta.transpose(0, 2, 1), (q-orig[:, 2])[:, :, None])[:, :, 0]
        weights = np.c_[w, 1-w.sum(1)]
        over = (heights[corners]*weights).sum(1)-limit
        bad = over > 1e-5
        return q[bad], corners[bad], weights[bad], over[bad]
    points = np.vstack([q, rails[0]])
    target = np.r_[limit, rails[1]]
    face = np.r_[b[owner], mesh.find_simplex(rails[0])]
    if (face < 0).any():
        raise ValueError('Rail outside leaf')
    t = mesh.transform[face]
    w = np.einsum('ijk,ik->ij', t[:, :2], points-t[:, 2])
    weights = np.c_[w, 1-w.sum(1)]
    corners = faces[face]
    over = (heights[corners]*weights).sum(1)-target
    bad = over > 1e-5
    return points[bad], corners[bad], weights[bad], over[bad]


def seat_sharp(rows, parts, read, file):
    # A deck revision can change a few cm even at an internal join. Compute
    # one height per world node before writing either incident sharp leaf.
    from types import SimpleNamespace
    cuts = {}
    for row, part in zip(rows, parts):
        x, z, right, _ = row['coverage']
        cols = 1+(right-x)//5
        ref = row['terrain']
        y = arrays(ref, read(ref))['p'][1::3].astype(float)
        ids = np.arange(len(y))
        points = np.c_[ids % cols, ids // cols].astype(float)
        a = ids[(ids % cols < cols-1) & (ids // cols < 160)]
        faces = np.vstack([np.c_[a, a+cols, a+cols+1], np.c_[a, a+cols+1, a+1]])
        mesh = SimpleNamespace(points=points, simplices=faces)
        _, corners, weights, over = conflicts(mesh, y, surface(part), None)
        for tri, w, excess in zip(corners, weights, over):
            for i in tri[w > 1e-7]:
                key = tuple(points[i]*5 + [x, z])
                cuts[key] = min(cuts.get(key, np.inf), y[i]-np.ceil(excess))
    print('Sharp nodes lowered', len(cuts))
    for row in rows:
        x, z, right, bottom = row['coverage']
        ref = row['terrain']
        data = arrays(ref, bytearray(read(ref)))
        for (u, v), h in cuts.items():
            if x <= u <= right and z <= v <= bottom:
                i = int((v-z)/5*(1+(right-x)//5)+(u-x)/5)
                if v == -6500 or h < 0:
                    raise ValueError('Road conflicts with the southern join')
                data['p'][3*i+1] = h
        row['terrain'] = file(data)


def cut(row, sharp, coarse, part, rails, also=None):
    """`also` is a road the far ground only sinks under, on the nodes it has: it adds one only where none is free."""
    x, z, right, _ = row['coverage']
    cols = 1+(right-x)//5
    pts, levels = rails
    local = (pts-(x, z))/5
    valid = ((local >= 0) & (local <= (cols-1, 160))).all(1)
    rails = local[valid], levels[valid]*4
    tread = surface(part) if part else np.empty((0, 3, 3))
    p = coarse['p'].reshape(-1, 3).astype(int)
    ids = set((p[:, 0]//200 + cols*(p[:, 2]//200)).tolist())
    y = sharp['p'][1::3].astype(float)
    # Retain the original railway cuts and every 5 m boundary sample.
    np.minimum.at(y, p[:, 0]//200 + cols*(p[:, 2]//200), p[:, 1])
    sink = False
    while True:
        order = np.array(sorted(ids))
        mesh = Delaunay(np.c_[order % cols, order // cols])
        h = y[order]
        q, corners, w, over = conflicts(mesh, h, tread, rails)
        if not len(q):
            if also is None:
                break
            ids.update(ga13_terminal(x, z, cols))
            tread, also, sink = np.concatenate([tread, surface(also)]), None, True
            continue
        inside = ((order % cols > 0) & (order % cols < cols-1) & (order // cols > 0) & (order // cols < 160))
        weight = w*inside[corners]
        # A rim conflict must not refine every interior cell along a second road.
        # Keep all points in the final height solve, even when only one needs more nodes.
        refine = q[weight.sum(1) <= .2] if sink else q
        cell = np.clip(np.floor(refine).astype(int), 0, (cols-2, 159))
        more = set(((cell[:, 0]+cols*cell[:, 1])[:, None]+[0, 1, cols, cols+1]).ravel()) - ids
        if not more:
            # Only lower interior nodes. Never open a seam at a shared edge.
            if (weight.sum(1) < 1e-6).any():
                raise ValueError((row['key'], q[weight.sum(1)<1e-6][:6],over[weight.sum(1)<1e-6][:6]))
            drop = np.zeros(len(h))
            np.maximum.at(drop, corners, np.where(weight > 0, np.ceil(over/weight.sum(1))[:, None], 0))
            h -= drop
            if len(conflicts(mesh, h, tread, rails)[0]) or h.min() < 0:
                raise ValueError('Incomplete cut')
            if also is None:
                break
            y[order] = h
            ids.update(ga13_terminal(x, z, cols))
            tread, also, sink = np.concatenate([tread, surface(also)]), None, True
            continue
        ids.update(more)
    data = {k: a.reshape(-1, 2 if k == 'uv' else 3)[order].copy() for k, a in sharp.items()}
    data['p'][:, 1] = h
    print(row['key'], 'extra vertices', len(h)-len(p), 'deepest cut m', (y[order]-h).max()/40)
    return data, mesh.simplices[:, ::-1].astype('<u2')

# The five interior junctions within a camera width of the mainline.
CORNERS = ((2200, -10500), (3000, -9700), (3000, -8900), (3000, -8100), (3000, -7300))


def corner_skyline(row, source, low, sky):
    """Copy complete sharp objects into the existing skyline draw. Never
    cut a ring or a tree. The sharp index order is expand.ts then lamps."""
    def close(x, z):
        return any((x-u)**2 + (z-v)**2 <= 120**2 for u, v in CORNERS)

    selected = []
    cursor = 0

    def take(n, keep):
        nonlocal cursor
        if keep:
            selected.extend(low['idx'][cursor:cursor+n])
        cursor += n

    units = source['units'][:4]
    for j, (ring, y, colour, roof, *rest) in enumerate(source['buildings'] + units):
        sides = sum((a[0], a[2]) != (b[0], b[2]) for a, b in zip(ring, ring[1:]+ring[:1]))
        take(6*sides+len(roof), (ring[0][1]-y < 12 or j >= len(source['buildings']))
             and any(close(x, z) for x, h, z in ring))
    for ring, *_ in source['roofs']:
        take(12, any(close(x, z) for x, h, z in ring))
    # Keep the crown run last so a season change can touch just these colours.
    trees = []
    for slot, (x, y, z, *_) in enumerate(source['trees'][:source['low']]):
        if close(x, z):
            trees.append((cursor, x, z, slot % 4))
        take(39, False)
    for x, y, z, *_ in source['lamps']:          # every Low mesh draws them all (strip-bake.mjs)
        take(12, close(x, z))
    if cursor != len(low['idx']):
        raise ValueError('Wrong detail order '+row['key'])
    for i, x, z, slot in trees:
        selected.extend(low['idx'][i:i+39])
    if not selected:
        return sky
    if trees:
        row['cornerTrees'] = [[x, z, slot] for i, x, z, slot in trees]
    used, remap = np.unique(selected, return_inverse=True)
    count = len(sky['style'])
    if count+len(used) >= 65535:
        raise ValueError('Oversized corner skyline')
    out = {'idx': np.r_[sky['idx'], (remap+count).astype('<u2')]}
    for k in ['p', 'n', 'c', 'base', 'style']:
        out[k] = np.r_[sky[k], low[k].reshape(-1, 3 if k in 'pnc' else 1)[used].ravel()]
    print(row['key'], 'corner triangles', len(selected)//3, 'trees', len(trees))
    return out


def paint_roofs(image, buildings, left, top, scale):
    # Match tile_strip's overview palette. Include buildings owned by
    # neighbouring leaves so roofs do not end at the chart boundary.
    from tile_finish import FLAT, PITCH, linear
    palette = {tuple(linear(c)): '#'+c for c in FLAT+PITCH}
    brush = ImageDraw.Draw(image)
    for ring, _, paint, _, _ in buildings:
        points = [((u-left)*scale, v-top) for u, _, v in ring]
        brush.polygon(points, palette[tuple(paint[3:])])


def paint_corners(strip, read, file, buildings):
    """Keep 2.5 m/px ground around the five road junctions in Low's atlas.
    Duplicate only vertices shared between charts. The positions, normals
    and triangle order stay identical. Ordinary City chart U starts at 29600.
    Small U values encode patch addresses in sixteenths of a pixel.
    """
    sheet = Image.new('RGBA', (800, 40))
    slot = 0
    for row in strip['rows']:
        x, z, right, bottom = row['coverage']
        points = [(u, v) for u, v in CORNERS if x <= u <= right and z <= v <= bottom]
        if not points:
            continue
        key = row.get('far', 'far'+str(right-x))
        ref = strip['shared'][key]
        ix = arrays(ref, read(ref))['idx'].copy().reshape(-1, 3)
        ref = row['coarse']
        data = {k: a.reshape(-1, 2 if k == 'uv' else 3).copy()
                for k, a in arrays(ref, read(ref)).items()}
        image = Image.open(BytesIO(read(row['paint']['800']))).convert('RGBA')
        for u, v in points:
            left, top = max(0, u-x-100), max(0, v-z-100)
            start = np.array([left, top])
            scale = np.array([800/(right-x), 1])
            pixels = image.crop(tuple(np.rint(np.r_[start*scale, (start+100)*scale]).astype(int)))
            # Alpha stores night light. Resize it as a scalar field, separately
            # from the opaque daytime colours, to avoid premultiplied filtering.
            light = pixels.getchannel('A').resize((40, 40), Image.Resampling.LANCZOS)
            pixels = pixels.convert('RGB')
            paint_roofs(pixels, buildings, x+left, z+top, scale[0])
            row.setdefault('patches', []).append([x+left, z+top, slot])
            patch = pixels.resize((40, 40), Image.Resampling.LANCZOS)
            patch.putalpha(light)
            sheet.paste(patch, (slot*40, 0))
            local = data['p'][:, [0, 2]]/40-start
            inside = ((local >= 0) & (local <= 100)).all(1)
            mask = inside[ix].all(1)
            picked = np.unique(ix[mask])
            shared = np.intersect1d(picked, np.unique(ix[~mask]))
            remap = np.arange(len(local))
            remap[shared] = np.arange(len(shared))+len(local)
            for k, a in data.items():
                data[k] = np.vstack([a, a[shared]])
            ix[mask] = remap[ix[mask]]
            data['uv'][remap[picked]] = np.rint(16*(local[picked]*.39+.5+(slot*40, 0)))
            slot += 1
        row['coarse'] = file(data)
        row['far'] = 'far/'+row['key']
        strip['shared'][row['far']] = file({'idx': ix})
    if slot != 20:
        raise ValueError('Incomplete junction ground')
    return sheet


def seat_columns(part, origin, centres, ground):
    """Lower only GA 400 post bottoms. All coordinates here are in 25 mm units."""
    v = np.asarray(part['vertices'])
    # A 1.2 x 1.6 m column has a 1 m corner radius. Allow 10 cm for the
    # rounded survey centre and quantized vertices, including split posts.
    upright = (v[:, 4] == 0) & (v[:, 6:] == [149, 141, 124]).all(axis=1)
    local = v[:, [0, 2]] - 12000
    feet = []
    for x, z, *_ in centres:
        centre = (np.array([x, z]) - origin)*40
        ids = np.flatnonzero(upright & (np.square(local-centre).sum(axis=1) <= 44**2))
        if len(ids):
            feet.extend(ids[v[ids, 1] == v[ids, 1].min()])
    if feet:
        sink(part['vertices'], feet, ground)


def seat_piers(cell, count, ground):
    """The same for plain I-85's piers, the only faces of their colour among its first `count` vertices."""
    v = np.array(cell['v']).reshape(-1, 9)
    ids = np.flatnonzero((v[:count, 6:] == [99, 91, 79]).all(axis=1))
    if not len(ids):
        return
    _, corner = np.unique(v[ids][:, [0, 2]], axis=0, return_inverse=True)
    low = np.full(corner.max()+1, np.inf)
    np.minimum.at(low, corner.ravel(), v[ids, 1])
    rows = v.tolist()
    sink(rows, ids[v[ids, 1] == low[corner.ravel()]], ground)
    cell['v'] = [n for row in rows for n in row]


def sink(vertices, feet, ground):
    """Lower these vertices until they are under the ground drawn at either scale."""
    local = np.array([[vertices[i][0], vertices[i][2]] for i in feet]) - 12000
    # Sample the indexed faces, not the uncut grid. Clipped copies on either
    # side of a square boundary see identical rim heights.
    corners, copies = np.unique(local, axis=0, return_inverse=True)
    limits = np.full(len(corners), np.inf)
    for triangles in ground:
        shape = sh.polygons(triangles[:, :, [0, 2]])
        point, face = sh.STRtree(shape).query(sh.points(corners), predicate='intersects')
        if len(np.unique(point)) != len(corners):
            raise ValueError('Missing drawn ground under a column')
        level = (plane(triangles[face]) * np.c_[corners[point], np.ones(len(point))]).sum(axis=1)
        np.minimum.at(limits, point, level)
    # Road y starts 223.8 m above datum. Bury any exposed toe by 10 cm.
    for i, level in zip(feet, limits[copies.ravel()]):
        if vertices[i][1]+8952 > level:
            vertices[i][1] = int(np.floor(level))-8952-4


def check_ground(strip, parts, read, mainline, deck={}, piers={}):
    """Validate the emitted arrays, including duplicate map-chart vertices."""
    from types import SimpleNamespace
    heights = {}
    centres = json.loads(PLAIN.with_name('piers.json').read_text())['ground']
    for row in strip['rows']:
        ground = []
        x, z, u, v = row['coverage']
        for name in ('terrain', 'coarse'):
            ref = row[name]
            xyz = arrays(ref, read(ref))['p'].reshape(-1, 3).astype(int)
            edge = ((xyz[:, 0] == 0) | (xyz[:, 0] == 40*(u-x)) |
                    (xyz[:, 2] == 0) | (xyz[:, 2] == 40*(v-z)))
            for dx, h, dz in xyz[edge]:
                key = x*40+dx, z*40+dz
                if heights.setdefault(key, h) != h:
                    raise ValueError('Inconsistent strip rim ' + row['key'])
            if row['key'] not in parts:
                continue
            key = row['far'] if name == 'coarse' else str(u-x)
            ref = strip['shared'][key]
            ix = arrays(ref, read(ref))['idx'].reshape(-1, 3)
            ground.append(xyz[ix])
            mesh = SimpleNamespace(points=xyz[:, [0, 2]]/200, simplices=ix)
            if len(conflicts(mesh, xyz[:, 1], surface(parts[row['key']]), None)[0]):
                raise ValueError('Unseated road ' + name + ' ' + row['key'])
        if row['key'] in mainline:
            seat_columns(mainline[row['key']], [x, z], centres, ground)
        if row['key'] in piers:
            seat_piers(deck[row['key']], piers[row['key']], ground)


def seat_packet(*layers):
    """Combine the surfaces a cell must clear, irrespective of which detail layer is visible."""
    vertices, indices = [], []
    for layer in layers:
        if layer:
            indices.extend(i+len(vertices) for i in layer['indices'])
            vertices.extend(layer['vertices'])
    return dict(vertices=vertices, indices=indices)


def bake(root, old, new, world, plain=None, sharp_roads=None, permanent=None):
    folder = root/'strip/v1'
    pin = json.loads((root/'pin.json').read_bytes())

    def read(ref):
        body = ref.get('base64', ref)
        data = checked((folder/(body['hash']+'.'+ref.get('ext', 'json'))).read_bytes(), body)
        return checked(base64.b64decode(json.loads(data)), ref) if 'base64' in ref else data

    def put(data, ext='bin'):
        ref = dict(hash=digest(data), bytes=len(data))
        if ext != 'json':
            ref['ext'] = ext
        (folder/(ref['hash']+'.'+ext)).write_bytes(data)
        return ref

    def file(fields):
        raw = bytearray()
        layout = {}
        for k, a in fields.items():
            raw.extend(bytes(-len(raw) % 4))
            name = next(t for t, dt in TYPES.items() if a.dtype == np.dtype(dt))
            layout[k] = [name, len(raw), a.size]
            raw.extend(a.tobytes())
        return dict(**put(raw), layout=layout)

    strip = json.loads(read(pin['strip']))
    overview = strip['overview']
    bundle = read(overview)
    rows = [r for r in strip['rows'] if r['key'] in new]
    if len(rows) != len(new) or not old.keys() <= new.keys():
        raise ValueError('Road outside strip')
    parts = [packet(new[r['key']]) for r in rows]
    deck = plain['squares'] if plain else {}
    bare = [r for r in strip['rows'] if r['key'] in deck and r['key'] not in new]
    permanent = permanent or {}
    if not permanent.keys() <= new.keys():
        raise ValueError('Permanent link outside corridor')
    for row, part in zip(rows, parts):
        key = row['key']
        if key in permanent:
            leg = permanent[key]
            if digest(json.dumps(new[key], sort_keys=True).encode()) != leg['source']:
                raise ValueError('Regenerate the Lenox exit against this road kit')
            triangles = np.array(part['indices']).reshape(-1, 3)
            part['indices'] = np.delete(triangles, leg['remove'], axis=0).ravel().tolist()
    count = len(rows)
    if plain:
        plain_paint(strip, plain, read, put)
    # Some squares carry only the plain deck. They need the same sharp and far
    # clearance checks, but have no GA 400 prefix to strip from the old packet.
    rows += bare
    parts += [None]*len(bare)
    sharp_roads = sharp_roads or {}
    seats = [seat_packet(part, packet(permanent[k]) if k in permanent else None,
                         packet(deck[k]) if k in deck else None,
                         packet(sharp_roads[k]) if k in sharp_roads else None)
             for k, part in zip((r['key'] for r in rows), parts)]
    seat_sharp(rows, seats, read, file)
    rails = tuple(np.concatenate(group) for group in zip(*(far_points(r) for r in json.loads(TABLE.read_text())['rails'])))
    for i, (row, part) in enumerate(zip(rows, parts)):
        # Later base packs may already carry the kit's detached bank.
        # Its replacement lives in the corridor at both scales.
        if part is not None:
            row.pop('bank', None)
        data, idx = cut(row, *(arrays(row[k], read(row[k])) for k in ('terrain', 'coarse')), part, rails, seats[i] if row['key'] in deck or row['key'] in sharp_roads or row['key'] in permanent else None)
        row['far'] = 'far/'+row['key']
        strip['shared'][row['far']] = file({'idx': idx})
        row['coarse'] = file(data)
        if part is None:
            continue
        for tier in ('low', 'high'):
            detail = row[tier]
            mesh = detail['mesh']
            data = strip_old(arrays(mesh, read(mesh)), old.get(row['key']))
            detail['mesh'] = file(data)
            detail['triangles'] -= (mesh['layout']['idx'][2]-data['idx'].size)//3
            detail['decoded'] += detail['mesh']['bytes']-mesh['bytes']
        if 'outer' in row:
            mesh = row['outer']['mesh']
            row['outer']['mesh'] = file(strip_old(arrays(mesh, read(mesh)), old.get(row['key'])))
    buildings = []
    for row in strip['rows']:
        x, z, r, b = row['coverage']
        if not any(x <= u <= r and z <= v <= b for u, v in CORNERS):
            continue
        source = json.loads((world/(row['key'].replace('/', '-')+'.json')).read_bytes())
        buildings.extend(source['buildings'])
        near = row['low']['mesh']
        sky = row['skyline']
        low = arrays(near, read(near))
        base = arrays(sky, read(sky)) if sky else {k: a[:0] for k, a in low.items()}
        enhanced = corner_skyline(row, source, low, base)
        if enhanced is not base:
            row["skyline"] = file(enhanced)
    sheet = paint_corners(strip, read, file, buildings)
    mainline = {r['key']: part for r, part in zip(rows, parts) if part}
    check_ground(strip, dict(zip((r['key'] for r in rows), seats)), read, mainline, deck, plain['piers'] if plain else {})
    strip['road'] = road_file(rows[:count], parts[:count], put, deck, bare, permanent)
    if sum('plain' in r for r in strip['road']['runs']) != len(deck):
        raise ValueError('Plain deck outside strip')
    print('road', strip['road'])
    png = BytesIO()
    sheet.save(png, format='PNG')
    strip['corners'] = put(png.getvalue(), 'png')
    raw, offsets = bytearray(), {}
    for row in strip['rows']:
        for ref in [row['coarse'], row.get('skyline'), row['paint']['192']]:
            if ref and ref['hash'] not in offsets:
                offsets[ref['hash']] = len(raw)
                raw.extend(read(ref))
    strip['overview'] = dict(**put(raw+bundle[overview['crownOffset']:]), offsets=offsets, crownOffset=len(raw))
    pin['baseStrip'] = pin['strip']['hash']
    pin['strip'] = put(json.dumps(strip, separators=(',', ':')).encode(), 'json')
    (root/'road-pin.json').write_text(json.dumps(pin))


def plain_roads():
    """Append GA 13 to the I-85 squares so both leave together when sharp roads mount."""
    plain = json.loads(gzip.decompress(PLAIN.read_bytes()))
    ga13 = json.loads(gzip.decompress(PLAIN.with_name('ga13-plain.json.gz').read_bytes()))
    ramps = json.loads(gzip.decompress(PLAIN.with_name('ramp-links.json.gz').read_bytes()))
    plain['piers'] = {k: len(c['v'])//9 for k, c in plain['squares'].items()}      # the roads below bring their own
    for key, part in [*ga13['squares'].items(), *ramps['squares'].items()]:
        cell = plain['squares'][key]
        offset = len(cell['v']) // 9
        cell['idx'].extend(i + offset for i in part['idx'])
        cell['v'].extend(part['v'])
    return plain


if __name__ == '__main__':
    bake(Path(sys.argv[1]), *(json.loads(gzip.decompress(Path(p).read_bytes())) for p in sys.argv[2:4]), Path(sys.argv[4]),
         plain_roads(), json.loads(gzip.decompress(PLAIN.with_name('ga13.json.gz').read_bytes())),
         json.loads(gzip.decompress(PLAIN.with_name('lenox-west.json.gz').read_bytes())))
