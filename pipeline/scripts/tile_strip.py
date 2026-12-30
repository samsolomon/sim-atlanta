"""Opt-in Buckhead study. Inputs are a pinned local archive and the original tile index."""
import argparse
import gzip
import json
import math
from pathlib import Path

import numpy as np
import rasterio
import shapely as sh
from PIL import Image, ImageDraw
from scipy.spatial import Delaunay
from shapely.affinity import affine_transform
from shapely.geometry import shape

import downtown_terrain as dt
import expanded_canopy as ec
import tile_surface as surface
import strip_pools
from tile_footprints import PLAZA, WINGS, ANNEX, UPTOWN, SPAN_BASE, plaza_box, restore, spans_mouth
from tile_paving import forecourts, intervals, parking, streets
from tile_drawn import undrawn, without_links
from tile_finish import finish, fixtures, unit, spread, linear, STONE, FLAT
import vignette_trees as vt
from tile_release import canonical, digest, validate
from tile_world import BOARD, coverage
from tile_ground import far_ids, far_mesh, planted
from tile_lid import stand
from tile_ns_paint import freight_paint, protect_lenox
from tile_reserves import reserve, sites
from tile_skip import require_all, skipped

STRIP = (-1000, -11300, 3500, BOARD[1])
HALO = 120


def features(raw, kind):
    source = json.loads((raw / f'overture_downtown_{kind}.geojson').read_bytes())
    if source['release'] != '2026-11-18.0':
        raise ValueError('Unexpected release')
    a = vt.DEG * vt.K
    for f in sorted(source['features'], key=lambda e: e['properties']['id']):
        g = affine_transform(shape(f['geometry']), [a, 0, 0, -vt.DEG, -vt.LON0*a, vt.LAT0*vt.DEG])
        for part in sh.get_parts(sh.make_valid(sh.set_precision(g, .01))):
            if not part.is_empty and part.geom_type in ('Polygon', 'LineString'):
                yield f['properties'], part


def rings(g):
    return [list(r.coords)[:-1] for r in [g.exterior, *g.interiors]]


def paint_station_floor(image, left, top):
    """The street and path layer runs over the lowered rail bed.
    End it under the two retaining aprons and the Lindbergh Drive deck."""
    corners = [(2030.88+.976*w-.218*u-left, -7615+.218*w+.976*u-top)
               for w,u in [(-17,-145),(19,-145),(19,130),(-17,130)]]
    ImageDraw.Draw(image).polygon(corners, (169,164,149))


def far_files(out, name, own):
    """A leaf's own far mesh, replacing whatever an earlier bake left in the same folder."""
    for suffix, values in zip(('ids','coarse','far'), own or (None,)*3):
        path = out / f'{name}.{suffix}'
        path.unlink(missing_ok=True)
        if values is not None:
            values.tofile(path)


