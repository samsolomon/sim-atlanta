"""Inferred civil footprints for scenery. No track construction or train routing."""
import json
import math
from collections import defaultdict

import numpy as np
import shapely as sh
from affine import Affine
from rasterio.features import rasterize
from scipy.ndimage import distance_transform_edt, gaussian_filter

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
        center = sh.MultiPoint(points).centroid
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


def sites(raw, features, mask):
    board = sh.box(*mask)
    lines, leads = [], []
    for props,g in features(raw,'rail'):
        if props['class'] != 'subway' or not g.intersects(board):
            continue
        if props.get('name') == 'Armour Yard Lead':
            leads.append(g)
        elif props.get('name') or g.bounds[1] < -7059:
            lines.append(g)
    yard, = [g for p,g in features(raw,'landuse') if p.get('name') == 'MARTA Armour Yard']
    # Buffer each alignment separately through the split. Retain the halo until
    # after grading. Only the new side of the existing lead can change here.
    result = {'Guideway':{'corridor':sh.union_all(lines).buffer(6)},
              'Armour Yard':{'lead':sh.union_all(leads).buffer(6),'yard':yard}}
    result.update(dict(station_footprints(raw,lines)))
    return {name:{part:g.intersection(board) for part,g in parts.items()}
            for name,parts in result.items()}


def reserve(sites, left, top, grid, image):
    """All terrain edits precede adjacency cuts. Emit grade in the DEM datum."""
    records = []
    pixels = np.array(image)
    world = grid.astype('f4')
    guide = gaussian_filter(world,1.5)-2  # shallow 20 cm bed, locally smoothed
    for name,parts in sites.items():
        station_level = None
        for part,shape in parts.items():
            def mask(step, size):
                transform = Affine.translation(left-step/2,top-step/2)*Affine.scale(step)
                return rasterize([(shape,1)], out_shape=size, transform=transform, dtype='uint8').astype(bool)
            inside = mask(5,grid.shape)
            if not inside.any():
                raise ValueError('Empty civil reservation')
            if part in ('corridor','lead'):
                level = guide
            elif part == 'concourse':
                if station_level is None:
                    raise ValueError("Platform grade required before concourse")
                level = station_level
            else:
                level = round(float(np.median(grid[inside])))
                station_level = level
            weight = np.clip(1-distance_transform_edt(~inside)/4,0,1)
            world += weight * (level-world)
            paint = mask(1,pixels.shape[:2])
            # Road paint owns the crossing. Leave the guideway itself for 5B.
            free = paint & ~np.isin(pixels[:,:,0],[118,214,216])
            pixels[free] = (154,151,138) if part in ('lead','corridor') else (169,164,149)
            point = shape.centroid
            if not shape.covers(point):
                point = shape.representative_point()
            owner = f'0/{math.floor((point.x+30600)/800)}/{math.floor((point.y+32100)/800)}'
            records.append(dict(site=name,part=part,owner=owner,bounds=shape.bounds,
                                footprint=sh.geometry.mapping(sh.set_precision(shape,.01)),
                                gradeM=None if np.ndim(level) else level/10,
                                samples=int(inside.sum()),tier='inferred'))
    grid[:] = np.rint(world)
    dz,dx = np.gradient(grid.astype(float)*.1,5)
    norm = np.stack([-dx,np.ones_like(dx),-dz],axis=-1)
    norm /= np.linalg.norm(norm,axis=-1,keepdims=True)
    return records, np.rint(norm*32767).astype('<i2'), pixels
