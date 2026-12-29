"""Illustrative finishes and fixtures for the private strip, in world coordinates."""
from hashlib import sha256
from math import hypot

import shapely as sh

from tile_paving import road_width

# Subsets of generic-v2.ts. Vertex attributes hold linear bytes, maps hold sRGB.
BRICK = ('9c5a43','a86a4f','8b4e3c','b0805f','93604c','7f4b3d')
STUCCO = ('e4dfd4','d8d1c2','d0d2cd','cbbba4','ddd4c6')
GLASS = ('9ea4a7','b0b3b2','8c9396','a8a59c')
STONE = ('d5c7a8','cbbd9f','dcd0b6','c2b59b','cfc3ad')
DECK = ('d2cdc2','c7c1b5','d9d4c9','bdb8ad')
FLAT = ('e6e3dc','dcd8cf','d6d2c9','c6c1b6','b3b0a9','bdbbb4','85817c','8e8c88','98938c')
PITCH = ('85817c','78736c','716862','66686a','8e8c88')


def linear(colour):
    return [round(255*((v/255+.055)/1.055)**2.4) if v>10 else round(v/12.92)
            for v in bytes.fromhex(colour)]


# City's membrane and gravel swatches for hectare-scale flat footprints.
# No roof survey is available. Flatness here describes the actual study mesh.
def finish(props,height,*,flat_area=0):
    seed=sha256(props['id'].encode()).digest()
    cls=props.get('class')
    if cls=='parking':
        palette,style=DECK,-1
    elif height>=32:
        palette,style=(GLASS,2) if seed[0]%3 else (STONE,1)
    elif height>=10:
        palette,style=((BRICK,0),(STONE,1),(STUCCO,0))[seed[0]%3]
    else:
        palette,style=(BRICK,14) if seed[0]%2 else (STUCCO,15)
    roofs=PITCH if height<10 else FLAT
    if flat_area>=10_000:
        roofs=FLAT[:6]
    roof=roofs[seed[2]%len(roofs)]
    return linear(palette[seed[1]%len(palette)])+linear(roof),style,'#'+roof


def unit(poly,top):
    # A full 4 x 2.5 m unit and its setback must fit inside a flat roof.
    point=poly.representative_point()
    x,z=point.x,point.y
    if not poly.contains(sh.box(x-3,z-2.25,x+3,z+2.25)):
        return None
    ring=[[x+u,top+1.35,z+v] for u,v in [(-2,-1.25),(-2,1.25),(2,1.25),(2,-1.25)]]
    return [ring,top,linear('777d7d')+linear('a4a8a9'),[0,1,2,0,2,3],-1]


def fixtures(roads, lots, exclusion, buildings, trees):
    """Inferred lamps at spaced shoulders, never on a ramp or within a crown."""
    obstacles=sh.STRtree([g for _,g in buildings]+[sh.Point(x,z).buffer(rad) for x,z,_,rad in trees])
    treads=sh.STRtree([sh.LineString(r['pts']).buffer(road_width(r)/2+.25)
                      for r in roads if not r['raised']])
    # Main streets have their own lamps at runtime (strip_street_spots.py): bake none
    # along them, nor at their corners.
    mains=('primary','secondary','trunk')
    lit=sh.STRtree([sh.LineString(r['pts']).buffer(road_width(r)/2+8)
                    for r in roads if not r['raised'] and r['cls'] in mains])
    occupied=set()
    for road in roads:
        aisle=road['sub']=='parking_aisle'
        if road['raised'] or not (aisle or road['cls'] in ('tertiary','residential')):
            continue
        line=sh.LineString(road['pts'])
        for i,along in enumerate(range(16,int(line.length)-3,38 if aisle else 53)):
            a,b=line.interpolate(along-1),line.interpolate(along+1)
            dx,dz=b.x-a.x,b.y-a.y
            length=hypot(dx,dz)
            if length<.1:
                continue
            shift=(road_width(road)/2+1.1)*(-1 if i%2 else 1)/length
            x,z=(a.x+b.x)/2-dz*shift,(a.y+b.y)/2+dx*shift
            key=(int(x//24),int(z//24))
            p=sh.Point(x,z)
            if key in occupied or (aisle and not lots.contains(p)) or exclusion.distance(p)<2:
                continue
            if len(lit.query(p,predicate='intersects')):
                continue
            if len(treads.query(p,predicate='intersects')):
                continue
            if len(obstacles.query(p,predicate='dwithin',distance=1.5)):
                continue
            occupied.add(key)
            yield x,z,aisle


def spread(candidates):
    """Give the small tier a distributed prefix and include a lot where available."""
    remaining = list(candidates)
    selected = []
    if remaining:
        first = next((p for p in remaining if p[3]),remaining[0])
        selected.append(first)
        remaining.remove(first)
    while remaining and len(selected)<32:
        def nearest(p):
            return min((p[0]-q[0])**2+(p[2]-q[2])**2 for q in selected)
        point = max(remaining,key=nearest)
        remaining.remove(point)
        selected.append(point)
    return selected
