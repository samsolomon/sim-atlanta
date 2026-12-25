"""Inferred civil footprints for scenery. No track construction or train routing."""
import json
import math
from collections import defaultdict

import numpy as np
import shapely as sh
from affine import Affine
from rasterio.features import rasterize
from scipy.ndimage import distance_transform_edt, gaussian_filter
from shapely.ops import substring

import vignette_trees as vt


def station_footprints(raw, guides):
    stops = defaultdict(list)
    for stop in json.loads((raw/'routes.json').read_bytes())['stops']:
        for name in ('Buckhead', 'Lenox', 'Lindbergh Center'):
            if stop['name'] == name.upper()+' STATION':
                stops[name].append(((stop['lon']-vt.LON0)*vt.DEG*vt.K, (vt.LAT0-stop['lat'])*vt.DEG))
    if len(stops) != 3:
        raise ValueError('Incomplete station snapshot')
    for name, points in stops.items():
        # Stop positions can be a train length beyond the platform midpoint.
        # Check the GTFS association, then use the mapped platform centres.
        center = sh.Point({'Buckhead':(2138,-10586), 'Lenox':(3143,-10205),
                           'Lindbergh Center':(2030,-7615)}[name])
        if center.distance(sh.MultiPoint(points).centroid)>175:
            raise ValueError('Station association changed '+name)
        line = min(guides, key=lambda g: g.distance(center))
        s = line.project(center)
        if line.distance(center) > 40 or min(s,line.length-s) < 45:
            raise ValueError('Station outside guideway '+name)
        a,b = line.interpolate(s-45),line.interpolate(s+45)
        theta = math.atan2(b.y-a.y,b.x-a.x)

        def pad(length, width):
            rect = sh.box(-length/2,-width/2,length/2,width/2)
            rotated = sh.affinity.rotate(rect,theta,use_radians=True)
            return sh.affinity.translate(rotated,center.x,center.y)
        # Set aside both platform approaches and the wider transverse hall.
        width = 54 if name == 'Lindbergh Center' else 36
        yield name, {'platform':pad(210,width), 'concourse':pad(70,90)}


# Inferred formation levels in the DEM datum. Negative mapped levels say
# which way a crossing goes, not its depth. Keep the cover over Lenox intact.
FLOOR = {'Lenox':None, 'Lindbergh Center':259.7, 'Buckhead':290.8}
MEDIAN = [(-10693,289.7),(-10586,290.8),(-10555,291.1),(-10490,292.4),(-10365,292.4),
          (-10320,291.8),(-10188,286.3)]


def sites(raw, features, mask):
    board = sh.box(*mask)
    lines, leads, crossovers = [], [], []
    spans = defaultdict(list)
    north = []
    for props,g in features(raw,'rail'):
        if props['class'] != 'subway' or not g.intersects(board):
            continue
        name = props.get('name')
        if name == 'Armour Yard Lead':
            leads.append(g)
        elif name or g.bounds[1] < -7059:
            lines.append(g)
        if name == 'Canterbury Junction Crossover':
            crossovers.append(g)
        if name not in ('MARTA 400 Line','MARTA North Line'):
            continue
        if name == 'MARTA North Line' and g.distance(sh.Point(2656,-8659))<25 and g.bounds[1]<-9000:
            north.append(g)
        for flag in props.get('rail_flags') or []:
            segment = substring(g,*flag['between'],normalized=True)
            if not segment.intersects(board):
                continue
            z = segment.centroid.y
            if 'is_bridge' in flag['values'] and z < -8700:
                spans['redBridge' if name == 'MARTA 400 Line' else 'goldBridge'].append(segment)
            if 'is_tunnel' in flag['values']:
                if name == 'MARTA 400 Line':
                    spans['covers'].append(segment)
                elif z < -9900:
                    spans['tunnel'].append(segment)
                elif z < -7400:
                    spans['uptown'].append(segment)

    def band(key,width):
        if len(spans[key]) < 2:
            raise ValueError('Missing paired alignment '+key)
        return sh.union_all(spans[key]).buffer(width,cap_style='flat')

    yard, = [g for p,g in features(raw,'landuse') if p.get('name') == 'MARTA Armour Yard']
    red = band('redBridge',9)
    # No bridge tags on the continuing North Line at the fork. Preserve
    # ground throughout this reach, even where the later span is mapped.
    neutral = sh.union_all(north).buffer(9).intersection(sh.box(2600,-9950,3000,-8650))
    covers, tunnel, uptown = band('covers',8),band('tunnel',10),band('uptown',10)
    # These two nodes are the divergence, well north of Lindbergh.
    nodes = sh.MultiPoint([(2656,-8659),(2669,-8677)])
    junction = sh.union_all([nodes,*crossovers]).convex_hull.buffer(12)
    tracks = sh.union_all(lines)
    if any(tracks.distance(node)>2 for node in nodes.geoms):
        raise ValueError('Canterbury nodes moved')
    corridor = tracks.buffer(6).difference(sh.union_all([red,neutral,tunnel,uptown,junction]))
    result = {'Guideway':{'corridor':corridor},
              'Armour Yard':{'lead':sh.union_all(leads).buffer(6),'yard':yard},
              'Canterbury Junction':{'split':junction,'redBridge':red,'northAllowance':neutral}}
    result.update(dict(station_footprints(raw,lines)))

    # Approach cuts continue just inside each mapped portal. A future fascia
    # hides the terrain transition. The tunnel roof remains ordinary ground.
    mouths = defaultdict(list)
    for line in spans['tunnel']:
        for pt in (line.coords[0],line.coords[-1]):
            name = 'westPortal' if pt[0]<3100 else 'eastPortal'
            mouths[name].append(sh.Point(pt))
    lenox = result['Lenox']
    lenox.update(tunnel=tunnel, entrances=sh.union_all([
        sh.Point(3045,-10186).buffer(14),sh.Point(3120,-10229).buffer(14)]))
    for name,points in mouths.items():
        if len(points)!=2:
            raise ValueError('Missing Lenox portal pair')
        mouth = sh.MultiPoint(points)
        arc = tracks.intersection(mouth.centroid.buffer(100)).difference(tunnel.buffer(1))
        # Only the outward approach. The mouth overlaps the cap by one cell.
        lenox[name] = sh.union_all([arc.buffer(9),mouth.convex_hull.buffer(9)])

    buckhead = result['Buckhead']
    median = tracks.intersection(sh.box(2000,-10693,2400,-10188)).buffer(9,cap_style='flat')
    # Keep each direction's original extents in addition to the union mask.
    for i,segment in enumerate(spans['covers']):
        buckhead[f'cover{i}'] = segment.buffer(4,cap_style='flat')
    buckhead.update(openings=median.difference(covers),
                    entrances=sh.union_all([sh.Point(2196,-10370).buffer(14),
                                            sh.Point(2257,-10436).buffer(14)]),
                    median=median)
    lindbergh = result['Lindbergh Center']
    lindbergh.update(uptown=uptown,cut=lindbergh['platform'].union(
        tracks.intersection(sh.box(1950,-7860,2160,-7550)).buffer(14)))
    return {name:{part:g.intersection(board) for part,g in parts.items()}
            for name,parts in result.items()}


