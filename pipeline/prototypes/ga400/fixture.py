"""Four bounded adapter inputs for the road study. No tile or public bake."""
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
FOCUS = {'afc': (2260,-10380), 'peachtree': (2220,-10410), 'stack': (3110,-7655), 'edge': (2100,-6500)}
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
        radius = 365 if name=='afc' else 260
        lo,top,hi,end = x-radius,z-radius,x+radius,z+radius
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
        if name in ('peachtree','afc'):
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
        if name in ('peachtree','afc'):
            # A single divided span owns the SPUI-side turn pocket and both
            # carriageways. Keep the source offsets for the survey register.
            roads = [r for r in roads if r['way']!=96433165]
            deck = next(r for r in roads if r['way']==96433091)
            span = json.loads((HERE/'peachtree.json').read_text())
            full = LineString(span['axis'])
            axis = LineString(span['axis'][1:-1])
            heights = span['profile']
            # Same seven lanes and sidewalk bands through both landings.
            # Extend the tread down the approaches to meet the painted streets.
            bed = span['cut']
            s = line_locate_point(axis,p)
            bank = np.minimum(s,axis.length-s)
            grade = np.interp(s,[0,axis.length],[heights[1],heights[-2]])
            edge = distance(full,p)
            bank_mix = np.clip((bank-3)/12,0,1)
            level = grade - .06 - (grade-.06-bed)*bank_mix
            weight = np.clip((33-edge)/12,0,1)
            grid += (level-grid)*weight
            stations = np.cumsum([0,*np.linalg.norm(np.diff(full.coords,axis=0),axis=1)])
            ticks = np.unique(np.r_[stations,np.arange(0,full.length,3)])
            deck.update(pts=[list(full.interpolate(t).coords[0]) for t in ticks],
                        deckNavd88M=np.interp(ticks,stations,heights).tolist(),
                        crossSection=span['section'],bridgeLayer=1,retainEndsM=span['retainEndsM'])
            roads = [r for r in roads if r.get('name') != deck['name'] or r is deck]
            # Join each offset bank to its own mapped approach. Clip the
            # overlapping tails at the same section as the bridge pavement.
            right = axes['96433177']['pts'][3:] + axes['980853014']['pts'][1:]
            left = list(reversed(axes['957808816']['pts'][:-5]))
            for i,side in enumerate([-1,1]):
                walk = full.offset_curve(side*span['walkOffset'])
                roads.append(dict(way=-1-i,bridgeLayer=1,cls='footway',sub='sidewalk',
                                  kind='bridge',pts=list(walk.coords)))
                offset = side*span['approachOffset']
                ends = full.offset_curve(offset).coords
                south = [(x+offset,z) for x,z in span['south']]
                for j,approach in enumerate([south,left if side<0 else right]):
                    roads.append(dict(way=-10-2*i-j,cls='primary',kind='ground',pts=[ends[-j],*approach]))
        if name=='afc':
            # The DEM includes the garage roof. Cut only the local study patch.
            for ch in json.loads((HERE/'afc.json').read_text())['channels']:
                key = ch['id']
                if ch['axis'] != sorted(axes[key]['pts'],key=lambda pt:pt[1]):
                    raise ValueError('Stale AFC axis '+key)
                samples = obs[key]
                for endpoint,station in zip(ch['ends'],sorted([0,max(samples)],reverse=axes[key]['pts'][0]!=ch['axis'][0])):
                    expected = [endpoint['block'],2,endpoint['ground'],endpoint['count'],endpoint['spread']]
                    if expected not in samples[station]:
                        raise ValueError('Stale AFC ground '+key)
                axis = LineString(ch['axis'])
                line = LineString(ch['before'] + ch['axis'] + ch['after'])
                north,south = (e['ground'] for e in ch['ends'])
                s = line_locate_point(line,p)
                if ch['before']:
                    s -= LineString(ch['before'] + ch['axis'][:1]).length
                grade = np.interp(s,[0,axis.length],[north,south])
                grade += np.maximum(0,-s)*.012 - np.maximum(0,s-axis.length)*.028
                blend = np.clip((ch['width']/2 + 6-distance(line,p))/4,0,1)
                grid += (grade-grid)*blend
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
            # Continue I-85 and both ramps over formation. Reuse the deck
            # section, then blend toward the first unobscured ground profile.
            for key,deck_id,reverse in [(369529909,484018488,False),
                                        (543459736,38985087,True),(38985088,637254521,False)]:
                continuation = next(r for r in roads if r['way']==key)
                owner = next(r for r in roads if r['way']==deck_id)
                measured = track(obs[str(key)],2)
                ss = sorted(measured)
                steps = np.cumsum([0,*np.linalg.norm(np.diff(continuation['pts'],axis=0),axis=1)])
                heights = np.interp(steps,ss,[measured[v][2] for v in ss])
                distance_from_joint = steps[-1]-steps if reverse else steps
                target = owner['deckNavd88M'][0 if reverse else -1]
                reach = 35 if key==369529909 else 64
                heights += (target-heights[-1 if reverse else 0])*np.maximum(0,1-distance_from_joint/reach)
                continuation.update(kind='bridge',rampApproach=True,deckNavd88M=heights.tolist())
            # The DEM includes the embankment crown among ground returns at
            # the I-85 deck edge. Bound the bank by the registered soffits,
            # preserving lower surfaces and blending out at actual landings.
            for key in [38985084,38985086,38985087,38985096,484018488,637254521,369529909]:
                run = next(r for r in roads if r['way']==key)
                line = LineString(run['pts'])
                chain = np.cumsum([0,*np.linalg.norm(np.diff(run['pts'],axis=0),axis=1)])
                station = line_locate_point(line,p)
                cap = np.interp(station,chain,run['deckNavd88M'])
                width = result['ways'][str(key)]['lanes']*1.775 + 2
                ramp = np.clip((width+8-distance(line,p))/4,0,1)
                if key in (38985086,38985087):
                    ramp *= np.clip(station/10,0,1)
                elif key==369529909:
                    ramp *= np.clip(1-station/30,0,1)
                    grid = np.minimum(grid,cap-.04+np.maximum(0,distance(line,p)-14)*.8)
                elif key==637254521:
                    ramp *= np.clip((line.length-station)/12,0,1)
                grid -= ramp*np.maximum(0,grid-cap+1.8)
            for key in [543459736,38985088]:
                r = next(r for r in roads if r['way']==key)
                line = LineString(r['pts'])
                chain = np.cumsum([0,*np.linalg.norm(np.diff(r['pts'],axis=0),axis=1)])
                cap = np.interp(line_locate_point(line,p),chain,r['deckNavd88M'])
                grid = np.minimum(grid,cap-.04+np.maximum(0,distance(line,p)-5)*.8)
            next(r for r in roads if r['way']==38985086)['rampToe']='start'
        manifest = dict(version=1,bounds=bounds,vertical=dict(crs='EPSG:5703',sceneZeroNavd88M=323.8),
            encoding='signed int16 little-endian',scaleM=.01,offsetM=250,noData=-32768,
            rows=len(grid),cols=len(grid[0]),stepM=5,sha256='study-'+name)
        result['patches'][name]=dict(manifest=manifest,heights=np.rint((grid.ravel()-250)*100).astype(int).tolist(),roads=roads,
            rail=[dict(cls='subway',kind='ground',replaced=True,pts=c['before']+c['axis']+c['after'])
                  for c in json.loads((HERE/'afc.json').read_text())['channels'][1:3]]
                 if name in ('afc','peachtree') else [])
    (folder/'fixture.json').write_text(json.dumps(result))


if __name__=='__main__':
    fixture(Path(sys.argv[1]))
