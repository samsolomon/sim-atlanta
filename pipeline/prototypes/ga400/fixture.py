"""Three bounded adapter inputs for the road study. No tile or public bake."""
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import rasterio
from pyproj import Transformer
from shapely.geometry import LineString, box

from register import track

HERE = Path(__file__).parent
FOCUS = {'peachtree': (2220,-10410), 'stack': (3110,-7655), 'edge': (2100,-6500)}
# The original east registration already holds the complete axes across -6500.
SHARED = {'38982156','369529892'}


def fixture(folder):
    axes = json.loads((folder/'axes.json').read_text())
    blank = {str(i):r['lanes'] for r in json.loads((HERE/'lanes.json').read_text())['windows']
             for i in r['ways']}
    obs = defaultdict(dict)
    with (folder/'stations.csv').open() as f:
        for row in csv.DictReader(f):
            obs[row['way']][float(row['metres'])] = json.loads(row['clusters'])
    dem = rasterio.open(folder/'x74y375.tif')
    transform = Transformer.from_crs(4326,dem.crs,always_xy=True)
    d = np.radians(1)*6371008.8
    result = {'ways':{},'patches':{}}
    for name,(x,z) in FOCUS.items():
        lo,top,hi,end = x-260,z-260,x+260,z+260
        bounds = dict(minX=lo,maxX=hi,minZ=top,maxZ=end)
        mask = box(lo,top,hi,end)
        xx,zz = np.meshgrid(np.arange(lo,hi+1,5),np.arange(top,end+1,5))
        u,v = transform.transform(-84.3916+xx/(d*np.cos(np.radians(33.7539))),33.7539-zz/d)
        rows,cols = rasterio.transform.rowcol(dem.transform,u.ravel(),v.ravel())
        grid = dem.read(1)[rows,cols].reshape(xx.shape).astype(float)
        roads = []
        for key,a in axes.items():
            t = a['tags']
            cls = t.get('highway','')
            motorway = cls in ['motorway','motorway_link']
            if not motorway and t.get('name') != 'Peachtree Road Northeast':
                continue
            line = LineString(a['pts'])
            if not line.intersects(mask):
                continue
            link = cls=='motorway_link'
            bridge = bool(t.get('bridge'))
            lanes = int(t.get('lanes') or blank.get(key,1))
            if motorway and key not in SHARED:
                result['ways'][key] = dict(pts=a['pts'],version=1,lanes=lanes,link=link,
                    road=t.get('ref','link'),kind='bridge' if bridge else 'ground',hov=t.get('hov')=='designated')
            run = dict(way=int(key),cls='motorway' if motorway else cls,pts=a['pts'],
                       kind='bridge' if bridge else 'ground',name=t.get('name'))
            if link:
                run['sub']='link'
            if bridge:
                path = track(obs[key], 2 if key=='38985105' else 17)
                if not path:
                    raise ValueError('Unsurveyed deck '+key)
                ss = sorted(path)
                distances = np.cumsum([0,*np.linalg.norm(np.diff(a['pts'],axis=0),axis=1)])
                run['deckNavd88M'] = np.interp(distances,ss,[path[s][2] for s in ss]).round(2).tolist()
                if not motorway:
                    run['crossSection']=dict(width=lanes*3.55+1.5,lanes=lanes,opposing=0)
            roads.append(run)
        if name=='peachtree':
            # The DEM contains part of the lid. Seat the covered carriageways
            # between the class-2 portals, feather into banks outside shoulders.
            from shapely import points, distance
            for key in ['38987117','1030568106','197122533','38987108','197122537','1030568105']:
                a = axes[key]
                line = LineString(a['pts'])
                samples = obs[key]
                h = [min(q[2] for q in samples[s] if q[1]==2) for s in [0,max(samples)]]
                from shapely import line_locate_point
                p = points(xx,zz)
                level = np.interp(line_locate_point(line,p),[0,line.length],h)
                grid = np.minimum(grid,level+np.maximum(0,distance(line,p)-10)*.7)
        from shapely import points, distance, line_locate_point
        p = points(xx,zz)
        if name=='peachtree':
            # A single divided span owns the SPUI-side turn pocket and both
            # carriageways. Keep the source offsets for the survey register.
            roads = [r for r in roads if r['way']!=96433165]
            deck = next(r for r in roads if r['way']==96433091)
            axis = LineString([(2186,-10361),(2205,-10389),(2222,-10411),
                               (2243,-10437),(2265,-10463)])
            distances = np.cumsum([0,*np.linalg.norm(np.diff(axis.coords,axis=0),axis=1)])
            ticks = np.unique(np.r_[distances,np.arange(0,axis.length,3)])
            deck.update(pts=[list(axis.interpolate(s).coords[0]) for s in ticks],
                        deckNavd88M=np.interp(ticks,distances,[303.4,303.23,302.94,302.55,302.35]).tolist(),
                        crossSection=dict(width=30,lanes=7,opposing=4))
            # Feather both banks into the surveyed grade outside the cut.
            s = line_locate_point(axis,p)
            bank = np.minimum(s,axis.length-s)
            grade = np.interp(s,[0,axis.length],[303.4,302.35])
            weight = np.clip((18-bank)/10,0,1)*np.clip((27-distance(axis,p))/9,0,1)
            grid += (grade-grid)*weight
        if name=='stack':
            # Carry lower roads under the flyovers. At the OSM bridge ends
            # hold the matching approach to the class-17 terminal section.
            for key in ['28686210','964622427','38985092','369529909','543459736','38985088']:
                line = LineString(axes[key]['pts'])
                path = track(obs[key],2)
                ss = sorted(path)
                s = line_locate_point(line,p)
                h = np.interp(s,ss,[path[v][2] for v in ss])
                width = 1.775*int(axes[key]['tags'].get('lanes') or blank[key])+2
                weight = np.clip((width+4-distance(line,p))/4,0,1)
                grid += (h-grid)*weight
            for key,index in [('38985086',0),('38985087',0),('484018488',-1),('637254521',-1)]:
                r = next(r for r in roads if r['way']==int(key))
                a,b = r['pts'][index]
                radius = int(axes[key]['tags'].get('lanes') or blank[key])*1.775+2
                f = np.clip((radius+5-np.hypot(xx-a,zz-b))/5,0,1)
                grid += (r['deckNavd88M'][index]-.08-grid)*f
        manifest = dict(version=1,bounds=bounds,vertical=dict(crs='EPSG:5703',sceneZeroNavd88M=323.8),
            encoding='signed int16 little-endian',scaleM=.01,offsetM=250,noData=-32768,
            rows=len(grid),cols=len(grid[0]),stepM=5,sha256='study-'+name)
        result['patches'][name]=dict(manifest=manifest,heights=np.rint((grid.ravel()-250)*100).astype(int).tolist(),roads=roads)
    (folder/'fixture.json').write_text(json.dumps(result))


if __name__=='__main__':
    fixture(Path(sys.argv[1]))
