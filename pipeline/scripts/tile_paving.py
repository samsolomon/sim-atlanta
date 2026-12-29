"""World-space City paint for the optional strip. All distances are metres."""
import json
from pathlib import Path
from math import dist, hypot
import numpy as np
import shapely as sh
from PIL import Image, ImageDraw
from rasterio.features import rasterize
from affine import Affine
from shapely.ops import substring

from tile_surface import WIDTH

STREETS = {'residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'trunk'}
PATHS = {'footway', 'pedestrian', 'steps', 'cycleway', 'path'}
LOT = '#76787c'         # Midtown's parking lots, ground-map.ts
MALL = sh.box(2180, -10800, 3210, -9630)


def intervals(props, way):
    """Only the mapped fraction of a ramp is separated from the ground."""
    spans = [r.get('between') or [0,1] for r in props.get('level_rules') or [] if r.get('value')]
    edges = sorted({0,1,*(v for pair in spans for v in pair)})
    for a,b in zip(edges,edges[1:]):
        part = substring(way,a,b,normalized=True) if spans else way
        if part.geom_type=='LineString':
            yield dict(cls=props['class'],sub=props['subclass'],pts=list(part.coords),
                       raised=any(lo<=(a+b)/2<=hi for lo,hi in spans))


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


def forecourts(image, left, top):
    """Pave the traced lots, drives and aprons at the two malls and one lot, around their planted beds.

    Colour only: call it once the ground heights are cut. These are not `parking` lots, which also grade the
    ground and place lamps. The streets, bays and stations are painted over it.
    """
    malls = json.loads(Path(__file__).with_name('tile_malls.json').read_text())['malls']
    areas = [(sh.Polygon(p[0], p[1:]), 1) for m in malls for p in m['rings']]
    mask = rasterize(areas, out_shape=image.size[::-1], transform=Affine.translation(left-.5, top-.5), dtype='uint8')
    image.paste(LOT, mask=Image.fromarray(mask*255))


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
        image.paste(LOT,mask=Image.fromarray(spaces*255))
        paths.append((lots,1))
    grade=rasterize(paths,out_shape=(h,w),transform=tx,dtype='uint8') if paths else np.zeros((h,w),'u1')
    # All casings before treads. Filter the entire street layer before cutting leaves.
    scale=4
    layer=Image.new('RGBA',(scale*w,scale*h))
    draw=ImageDraw.Draw(layer)
    def pixel(x,z):
        return (round((x-left+.5)*scale-.5),round((z-top+.5)*scale-.5))
    ways=[(r,width,[pixel(*p) for p in r['pts']]) for r,width in lanes]
    # Bay spacing follows ground-map.ts. Clip each tick to the inferred lot,
    # including the holes left by decks, walks, trees and station reservations.
    for r,_,_ in ways:
        if r['sub']!='parking_aisle':
            continue
        line=sh.LineString(r['pts'])
        if not line.intersects(lots):
            continue
        for along in np.arange(2.6,line.length-1,2.6):
            a,b=line.interpolate(along-1),line.interpolate(along+1)
            dx,dz=b.x-a.x,b.y-a.y
            length=hypot(dx,dz)
            if length<.1:
                continue
            for side in (-1,1):
                ends=[((a.x+b.x)/2-side*dz*k/length,(a.y+b.y)/2+side*dx*k/length) for k in (3.3,8)]
                if lots.contains(sh.LineString(ends)):
                    draw.line([pixel(*p) for p in ends],'#d9d3c7',width=1)
    for r,width,pts in ways:
        if r['cls'] in STREETS:
            draw.line(pts,'#d9d3c7',width=round((width+5)*scale),joint='curve')
    # Ordinary paths pass under the tread. Marked crossings always pass over it.
    def order(way):
        r=way[0]
        return 2 if r['sub']=='crosswalk' else 0 if r['cls'] in PATHS else 1
    for r,width,pts in sorted(ways,key=order):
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
