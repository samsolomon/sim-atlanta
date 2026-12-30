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
            yield dict(feature=props.get('id'),cls=props['class'],sub=props['subclass'],pts=list(part.coords),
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


def junction_cut(ways):
    """Where no centre line runs: Midtown's junction box (terrain/junction-boxes.ts) wherever two
    at-grade streets cross or meet at 17 degrees or more, and every mapped crosswalk. ways are
    (road, width)."""
    legs = [(n, np.array(a, float), np.array(b, float), width/2)
            for n,(r,width) in enumerate(ways) if not r['raised'] and r['cls'] in STREETS
            for a,b in zip(r['pts'],r['pts'][1:]) if a != b]
    cuts = [sh.LineString(direct(r)).buffer(2,cap_style='flat') for r,_ in ways
            if r['sub']=='crosswalk' and not r['raised']]
    if not legs:
        return sh.union_all(cuts)
    lines = [sh.LineString([a,b]) for _,a,b,_ in legs]
    tree = sh.STRtree(lines)
    for i,(n,a,b,half) in enumerate(legs):
        for j in tree.query(lines[i],predicate='dwithin',distance=1):
            m,c,d,other = legs[j]
            if j <= i or m == n:
                continue
            u,v = (b-a)/np.linalg.norm(b-a), (d-c)/np.linalg.norm(d-c)
            sin = abs(u[0]*v[1]-u[1]*v[0])
            if sin < .3:
                continue
            at = np.array(sh.shortest_line(lines[i],lines[j]).coords[0])
            ea,eb = other/sin+.5, half/sin+.5
            cuts.append(sh.Polygon([at+u*ea*s+v*eb*t for s,t in ((1,1),(1,-1),(-1,-1),(-1,1))]))
    # A big crossing is several boxes: close the gaps up to 16 m between them.
    return sh.union_all(cuts).buffer(8,join_style='mitre').buffer(-8,join_style='mitre')


def centre_line(pts, cut):
    """The pieces of a street's centre line outside every junction."""
    rest = sh.LineString(pts).difference(cut)
    return [list(part.coords) for part in getattr(rest,'geoms',[rest]) if part.length > .5]


def direct(r):
    """A crossing's points. One that jogs along the median is drawn straight: at City's scale the jog is a square zigzag."""
    pts=r['pts']
    if r['sub']!='crosswalk':
        return pts
    legs=[(c-a,d-b) for (a,b),(c,d) in zip(pts,pts[1:]) if dist((a,b),(c,d))>1]
    # The sine of each turn, signed. Two sharp ones in a row, opposite ways, are a jog.
    turns=[(a*d-b*c)/hypot(a,b)/hypot(c,d) for (a,b),(c,d) in zip(legs,legs[1:])]
    return [pts[0],pts[-1]] if any(abs(u)>.86 and abs(v)>.86 and u*v<0 for u,v in zip(turns,turns[1:])) else pts


def streets(image, roads, lots, left, top, *, grade_roads=None):
    """Keep a binary grade mask independent of colour and antialiasing."""
    w,h=image.size
    tx=Affine.translation(left-.5,top-.5)
    def widths(source):
        return [(r,road_width(r)) for r in source if not (r['sub']=='parking_aisle' and r['raised'])]
    lanes = widths(roads)
    grading = lanes if grade_roads is None or grade_roads is roads else widths(grade_roads)
    paths=[(sh.LineString(r['pts']).buffer(width/2),1) for r,width in grading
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
    ways=[(r,width,[pixel(*p) for p in direct(r)]) for r,width in lanes]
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
    cut = junction_cut(lanes)
    for r,width,pts in ways:
        if r['cls'] in STREETS and width>=9:
            for piece in centre_line(r['pts'],cut):
                draw.line([pixel(*p) for p in piece],'#d8bd79',width=round(.4*scale),joint='curve')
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