def pin(index, grid, normals, pixels):
    validate(index.parent, index.name)
    original = json.loads(index.read_bytes())['nodes']
    for key, (x, z, r, b) in coverage():
        if not key.startswith('0/') or z != BOARD[1]:
            continue
        data = gzip.decompress((index.parent / original[key]['sha256']).read_bytes())
        start = x - surface.LEFT
        col, n = start//5, (r-x)//5 + 1
        count = n * ((b-z)//5 + 1)
        row = z - surface.TOP
        grid[row//5, col:col+n] = np.frombuffer(data, '<i2', n)
        normals[row//5, col:col+n] = np.frombuffer(data, '<i2', 3*n, 2*count).reshape(-1, 3)
        pixels[row, start:start+r-x+1] = np.frombuffer(data, 'u1', 3*(r-x+1), 8*count).reshape(-1, 3)


def textures(pic, out, name, interior=None, sizes=(512,800,1152)):
    # Preserve the original 1 m paint at the rim. Sampling it on the
    # 5 m height lattice erases stripes in a line across every road.
    w,h = pic.size
    rgb = np.asarray(pic)
    (out / (name+'.rgb')).write_bytes(rgb[::5,::5].tobytes())
    # Keep the archived outer sample out of the interior filter footprint.
    source = interior if interior is not None else pic
    soft = source.resize((512,512), Image.Resampling.BILINEAR)
    for size in sizes:
        tex = np.array(source.resize((size,size),Image.Resampling.BILINEAR))
        # Use the same filter at all four sides. Transition to the sharp
        # interior over 32 m, even when four leaves share only two slots.
        if size != 512:
            low = np.asarray(soft.resize((size,size), Image.Resampling.BILINEAR))
            ramp = np.clip(np.minimum(np.arange(size),np.arange(size)[::-1])*800/(size*32),0,1)
            a = np.minimum.outer(ramp,ramp)[:,:,None].astype('f4')
            tex = np.rint(a*tex+(1-a)*low).astype('u1')
        for axis in (0,1):
            src, dst = rgb.swapaxes(0,axis), tex.swapaxes(0,axis)
            span = np.arange(src.shape[1])
            for edge in (0,-1):
                values = src[edge]
                dst[edge] = np.column_stack([np.interp(np.linspace(0,span[-1],size),span,c)
                                             for c in values.T]).round().astype('u1')
        Image.fromarray(tex).save(out / f'{name}-{size}.png')


def topology(out, width):
    cols = width//5 + 1
    # Retain every full-resolution edge vertex when simplifying interiors.
    ids = np.array(far_ids(cols), '<u2')
    ix = Delaunay(np.column_stack([ids % cols, ids//cols])).simplices[:, ::-1].astype('<u2')
    if len(set(ix.ravel())) != len(ids):
        raise ValueError('Incomplete rim')
    ids.tofile(out / f'{width}.ids')
    ix.tofile(out / f'{width}.coarse')


def bake(archive, index, out, *, ns_freight_paint=False, ramp_links=False):
    previous = surface.LEFT, surface.TOP, surface.RIGHT, surface.BOTTOM, vt.CACHE
    surface.LEFT, surface.TOP, surface.RIGHT, surface.BOTTOM = (
        STRIP[0]-HALO, STRIP[1]-HALO, STRIP[2]+HALO, STRIP[3]+HALO)
    try:
        _bake(archive, index, out, ns_freight_paint=ns_freight_paint, ramp_links=ramp_links)
    finally:
        surface.LEFT, surface.TOP, surface.RIGHT, surface.BOTTOM, vt.CACHE = previous


def _bake(archive, index, out, *, ns_freight_paint=False, ramp_links=False):
    raw = archive / 'raw'
    files = {}
    for line in (archive / 'SHA256SUMS').read_text().splitlines():
        sha, name = line.split()
        if Path(name).name != name or digest((raw / name).read_bytes()) != sha:
            raise ValueError('Invalid archive member')
        files[name] = sha
    required = {'x74y375.tif', 'UTCMosaic2023.tif', 'routes.json', 'overture_downtown_rail.geojson'}
    required.update(f'overture_downtown_{k}.geojson' for k in ('buildings','building_parts','landuse','roads'))
    required.update(f'strip_{q}_{suffix}' for q in ('032002311','032003200')
                    for suffix in ('valid.npy','chm.tif'))
    if set(files) != required or set(files) != {p.name for p in raw.iterdir() if not p.name.startswith('.')}:
        raise ValueError('Unpinned input')
    out.mkdir(parents=True, exist_ok=True)
    x0, z0, x1, z1 = STRIP
    l, t, r, b = x0-HALO, z0-HALO, x1+HALO, z1+HALO
    vt.CACHE = str(raw)
    ctx = dict(name='strip', bounds=dict(minX=l, minZ=t, maxX=r, maxZ=b),
               buildings=[], roads=[], ground=[], trees=[])
    civil = sites(raw, features, STRIP)
    exclusion = sh.union_all([g for parts in civil.values() for g in parts.values()])
    sh.prepare(exclusion)
    buildings = [(p, g) for p, g in features(raw, 'buildings') if g.geom_type == 'Polygon']
    ctx['buildings'] = [dict(rings=rings(g)) for _, g in buildings]
    ctx['roads'] = [r for p,g in features(raw,'roads') if g.geom_type=='LineString'
                    for r in intervals(p,g)]
    ctx['ground'] = [dict(kind=p['class'], rings=rings(g)) for p, g in features(raw, 'landuse')
                     if g.geom_type == 'Polygon']
    old = ec.published_crowns('r16') + json.loads(
        (ec.PACK / 'expanded-canopy/east-s1.json').read_bytes())['east-s1']['trees']
    _, _, crowns = ec.bake(raw / 'UTCMosaic2023.tif', contexts={'strip':ctx}, crop='strip',
                           out=out / 'crowns.json', neighboring_crowns=old, extra_obstacles=[(exclusion,2)])
    with rasterio.open(raw / 'x74y375.tif') as src:
        xx, zz = np.meshgrid(np.arange(l,r+1,5), np.arange(t,b+1,5))
        dem = dt.pack(dt.read_ground(src, xx, zz))
        if np.any(dem == dt.NODATA):
            raise ValueError('Incomplete DEM')
    image = surface.paint(ctx['ground'], [])
    lots = parking(ctx['roads'],ctx['ground'],buildings,exclusion,crowns['strip']['trees'])
    print('Inferred surface parking m²',round(lots.area))
    sharp = fallback = ctx['roads']
    if ramp_links:
        folder = Path(__file__).parents[1]/'prototypes/ga400'
        def masks(name):
            return json.loads(gzip.decompress((folder/name).read_bytes()))['cleanByWay']
        # GA 13 has a deck at every distance. The sharp highway already has its own ramp cuts.
        sharp = without_links(sharp, masks('ga13-plain.json.gz'))
        # The west Lenox exit is a single mapped feature across ways
        # 29347048 and 678209709. Both halves now have a permanent deck.
        before_lenox = len(sharp)
        sharp = [r for r in sharp if r.get('feature') != '9779ac7b-a2c8-4835-bb74-160ba517821e']
        if len(sharp) == before_lenox:
            raise ValueError('West Lenox exit missing from strip road paint')
        fallback = without_links(sharp, masks('ramp-links.json.gz'))
    # Removing duplicate paint must leave the surveyed North Line ground unchanged.
    paved, ink = streets(image,fallback,lots,l,t,grade_roads=ctx['roads'])
    closest, close = (streets(image.copy(),undrawn(sharp if i85 else fallback,i85),lots,l,t)[1] for i85 in (True,False))
    grade = np.array(image)
    grade[paved] = (118,120,124)
    grid, normals = surface.surface(Image.fromarray(grade), dem)
    forecourts(image,l,t)
    reservations, normals, pixels = reserve(civil,l,t,grid,image)
    (out/'reserves.json').write_bytes(canonical(reservations))
    near = Image.fromarray(pixels)
    image, nearest = near.copy(), near.copy()
    rail_paint = freight_paint(image.size, l, t) if ns_freight_paint else None
    if rail_paint is not None:
        protect_lenox(rail_paint, l, t, ctx['roads'])
    for pic, layer in ((image,ink),(near,close),(nearest,closest)):
        pic.paste(layer, mask=layer.getchannel('A'))
        paint_station_floor(pic,l,t)
        if rail_paint is not None:
            pic.paste(rail_paint, mask=rail_paint.getchannel('A'))
    charts = []
    for pic, sizes in ((near,(512,800)),(nearest,(1152,))):
        pixels = np.array(pic)
        pin(index, grid.copy(), normals.copy(), pixels)
        charts.append((Image.fromarray(pixels),pic,sizes))
    pixels = np.array(image)
    pin(index, grid, normals, pixels)
    image = Image.fromarray(pixels)

    def height(x, z):
        return round(surface.height(grid, x, z) - 323.8, 2)

    cells = {}
    for key, box in coverage(STRIP):
        if not key.startswith('0/'):
            continue
        x, z, right, bottom = box
        name = key.replace('/', '-')
        i, j = x-l, z-t
        width = right-x
        region = np.s_[j//5:j//5+161, i//5:i//5+width//5+1]
        (out / (name+'.raw')).write_bytes(grid[region].tobytes()+normals[region].tobytes())
        for near, unpinned, sizes in charts:
            pic = near.crop((i,j,i+width+1,j+801))
            interior = unpinned.crop((i,j,i+width+1,j+801)) if z+800==z1 else None
            textures(pic, out, name, interior, sizes)
            if sizes == (1152,):      # High's third and fourth squares, which draw I-85 as well
                textures(pic, out, name+'-i85', interior, (512,))
        # The stand-in mesh shows where the near square, and so the real road, is not loaded.
        (out / (name+'.rgb')).write_bytes(np.asarray(image.crop((i,j,i+width+1,j+801)))[::5,::5].tobytes())
        cells[key] = dict(name=name, coverage=box, bounds=list(box), buildings=[], roofs=[], trees=[],
                          low=0, units=[], lamps=[], y=height(x+width/2,z+400))

    def owner(u, v, bounds):
        if not (x0 <= u < x1 and z0 <= v < z1):
            return None
        cell = cells[f'0/{math.floor((u+30600)/800)}/{math.floor((v+32100)/800)}']
        cell['bounds'] = [fn(a,b) for fn,a,b in zip((min,min,max,max),cell['bounds'],bounds)]
        return cell

    park = []
    roof_paint = []
    reasons = {site+' '+k:g for site, parts in civil.items() for k,g in parts.items()}
    inset = exclusion.buffer(-2)
    towers = [g for p,g in features(raw,'building_parts') if p['building_id']==UPTOWN and p['num_floors']==15]
    if len(towers) != 2:
        raise ValueError('Uptown tower parts changed')
    decisions = []
    replaced, met = skipped(), set()

    def emit(cell, props, g, base, level=None):
        h = round(props['height'] or (props['num_floors'] or 2)*3.2, 2)
        if level is not None:
            h = round(level-323.8-base, 2)
        ring = rings(sh.orient_polygons(g, exterior_cw=True))[0]
        positions = {v:k for k,v in enumerate(ring)}
        idx = [positions[v] for tri in sh.get_parts(sh.constrained_delaunay_triangles(sh.Polygon(ring)))
               for v in list(sh.orient_polygons(tri, exterior_cw=True).exterior.coords)[:3]]
        xyz = [[x,round(base+h,2),z] for x,z in ring]
        pitch=0
        if level is None and len(ring)==4 and 3<=h<=10:
            sides = [math.dist(ring[m],ring[m-1]) for m in range(4)]
            if min(sides)>=5 and max(sides)<=28:
                pitch=min(2.6,min(sides)*.22)
        paint,style,roof_colour = finish(props,h,flat_area=0 if pitch else g.area)
        if props['id'] in (PLAZA, WINGS, ANNEX):
            # Pale piers and dark bays, with a windowless mechanical cap.
            paint = linear(STONE[2]) + linear(FLAT[3])
            style = -1 if level == 385 else 1
            roof_colour = '#'+FLAT[3]
        roof_paint.append((xyz,roof_colour))
        cell['buildings'].append([xyz,base,paint,idx,style])
        if level is None and h>10 and g.area>300 and props.get('class')!='parking':
            fixture=unit(g,xyz[0][1])
            if fixture:
                cell['units'].append((g.area,fixture))
        if pitch:
            cell['roofs'].append([xyz,paint[3:],pitch])
        if props.get('name')=='Park Avenue Condominiums':
            park.append([cell['name'], g.bounds[1], len(xyz)])

    for props, g in buildings:
        a,c,e,f = g.bounds
        u,v = (a+e)/2,(c+f)/2
        if not (x0 <= u < x1 and z0 <= v < z1):
            continue
        # A modelled landmark stands here. Trees, parking and lamps still see the footprint.
        if props['id'] in replaced:
            met.add(props['id'])
            print('Replaced footprint', props['id'], replaced[props['id']])
            continue
        pieces = [(g, None)]
        if exclusion.intersects(g):
            pieces, decision = restore(props, g, exclusion, inset, towers, reasons)
            decision['owner'] = f'0/{math.floor((u+30600)/800)}/{math.floor((v+32100)/800)}'
            decisions.append(decision)
            print('Civil footprint', json.dumps(decision, sort_keys=True))
        # Keep all pieces under the original owner, including overhangs.
        placed = []
        for piece, level in pieces:
            base = height(u, v)
            if piece is not g or level is not None:
                # A clipped centroid can lie in the excavation. Seat the
                # restored walls at the lowest sampled edge instead.
                base = min(height(x,z) for x,z in piece.exterior.coords)
                if spans_mouth(props['id'], piece):
                    base = round(SPAN_BASE-323.8, 2)
            placed.append((piece, base, level))
        for piece, base, level in stand(g, props['height'] or (props['num_floors'] or 2)*3.2, placed):
            cell = owner(u, v, piece.bounds)
            emit(cell, props, piece, base, level)
            if props['id'] == PLAZA and level == 379.2:
                cap = sh.set_precision(plaza_box(-12,-8,18,14),.01)
                if not piece.contains(cap):
                    raise ValueError('Resurgens roof setback changed')
                emit(cell, props, cap, round(level-323.8,2), 385)
    require_all(replaced, met)
    (out/'civil-buildings.json').write_bytes(canonical(decisions))
    if park != [['0-41-26',-11300.63,13]]:
        raise ValueError(park)
    for k,(u,v,h,rad) in enumerate(crowns['strip']['trees']):
        radius = rad * 1.3
        cell = owner(u,v,(u-radius,v-radius,u+radius,v+radius))
        if cell is not None:
            cell['trees'].append([u,height(u,v),v,h,rad,abs(math.floor(u*17+v*3))%5])
            cell['low'] += int(k < crowns['strip']['lowCount'])
    for u,v,h,rad in planted():                # street trees the canopy survey does not list
        cell = owner(u,v,(u-rad,v-rad,u+rad,v+rad))
        if cell is not None:
            # Low draws a leaf's first `low` trees, so these go in just behind them.
            cell['trees'].insert(cell['low'],[u,height(u,v),v,h,rad,abs(math.floor(u*17+v*3))%5])
            cell['low'] += 1
    for u,v,lot in fixtures(ctx['roads'],lots,exclusion,buildings,crowns['strip']['trees']):
        cell=owner(u,v,(u-1,v-1,u+1,v+1))
        if cell is not None:
            cell['lamps'].append([u,height(u,v),v,lot])
    for cell in cells.values():
        cell['units']=[u for _,u in sorted(cell['units'],key=lambda p:-p[0])[:16]]
        cell['lamps']=spread(cell['lamps'])
    for width in {c['coverage'][2]-c['coverage'][0] for c in cells.values()}:
        topology(out, width)
    for cell in cells.values():
        x,z,right,_ = cell['coverage']
        far_files(out, cell['name'], far_mesh(grid[(z-t)//5:(z-t)//5+161, (x-l)//5:(right-l)//5+1], x, z))
    # Distant colour is baked as one world too, so overhangs cross cuts.
    far = image.copy()
    brush = ImageDraw.Draw(far)
    for xyz,colour in roof_paint:
        brush.polygon([(u-l,v-t) for u,_,v in xyz], colour)
    # Keep a pristine roof and road base. The overview carries the seasonal circles.
    for cell in cells.values():
        x,z,right,bottom = cell['coverage']
        far.crop((x-l,z-t,right-l+1,bottom-t+1)).resize(
            (192,192),Image.Resampling.BILINEAR).save(out / (cell['name']+'-192.png'))
        (out / (cell['name']+'.json')).write_bytes(canonical(cell))
    manifest = dict(schema=2, mask=STRIP, archive=files, prior=index.name, park=park, keys=list(cells),
                    combined=dict(coverage((x0,z0,x1,BOARD[3]))))
    if ns_freight_paint:
        manifest['nsFreight'] = 'lenox-v1'
    (out/'world.json').write_bytes(canonical(manifest))
    strip_pools.apply(out)
    print('Park Avenue', park, 'leaves', len(cells), 'buildings', sum(len(c['buildings']) for c in cells.values()),
          'crowns',sum(len(c['trees']) for c in cells.values()))


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    for name in ('archive','index','out'):
        p.add_argument(name,type=Path)
    p.add_argument('--ns-freight-paint', action='store_true',
                   help='paint the Buckhead freight ground approaches in the existing charts')
    p.add_argument('--ramp-links', action='store_true',
                   help='omit paint under GA 13 and the two plain I-85 ramp links on the road overlay')
    args = p.parse_args()
    bake(args.archive,args.index,args.out,ns_freight_paint=args.ns_freight_paint,ramp_links=args.ramp_links)
