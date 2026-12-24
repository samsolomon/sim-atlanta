"""World-space City paint for the optional strip. All distances are metres."""
from math import dist
import numpy as np
import shapely as sh
from PIL import Image, ImageDraw
from rasterio.features import rasterize
from affine import Affine

from tile_surface import WIDTH

STREETS = {'residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'trunk'}
PATHS = {'footway', 'pedestrian', 'steps', 'cycleway', 'path'}
MALL = sh.box(2180, -10800, 3210, -9630)


def parking(roads, land, buildings, reservations, trees):
    """Infer a bounded bay depth on each side of mapped, at-grade aisles."""
    aisles = [sh.LineString(r['pts']) for r in roads if r['sub'] == 'parking_aisle' and not r['raised']]
    paved = sh.union_all([sh.Polygon(a['rings'][0], a['rings'][1:]) for a in land
                          if a['kind'] in ('retail', 'commercial')]).intersection(MALL)
    lanes = [g.intersection(paved) for g in aisles if g.intersects(paved)]
    # Half a 6 m aisle plus a 5.5 m stall. Close narrow slivers between rows only.
    lots = sh.union_all([g.buffer(8.5, cap_style='square') for g in lanes]).buffer(2).buffer(-2)
    avoid = [reservations]
    avoid.extend(g for _, g in buildings if g.intersects(MALL))
    avoid.extend(sh.Point(x,z).buffer(max(1,rad*.4)) for x,z,_,rad in trees if MALL.contains(sh.Point(x,z)))
    avoid.extend(sh.LineString(r['pts']).buffer(1.2) for r in roads if r['cls'] in PATHS
                 and MALL.intersects(sh.LineString(r['pts'])))
    return lots.intersection(paved).difference(sh.union_all(avoid))


def road_width(r):
    return 6.5 if r['cls']=='motorway' and r['sub']=='link' else WIDTH.get(r['cls'],4)


def streets(image, roads, lots, left, top):
    """Keep a binary grade mask independent of colour and antialiasing."""
    w,h=image.size
    tx=Affine.translation(left-.5,top-.5)
    lanes=[(r,road_width(r)) for r in roads if not (r['sub']=='parking_aisle' and r['raised'])]
    paths=[(sh.LineString(r['pts']).buffer(width/2),1) for r,width in lanes
           if not r['raised'] and r['cls'] not in PATHS]
    if not lots.is_empty:
        spaces=rasterize([(lots,1)],out_shape=(h,w),transform=tx,dtype='uint8')
        image.paste('#76787c',mask=Image.fromarray(spaces*255))
        paths.append((lots,1))
    grade=rasterize(paths,out_shape=(h,w),transform=tx,dtype='uint8') if paths else np.zeros((h,w),'u1')
    # All casings before treads. Filter the entire street layer before cutting leaves.
    scale=4
    layer=Image.new('RGBA',(scale*w,scale*h))
    draw=ImageDraw.Draw(layer)
    def pixel(x,z):
        return (round((x-left+.5)*scale-.5),round((z-top+.5)*scale-.5))
    ways=[(r,width,[pixel(*p) for p in r['pts']]) for r,width in lanes]
    for r,width,pts in ways:
        if r['cls'] in STREETS:
            draw.line(pts,'#d9d3c7',width=round((width+5)*scale),joint='curve')
    for r,width,pts in ways:
        color='#d9d3c7' if r['cls'] in PATHS else '#54565d' if r['cls']=='motorway' else '#5d5f66'
        draw.line(pts,color,width=round(width*scale),joint='curve')
    for r,width,pts in ways:
        if r['cls'] in STREETS and width>=9:
            draw.line(pts,'#d8bd79',width=round(.4*scale),joint='curve')
        elif r['cls']=='motorway' and r['sub']!='link':
            along=0
            for a,b in zip(r['pts'],r['pts'][1:]):
                length=dist(a,b)
                if not length:
                    continue
                def point(t):
                    return pixel(*(u+(v-u)*t/length for u,v in zip(a,b)))
                start=-(along%12)
                while start<length:
                    if start+4>0:
                        draw.line([point(max(0,start)),point(min(length,start+4))],'#eeeae0',width=2)
                    start+=12
                along+=length
    return grade.astype(bool),layer.resize(image.size,Image.Resampling.BOX)
