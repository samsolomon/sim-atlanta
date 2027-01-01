"""Validate the staged strip, its neighbouring cuts and the archived join."""
import io
import json
import re
from pathlib import Path

import numpy as np
import shapely as sh
from PIL import Image

from tile_audit import unpack
from tile_ground import TABLE, far_cover, seats
from tile_release import digest, LIMIT
from tile_world import BOARD, coverage
from tile_strip import STRIP
from strip_street_spots import OUT as SPOTS, surfaces

LAWN = (0xb5, 0xbd, 0x97)     # tile_surface.py's ground

# The squares with I-85, and those with GA 400 or I-85. High draws their road in its third and fourth square from a
# mesh of their own.
I_85 = {'0/40/31', '0/41/30', '0/41/31', '0/42/30'}
ROAD_SQUARES = I_85 | {'0/40/26', '0/40/27', '0/41/26', '0/41/27', '0/41/28', '0/41/29'}

RAIL = Path(__file__).parents[2]/'web/src/city/tiles/north-track.ts'


def lamp_bases(mesh, x, z):
    """Where each lamp post baked into a strip mesh stands, City metres. A lamp is six post
    corners, .2 m into its surface, then the four of its warm cap (compact.mjs)."""
    p = mesh['p'].reshape(-1,3).astype(float)
    cap = np.flatnonzero((mesh['style'] == -3) & (mesh['c'].reshape(-1,3) == (201,155,86)).all(1))[::4]
    a, b = p[cap-6], p[cap-5]
    return [(x+(u+v)/80-300, y/40-100+.2, z+(w+t)/80-300) for (u,y,w),(v,_,t) in zip(a,b)]


def bank_surfaces(points):
    """A pack's own wall tops and beds as surfaces for stray_lamps: triangles of (x, y, z), City metres."""
    out = []
    for (ax,ay,az),(bx,by,bz),(cx,cy,cz) in np.asarray(points,float).reshape(-1,3,3):
        area = (bx-ax)*(cz-az)-(cx-ax)*(bz-az)
        if not area:
            continue
        def level(x, z, a=(ax,ay,az), e=(bx-ax,by-ay,bz-az), f=(cx-ax,cy-ay,cz-az), area=area):
            u = ((x-a[0])*f[2]-f[0]*(z-a[2]))/area
            w = (e[0]*(z-a[2])-(x-a[0])*e[2])/area
            return a[1]+u*e[1]+w*f[1]
        out.append((sh.Polygon([(ax,az),(bx,bz),(cx,cz)]), level, False))
    return out


def stray_lamps(bases, ground, drawn):
    """The lamps that do not stand on what is drawn under them: the terrain or a wall bank over it,
    whichever is higher, or a deck. `drawn` holds (shape, level, is deck), as strip_street_spots.surfaces()."""
    out = []
    for x, y, z in bases:
        point = sh.Point(x, z)
        tops = [(level(x, z), deck) for shape, level, deck in drawn if shape.distance(point) < 1e-6]
        surfaces = [max([ground(x, z), *[top for top, deck in tops if not deck]])]
        surfaces += [top for top, deck in tops if deck]
        if min(abs(y-s) for s in surfaces) > .4:
            out.append((round(float(x),1), round(float(z),1), round(float(y),2), round(float(surfaces[0]),2)))
    return out


