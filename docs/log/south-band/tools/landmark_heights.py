"""Top 2018 lidar returns over landmark footprints (noise classes 7 and 18 dropped), above the DEM.

Needs the EPT tiles lost_deck_scan.py cached under data/raw/ept. A tree over a footprint reads as
height, so only free-standing structures give a usable figure.

  python -I landmark_heights.py REPO OSM_ROWS_DIR SURFACE.npz
"""
import gzip
import io
import json
import math
import sys
from pathlib import Path

import laspy
import numpy as np
from matplotlib.path import Path as MP
from pyproj import Transformer

W, OSM, SURF = (Path(a).resolve() for a in sys.argv[1:4])
sys.path.insert(0, str(W / 'pipeline' / 'scripts'))
from vignette import K, LAT0, LON0, R, project  # noqa: E402
els={}
for f in sorted(OSM.glob('*.gz')):
    for e in json.loads(gzip.decompress(f.read_bytes()))['elements']: els[e['type'],e['id']]=e
nodes={i:project(e['lon'],e['lat']) for (t,i),e in els.items() if t=='node'}
z=np.load(SURF); dem=z['dem']; minx,maxx,minz,maxz=z['bounds']
def ring(w): return np.array([nodes[n] for n in els['way',w]['nodes']])
targets={'olympic cauldron (way 260646639)':[ring(260646639)], 'Grant mansion (way 271021207)':[ring(271021207)], 'Mechanicsville library (way 1056284749)':[ring(1056284749)]}
targets['Center Parc Stadium (relation 3421244 outers)']=[ring(m['ref']) for m in els['relation',3421244]['members'] if m['role']=='outer' and ('way',m['ref']) in els]
to=Transformer.from_crs(4326,3857,always_xy=True); back=Transformer.from_crs(3857,4326,always_xy=True)
meta=json.loads((W/'data/raw/ept/ept.json').read_text()); eb=meta['bounds']
box={}
for n,rs in targets.items():
    P=np.vstack(rs); lo=P.min(0)-1; hi=P.max(0)+1
    box[n]=(lo,hi)
res={n:[] for n in targets}
for f in sorted((W/'data/raw/ept').glob('d-*.laz')):
    d,X,Y,_=map(int,f.stem[2:].split('-')); s=(eb[3]-eb[0])/2**d; nx,ny=eb[0]+X*s,eb[1]+Y*s
    hits=[]
    for n,(lo,hi) in box.items():
        a=to.transform(LON0+math.degrees(lo[0]/(R*K)),LAT0-math.degrees(hi[1]/R)); b=to.transform(LON0+math.degrees(hi[0]/(R*K)),LAT0-math.degrees(lo[1]/R))
        if not(nx>b[0] or nx+s<a[0] or ny>b[1] or ny+s<a[1]): hits.append((n,a,b))
    if not hits: continue
    las=laspy.read(io.BytesIO(f.read_bytes())); x=np.asarray(las.x); y=np.asarray(las.y); h=np.asarray(las.z); c=np.asarray(las.classification)
    for n,a,b in hits:
        m=(x>=a[0])&(x<=b[0])&(y>=a[1])&(y<=b[1])&~np.isin(c,[7,18])
        if not m.any(): continue
        lon,lat=back.transform(x[m],y[m]); sx=(np.asarray(lon)-LON0)*math.radians(1)*R*K; sz=-(np.asarray(lat)-LAT0)*math.radians(1)*R
        pts=np.c_[sx,sz]; inside=np.zeros(len(pts),bool)
        for r in targets[n]: inside|=MP(r).contains_points(pts)
        if inside.any(): res[n].append(np.c_[pts[inside],h[m][inside]])
for n,v in res.items():
    if not v: print(n,'no returns'); continue
    v=np.vstack(v); i=np.clip(((v[:,1]-minz)/5).round().astype(int),0,dem.shape[0]-1); j=np.clip(((v[:,0]-minx)/5).round().astype(int),0,dem.shape[1]-1)
    base=float(np.median(dem[i,j])); hh=v[:,2]-base
    print(f'{n}: {len(v)} returns, ground median {base:.1f} m NAVD88; height max {hh.max():.1f}, p99.5 {np.percentile(hh,99.5):.1f}, p95 {np.percentile(hh,95):.1f}, median {np.median(hh):.1f}; lowest return {hh.min():.1f}')
