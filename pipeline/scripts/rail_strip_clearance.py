"""Which side of the Eastside Trail has an unobstructed 10 m strip (docs/landmarks/old-fourth-ward.md).

For every 5 m along the trail between z -2260 and -1450 it tests the strip 4.5-14.5 m each side of the
centreline against the S6/S7 packs: building footprints, ground more than 1.5 m off the trail's level
(5 m DEM nodes, bilinear), trail bridges, other roads and steps. Report only; nothing ships.
Usage: .venv/bin/python pipeline/scripts/rail_strip_clearance.py [stations.json]
"""
import json, math, numpy as np
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import linemerge, unary_union
import pathlib
P=str(pathlib.Path(__file__).resolve().parents[1]/'prototypes'/'square-board')+'/'
rows={}
for r in ('east-s6','east-s7'):
    c=json.load(open(P+r+'/context.json')); g=json.load(open(P+r+'/ground.json')); d=np.fromfile(P+r+'/ground.i16',dtype='<i2').reshape(g['rows'],g['cols'])
    rows[r]=(c,g,d)
def h(x,z):
    for r,(c,g,d) in rows.items():
        b=g['bounds']
        if b['minX']<=x<=b['maxX'] and b['minZ']<=z<=b['maxZ']:
            u=(x-b['minX'])/5; v=(z-b['minZ'])/5
            i=min(int(v),g['rows']-2); j=min(int(u),g['cols']-2); fu=u-j; fv=v-i
            q=lambda a,b2: d[a,b2]*0.1
            return (q(i,j)*(1-fu)+q(i,j+1)*fu)*(1-fv)+(q(i+1,j)*(1-fu)+q(i+1,j+1)*fu)*fv
    return None
roads=[];blds=[];parks=[]
for r,(c,g,d) in rows.items():
    roads+=c['roads']; 
    for b in c['buildings']:
        if b['rings']: blds.append((b, Polygon(b['rings'][0])))
    for x in c['ground']:
        if x['kind']=='park' and x['rings']: parks.append((x.get('name'),Polygon(x['rings'][0])))
trail=[LineString(x['pts']) for x in roads if x.get('name') and 'eastside' in x['name'].lower() and x['cls']=='cycleway']
cl=linemerge(unary_union(trail))
parts=list(cl.geoms) if cl.geom_type=='MultiLineString' else [cl]

parts.sort(key=lambda p:p.coords[0][1])
main=LineString(list(parts[0].coords)+list(parts[1].coords)[1:]+list(parts[3].coords)[1:])
# clip z range, oriented north->south (z increasing south? z=-north so increasing z = south). span z -2260..-1450
pts=np.array(main.coords)
if pts[0][1]>pts[-1][1]: pts=pts[::-1]
line=LineString(pts)
bridges=[LineString(x['pts']) for x in roads if x.get('name') and 'eastside' in x['name'].lower() and x.get('bridge')]
others=[(x,LineString(x['pts'])) for x in roads if not(x.get('name') and 'eastside' in x['name'].lower())]
res=[]
L=line.length
s=0
while s<=L:
    p=line.interpolate(s); q=line.interpolate(min(s+2,L)); p0=line.interpolate(max(s-2,0))
    t=np.array([q.x-p0.x,q.y-p0.y]); t/=np.linalg.norm(t)
    n=np.array([-t[1],t[0]])   # left normal
    # west = normal with negative x
    if n[0]>0: n=-n
    nw=n; ne=-n
    z=p.y
    if -2260<=z<=-1450:
        ent={'s':s,'x':p.x,'z':z}
        for side,nn in (('W',nw),('E',ne)):
            a=np.array([p.x,p.y])+nn*4.5; b=np.array([p.x,p.y])+nn*14.5
            seg=LineString([tuple(a),tuple(b)]).buffer(0.01)
            # sample strip cell: segment width 5 m along track => polygon
            t5=t*2.5
            strip=Polygon([tuple(a-t5),tuple(a+t5),tuple(b+t5),tuple(b-t5)])
            issues=[]
            for bb,pg in blds:
                if pg.intersects(strip): issues.append('building:'+(bb.get('name') or bb['id']))
            h0=h(p.x,p.y)
            hs=[h(*(np.array([p.x,p.y])+nn*o)) for o in (4.5,9.5,14.5)]
            if None not in hs and h0 is not None:
                dd=max(abs(v-h0) for v in hs)
                if dd>1.5: issues.append(f'ground {dd:.1f} m off trail level')
            for br in bridges:
                if br.distance(Point(p.x,p.y))<1: issues.append('trail bridge (rail needs its own)')
            for x,ln in others:
                if ln.intersects(strip):
                    k=x['cls']
                    if x.get('bridge'): issues.append('bridge:'+k+':'+(x.get('name') or ''))
                    elif k in('steps',): issues.append('steps:'+(x.get('name') or ''))
                    elif k in ('service','residential','secondary','trunk','tertiary','living_street'): issues.append('road:'+k+':'+(x.get('name') or ''))
            ent[side]=issues
            ent[side+'park']=[n for n,pg in parks if pg.intersects(strip)]
        res.append(ent)
    s+=5
import sys
if len(sys.argv)>1: json.dump(res,open(sys.argv[1],'w'))
print(len(res),'stations, span length',round(res[-1]['s']-res[0]['s']))
for side in 'WE':
    ok=sum(1 for e in res if not e[side]); print(side,'clear stations',ok,'of',len(res))