def terrain_height(pos, idx, cols):
    """The drawn terrain's height at (x, z), from its own triangles."""
    cells = {}
    for tri in idx.reshape(-1,3).astype(int):
        cells.setdefault((int((tri % cols).min()), int((tri // cols).min())), []).append(pos[tri])
    x0, z0 = pos[0,0], pos[0,2]
    def height(x, z):
        cell = (min(int((x-x0)/5), cols-2), min(int((z-z0)/5), 159))
        for a, b, c in cells[cell]:
            area = (b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2])
            u = ((x-a[0])*(c[2]-a[2])-(c[0]-a[0])*(z-a[2]))/area
            w = ((b[0]-a[0])*(z-a[2])-(x-a[0])*(b[2]-a[2]))/area
            if u >= -1e-6 and w >= -1e-6 and u+w <= 1+1e-6:
                return a[1]+u*(b[1]-a[1])+w*(c[1]-a[1])
        raise ValueError('Lamp outside its terrain')
    return height


def checked(root, ref):
    name = ref['hash']
    if not re.fullmatch('[0-9a-f]{64}', name):
        raise ValueError('Invalid reference')
    body = (root / 'strip' / name).read_bytes()
    if not 0 < len(body) == ref['bytes'] <= LIMIT or digest(body) != name:
        raise ValueError('Invalid packet')
    return body


def road_light(mesh):
    """The points and light of a mesh's lit road: compact.mjs stores ROAD_BASE + 1000 * light in base."""
    base = mesh['base']
    road = (base >= -32000) & (base <= -31000)
    return mesh['p'].reshape(-1,3)[road], base[road]


def same_road(key, outer, high):
    """High's four near squares draw one road: a square in third or fourth place must not lose its light,
    or cut a shared edge differently from its neighbour."""
    if not all(np.array_equal(a,b) for a,b in zip(road_light(outer),road_light(high))):
        raise ValueError(('Outer square road differs from High',key))


def audit(root, original):
    index = json.loads(checked(root,json.loads((root / 'strip.json').read_bytes())))
    old = json.loads(original.read_bytes())['nodes']
    if index['schema'] != 2 or index['prior'] != original.name or index['mask'] != list(STRIP):
        raise ValueError('Wrong release')
    mask = {k:list(v) for k,v in coverage(STRIP) if k.startswith('0/')}
    if sorted(mask) != sorted(r['key'] for r in index['rows']):
        raise ValueError('Missing or duplicate strip cell')
    # Without it City quietly shows Low's square: an unlit road, and I-85 as paint.
    outer = {r['key'] for r in index['rows'] if r.get('outer')}
    if outer != ROAD_SQUARES:
        raise ValueError(('Wrong squares with a road of their own',sorted(outer ^ ROAD_SQUARES)))

    records = json.loads(checked(root,index['reservations']))
    sites = {'Buckhead','Lenox','Lindbergh Center'}
    expected = {(name,part) for name in sites for part in ('platform','concourse')}
    expected.update({('Armour Yard','lead'),('Armour Yard','yard'),('Guideway','corridor')})
    expected.update(('Buckhead',part) for part in ['entrances','median','openings',*(f'cover{i}' for i in range(6))])
    expected.update(('Lenox',part) for part in ['entrances','tunnel','westPortal','eastPortal'])
    expected.update(('Lindbergh Center',part) for part in ['uptown','cut'])
    expected.update(('Canterbury Junction',part) for part in ['split','redBridge','northAllowance'])
    if sorted(expected) != sorted((r['site'],r['part']) for r in records):
        raise ValueError('Incomplete civil reservation')
    pads = []
    for rec in records:
        footprint = sh.geometry.shape(rec['footprint'])
        if footprint.is_empty or not footprint.intersects(sh.box(*mask[rec['owner']])):
            raise ValueError('Reservation outside owner')
        np.testing.assert_allclose(footprint.bounds,rec['bounds'],atol=.02)
        if rec['site']=='Canterbury Junction' and rec['graded']:
            raise ValueError('Unexpected junction terrain change')
        if rec['part']=='median':
            if rec['profile'] != TABLE.name:
                raise ValueError('Wrong ground table')
        if rec['part'] in ('yard','cut'):
            pads.append((footprint.buffer(-.1),round(rec['gradeM']*40)-12952))

    def arrays(spec):
        data = checked(root,spec)
        types = dict(Uint16Array='<u2', Uint32Array='<u4', Int16Array='<i2', Int8Array='i1', Uint8Array='u1')
        result = {}
        end = 0
        for key,(kind,offset,length) in spec['layout'].items():
            if offset != (end+3)//4*4 or length < 0:
                raise ValueError('Invalid typed range')
            result[key] = np.frombuffer(data,types[kind],length,offset)
            end = offset + result[key].nbytes
        if end != len(data):
            raise ValueError('Trailing data')
        if 'p' in result and 'idx' in result and result['idx'].size and result['idx'].max() >= len(result['p'])//3:
            raise ValueError('Invalid index')
        return result

    shared = {k:arrays(spec)['idx'] for k,spec in index['shared'].items()}
    # Pinned DEM checkpoints on the 5 m grid. The North Line and
    # surface above Lenox must not collapse onto an assumed rail bed.
    # The hill put back over the southwest mouth lifts (2920,-10050) by .1. The caps in the
    # northeast mouth lower the two nodes there by .1 and .2.
    probes = {(2655,-8660):276.3, (2670,-8675):276.5, (3145,-10205):283.5,
              (2920,-10050):277.5, (2915,-10055):277.4, (3355,-10325):280.6,
              (3345,-10340):280.6, (2030,-7615):259.7, (2140,-10585):290.8}
    pairs = joins = 0
    edges = {}
    # Every lamp the strip draws: the posts in each square's meshes, and City's street lamps.
    # Decks from their source; wall banks only as this pack carries them.
    drawn, street, stray = [s for s in surfaces() if s[2]], json.loads(SPOTS.read_text())['lamps'], []
    for row in index['rows']:
        if 'bank' in row:
            x,z = mask[row['key']][:2]
            drawn += bank_surfaces((arrays(row['bank'])['p'].reshape(-1,3).astype('i4') + [40*x,-12952,40*z])/40)
    standing = set()
    for row in index['rows']:
        key = row['key']
        x,z,r,b = mask[key]
        a,c,e,f = row['bounds']
        if row['coverage'] != mask[key] or not (a<=x<r<=e and c<=z<b<=f):
            raise ValueError('Coverage mismatch')
        width = r-x
        shape = (161,width//5+1)
        g,parent,coarse = (arrays(row[k]) for k in ('terrain','fallback','coarse'))
        if row['skyline'] is not None:
            arrays(row['skyline'])
        if shared[str(width)].max() >= np.prod(shape) or shared[row.get('far','far'+str(width))].max() >= len(coarse['p'])//3:
            raise ValueError('Out of range topology')
        # Ground on the retaining walls: inside its square, facing up, and never over a road or track.
        bank = arrays(row['bank']) if 'bank' in row else None
        if bank is not None:
            q = bank['p'].reshape(-1,3).astype('i4') + [40*x,-12952,40*z]
            up = bank['n'].reshape(-1,3)[:,1]
            if len(q)%3 or len(bank['uv']) != 2*len(q) or (bank['p'].reshape(-1,3)[:,[0,2]] > [40*width,40*800]).any() or (up <= 0).any():
                raise ValueError(('Bad wall top',key))
            uv = bank['uv'].reshape(-1,3,2).astype(int)
            off = np.abs(uv-np.stack([q[:,0]/40+30600,32100-q[:,2]/40],1).reshape(-1,3,2)).max((1,2)) > .51
            # A bed takes one lawn's paint. Everything else takes the paint under it.
            spots = np.unique(uv[off].reshape(-1,2),axis=0)
            for size in (512,800,1152) if len(spots) else ():
                image = np.asarray(Image.open(io.BytesIO(checked(root,row['paint'][str(size)]))).convert('RGB'))
                for u,v in spots:
                    at = [int((32100-v-z)*size/800),int((u-30600-x)*size/width)]
                    if (uv[off] != uv[off][:,:1]).any() or min(at) < 0 or max(at) >= size or tuple(image[tuple(at)]) != LAWN:
                        raise ValueError(('Wall top wears the wrong paint',key,u-30600,32100-v))
        for tier in ('high','low'):
            spec = row[tier]
            m = arrays(spec['mesh'])
            if spec['decoded'] != spec['mesh']['bytes']+row['terrain']['bytes']+(row['bank']['bytes'] if bank else 0) or (
                    spec['triangles']*3 != len(m['idx'])+len(shared[str(width)])+(len(bank['p'])//3 if bank else 0)):
                raise ValueError('Cost mismatch')
        high = arrays(row['high']['mesh'])
        if 'outer' in row:
            # Low's square with High's road in it.
            m,plain = arrays(row['outer']['mesh']),arrays(row['low']['mesh'])
            if key in I_85 and (len(m['idx']) <= len(plain['idx']) or len(m['style']) <= len(plain['style'])):
                raise ValueError(('No I-85 in the outer square',key))
            same_road(key, m, high)
        elif len(road_light(high)[1]):
            raise ValueError(('High road without an outer square',key))
        pos = g['p'].reshape(*shape,3).astype('i4') + [40*x,-12952,40*z]
        ground = terrain_height(pos.reshape(-1,3)/40, shared[str(width)], shape[1])
        meshes = [row['low']['mesh'], row['high']['mesh']] + ([row['outer']['mesh']] if 'outer' in row else [])
        for mesh in meshes:
            stray += stray_lamps(lamp_bases(arrays(mesh), x, z), ground, drawn)
        here = [(i, l) for i, l in enumerate(street) if x <= l[0] < r and z <= l[1] < b]
        standing.update(i for i, _ in here)
        stray += stray_lamps([(l[0], l[3] if len(l) > 3 else ground(l[0], l[1]), l[1]) for _, l in here], ground, drawn)
        # The road and track levels replace the older median and Lenox portal grades. A node can sit
        # lower than its own level only to clear the road or track beside it.
        ceiling,seated,_ = seats(pos[:,:,0]/40,pos[:,:,2]/40)
        if (pos[:,:,1] > ceiling*4-12952+2.001).any():
            raise ValueError(('Ground above a road or track',key))
        if (pos[:,:,1] < ceiling*4-12952-40)[seated].any():
            raise ValueError(('Ground more than 1 m below its road or track',key))
        q = coarse['p'].reshape(-1,3).astype('i4')
        cols = shape[1]
        over = far_cover(q[:,0]//200+cols*(q[:,2]//200),shared[row.get('far','far'+str(width))].reshape(-1,3),q[:,1]/4,cols,x,z)
        if over > .01:
            raise ValueError(('Far ground covers a track',key,over/10))
        # City refuses to open the strip if these squares' ground changes.
        held = re.search(r"\['"+key+r"','([0-9a-f]{64})','([0-9a-f]{64})'\]",RAIL.read_text())
        if held and held.groups() != (row['terrain']['hash'],row['coarse']['hash']):
            raise ValueError(('Pinned rail ground changed',key))
        for u,v in list(probes):
            if x<=u<r and z<=v<b:
                if pos[(v-z)//5,(u-x)//5,1] != round(probes.pop((u,v))*40)-12952:
                    raise ValueError(('Civil profile mismatch',u,v))
        for pad,height in pads:
            if pad.intersects(sh.box(x,z,r,b)):
                inside = sh.contains_xy(pad,pos[:,:,0]/40,pos[:,:,2]/40)
                np.testing.assert_array_equal(pos[:,:,1][inside],height)
        normal = g['n'].reshape(*shape,3)
        uv = g['uv'].reshape(*shape,2)
        tex = {s:np.asarray(Image.open(io.BytesIO(checked(root,row['paint'][str(s)])))) for s in (512,800,1152)}
        checked(root,row['paint']['192'])
        own = np.asarray(Image.open(io.BytesIO(checked(root,row['outer']['paint'])))) if 'outer' in row else tex[512]
        # The first vertices of the merged fallback are its ground, before the skyline.
        p = parent['p'].reshape(-1,3).astype('i4') + [40*(x-300),-4000,40*(z-300)]
        lookup = {tuple(q):i for i,q in enumerate(p[:len(coarse['p'])//3])}
        for side, sl in [((x,z,r,z),np.s_[0,:]),((x,b,r,b),np.s_[-1,:]),
                         ((x,z,x,b),np.s_[:,0]),((r,z,r,b),np.s_[:,-1])]:
            ids = [lookup[tuple(q)] for q in pos[sl]]
            for attr,expected in [('p',g['p'].reshape(*shape,3)),('uv',uv),('n',normal)]:
                np.testing.assert_array_equal(coarse[attr].reshape(-1,expected.shape[-1])[ids],expected[sl])
            np.testing.assert_array_equal(parent['n'].reshape(-1,3)[ids],normal[sl])
            values = [pos[sl],normal[sl],uv[sl],parent['c'].reshape(-1,3)[ids]]
            values += [t[sl] for t in tex.values()]+[own[sl]]
            trace = tuple(v.tobytes() for v in values)
            if side in edges:
                if trace != edges[side]:
                    raise ValueError(('Neighbour mismatch',side))
                pairs += 1
            edges[side] = trace
        if b == BOARD[1]:
            node = old['0/'+key.split('/')[1]+'/32']
            h,n,rgb,_ = unpack((original.parent/node['sha256']).read_bytes(),node['coverage'])
            np.testing.assert_array_equal(pos[-1,:,1],h[0].astype('i4')*4-12952)
            np.testing.assert_array_equal(normal[-1],np.floor(n[0].astype(float)*127/32767+.5))
            for size,paint in tex.items():
                samples = rgb[0]
                expected = np.column_stack([np.interp(np.linspace(0,width,size),np.arange(width+1),ch)
                                            for ch in samples.T]).round().astype('u1')
                np.testing.assert_array_equal(paint[-1,:,:3],expected)  # alpha is the lamp pool
            joins += 1
    if stray or len(standing) != len(street):
        raise ValueError(('Lamp off its surface', len(stray), len(street)-len(standing), stray[:6]))
    if probes or (pairs,joins) != (60,6):
        raise ValueError('Incomplete joins')
    return pairs,joins


if __name__ == '__main__':
    import sys
    print(audit(Path(sys.argv[1]),Path(sys.argv[2])))