def reserve(sites, left, top, grid, image):
    """Apply the civil profile to the existing 5 m grid without new meshes."""
    records = []
    pixels = np.array(image)
    world = grid.astype('f4')
    guide = gaussian_filter(world,1.5)-2
    z = top + 5*np.arange(len(grid))
    median = np.interp(z,*zip(*MEDIAN))[:,None]*10
    for name,parts in sites.items():
        for part,shape in parts.items():
            def mask(step, size):
                transform = Affine.translation(left-step/2,top-step/2)*Affine.scale(step)
                return rasterize([(shape,1)], out_shape=size, transform=transform, dtype='uint8').astype(bool)
            inside = mask(5,grid.shape)
            if not inside.any():
                raise ValueError('Empty civil reservation '+part)
            level = None
            grade = None
            shoulder = 20
            if part in ('corridor','lead'):
                level = guide
            elif part == 'yard':
                grade = round(float(np.median(grid[inside])))/10
                level = grade*10
            elif part in ('westPortal','eastPortal','cut'):
                grade = {'westPortal':277.4,'eastPortal':280.8,'cut':259.7}[part]
                level = grade*10
                shoulder = 10
            elif part == 'median':
                level = median
                shoulder = 10
            elif part == 'platform':
                grade = FLOOR[name]
            elif part in ('entrances','concourse'):
                # Surface access follows the local ground. Do not flatten
                # dropped bridge decks into the rail bed.
                grade = round(float(np.median(grid[inside])))/10
            if level is not None:
                weight = np.clip(1-distance_transform_edt(~inside)*5/shoulder,0,1)
                world += weight * (level-world)
                paint = mask(1,pixels.shape[:2])
                free = paint & ~np.isin(pixels[:,:,0],[118,214,216])
                pixels[free] = (154,151,138) if grade is None else (169,164,149)
            point = shape.centroid
            if not shape.covers(point):
                point = shape.representative_point()
            owner = f'0/{math.floor((point.x+30600)/800)}/{math.floor((point.y+32100)/800)}'
            records.append(dict(site=name,part=part,owner=owner,bounds=shape.bounds,
                                footprint=sh.geometry.mapping(sh.set_precision(shape,.01)),
                                gradeM=grade,profile=MEDIAN if part=='median' else None,
                                graded=level is not None, samples=int(inside.sum()),tier='inferred'))
    # Keep the junction and continuing North Line neutral, including the
    # outer edge of the transition from ground guideway to bridge approach.
    for part in ('northAllowance','split','redBridge'):
        footprint = sites['Canterbury Junction'][part]
        transform = Affine.translation(left-2.5,top-2.5)*Affine.scale(5)
        preserve = rasterize([(footprint,1)],out_shape=grid.shape,transform=transform,dtype='uint8').astype(bool)
        world[preserve] = grid[preserve]
    grid[:] = np.rint(world)
    dz,dx = np.gradient(grid.astype(float)*.1,5)
    norm = np.stack([-dx,np.ones_like(dx),-dz],axis=-1)
    norm /= np.linalg.norm(norm,axis=-1,keepdims=True)
    return records, np.rint(norm*32767).astype('<i2'), pixels
