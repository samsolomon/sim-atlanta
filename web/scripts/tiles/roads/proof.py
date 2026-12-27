"""Incremental two-leaf proof against the frozen camera kit. No release writes."""
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import sys
from time import perf_counter

import numpy as np
from PIL import Image, ImageDraw
import shapely as sh

sys.path.insert(0, str(Path(__file__).resolve().parents[4]/'pipeline/scripts'))
import tile_surface as surface
from tile_strip import features, rings
from tile_paving import intervals, streets

KEYS = ('0/41/30', '0/42/30')
TYPES = dict(Uint16Array='<u2', Int16Array='<i2', Uint8Array='u1', Int8Array='i1')
ROAD = 'fec3109a-3249-4e68-9dcf-c9291a532057'
# Kit edge-to-edge 10.7 m, two 3.55 m lanes. End on a complete 5 m grid row.
SEAM = -7705
AXIS = sh.LineString([(3001.731,-7663.031),(3001.213,-7689.529),(2999.188,-7713.603),
                      (2996.11,-7738.421),(2992.421,-7763.518),(2987.355,-7791.017)])
ASPHALT = (23,24,28)


def centre(z):
    return np.interp(z, *np.array(AXIS.coords)[::-1,::-1].T)


def repaint(raw):
    # Rebuild just the owned ink footprint, including the anti-aliased fringe.
    l, t, r, b = 2880,-7800,3060,-7370
    surface.LEFT, surface.TOP, surface.RIGHT, surface.BOTTOM = l,t,r,b
    box = sh.box(l,t,r,b)
    land = [dict(kind=p['class'], rings=rings(g)) for p,g in features(raw,'landuse')
            if g.geom_type=='Polygon' and g.intersects(box)]
    pic = surface.paint(land, [])
    roads = []
    for p,g in features(raw,'roads'):
        if g.geom_type!='LineString' or not g.intersects(box):
            continue
        if p['id']==ROAD:
            axis = g
        else:
            roads.extend(intervals(p,g))
    _,ink = streets(pic,roads,sh.Polygon(),l,t)
    pic.paste(ink,mask=ink.getchannel('A'))
    clean = pic.copy()
    wide = pic.resize((pic.width*4,pic.height*4))
    draw = ImageDraw.Draw(wide)
    # Start one filtered pixel under the toe. Match the ordinary 14 m by 60 m.
    def edge(z,side):
        width = 5.35+1.65*np.clip((SEAM-z)/60,0,1)
        x = sh.get_x(axis.intersection(sh.LineString([(l,z),(r,z)])))
        return round(4*(x+side*width-l+.5)), 4*(z-t)+2
    zs = list(range(SEAM+1,SEAM-62,-1))
    draw.polygon([edge(z,-1) for z in zs]+[edge(z,1) for z in reversed(zs)],'#54565d')
    for z in zs:
        if (SEAM-z+5)%12<4:
            u,v = edge(z,0)
            draw.line((u,v-2,u,v+2),'#eeeae0',2)
    pic = wide.resize(pic.size,Image.Resampling.BOX)
    # Bounds follow the deck endpoints, leaving the unrelated southern approach alone.
    mask = Image.new('L',pic.size)
    path = axis.intersection(sh.box(l,SEAM-60,r,-7398))
    ImageDraw.Draw(mask).line([(round(x-l),round(z-t)) for x,z in path.coords],255,width=19,joint='curve')
    return pic,mask,l,t,axis,clean


def patch_png(data,coverage,patch):
    pic,mask,l,t,_,_ = patch
    src = Image.open(io.BytesIO(data)).convert('RGB')
    x,z,right,_ = coverage
    canvas = Image.new('RGBA',(right-x+1,801))
    canvas.paste(pic,(l-x,t-z),mask)
    layer = canvas.resize(src.size,Image.Resampling.BILINEAR)
    # Give both owners exactly the same filtered border, even though their
    # spans are 800 and 500 m. The first and last texels sit on the rim.
    rim = 0 if x==3000 else canvas.width-1
    column = canvas.crop((rim,0,rim+1,801)).resize((1,src.height),Image.Resampling.BILINEAR)
    layer.paste(column,(0 if x==3000 else src.width-1,0))
    src.paste(layer,mask=layer.getchannel('A'))
    out = io.BytesIO()
    src.save(out,'PNG')
    return out.getvalue()


def approach():
    # The first row is the actual kit section. Positions share v1's 25 mm lattice.
    faces = []
    def section(z,w,lift):
        if z==-7663:
            return [3001.731+w*.99914,267.99+lift,-7663.031+w*.04143]
        return [centre(z)+w,266.55+(z-SEAM)*(1.44/42)+lift,z]
    def strip(a,b,w,v,c,lift=0):
        p,q,r,s = [section(z,d,lift)+list(c) for z,d in [(a,w),(a,v),(b,v),(b,w)]]
        faces.extend([[p,q,r],[p,r,s]])
    for a in range(-7663,SEAM,-2):
        b = a-2
        strip(a,b,-5.35,5.35,ASPHALT)
        for w,c in [(-3.55,(202,134,17)),(3.55,(218,210,190)),(0,(218,210,190))]:
            if w or (a+7663)%12<4:
                fade = min(1,(a-SEAM-1)/16)
                strip(a,b,w-.14,w+.14,np.array(ASPHALT)*(1-fade)+np.array(c)*fade,.03)
        for w in (-5.35,5.35):
            p,q = [section(z,w,0)+[99,91,79] for z in (a,b)]
            r,s = [section(z,w,-.95)+[99,91,79] for z in (b,a)]
            faces.extend([[p,q,r],[p,r,s]])
    return np.array(faces)


def half(tri,right):
    # Split triangles on x=3000. Round only after clipping.
    poly = []
    for a,b in zip(tri,tri[[1,2,0]]):
        if (a[0]>=3000)==right:
            poly.append(a)
        if (a[0]>=3000)!=(b[0]>=3000):
            poly.append(a+(b-a)*((3000-a[0])/(b[0]-a[0])))
    for i in range(2,len(poly)):
        yield np.array([poly[0],poly[i-1],poly[i]])


def append(mesh,faces,x,z):
    unique,indices = {},[]
    start = len(mesh['style'])
    for tri in faces:
        pts = np.rint((tri[:,:3]-[x-300,223.8,z-300])*40).astype(int)
        n = np.cross(pts[1]-pts[0],pts[2]-pts[0])
        length = np.linalg.norm(n)
        if not length:
            continue
        norm = np.rint(n*127/length).astype(int)
        for point,c in zip(pts,tri[:,3:]):
            key = (*point,*norm,*np.rint(c).astype(int))
            indices.append(start+unique.setdefault(key,len(unique)))
    a = np.array(list(unique))
    assert start+len(a)<65535 and a[:,:3].min()>=0 and a[:,:3].max()<=65535
    for k,extra in dict(p=a[:,:3],n=a[:,3:6],c=a[:,6:],style=-np.ones(len(a)),
                        base=np.ones(len(a)),idx=indices).items():
        mesh[k] = np.concatenate((mesh[k],np.ravel(extra).astype(mesh[k].dtype)))


def parent(mesh,x,z,band,patch):
    # Split only intersected parent faces. Share their interpolated height, so
    # a road never floats above a coarse valley or fights a second surface.
    p = mesh['p'].reshape(-1,3)/40+[x-300,223.8,z-300]
    c = mesh['c'].reshape(-1,3)
    # The old ink also survives in the 5 m boundary colours of the parent.
    _,mask,l,t,_,clean = patch
    for i,(u,_,v) in enumerate(p):
        a,b = round(u-l),round(v-t)
        if 0<=a<mask.width and 0<=b<mask.height and mask.getpixel((a,b)):
            rgb = np.array(clean.getpixel((a,b)))/255
            c[i] = np.rint(255*((rgb+.055)/1.055)**2.4)
    keep,faces = [],[]
    for ids in mesh['idx'].reshape(-1,3):
        v = p[ids]
        tri = sh.Polygon(v[:,[0,2]])
        if not tri.area or not tri.intersects(band):
            keep.extend(ids)
            continue
        basis = np.linalg.inv(np.column_stack((v[:,[0,2]],np.ones(3))))
        for area,road in [(tri.difference(band),False),(tri.intersection(band),True)]:
            for part in sh.get_parts(sh.constrained_delaunay_triangles(area)):
                coords = np.array(sh.orient_polygons(part,exterior_cw=True).exterior.coords[:3])
                weights = np.column_stack((coords,np.ones(3)))@basis
                color = np.tile(ASPHALT,(3,1)) if road else weights@c[ids]
                faces.append(np.column_stack((weights@v,color)))
    mesh['idx'] = np.array(keep,'<u2')
    append(mesh,faces,x,z)


def read(data,ref):
    return {k:np.frombuffer(data,TYPES[t],n,offset).copy() for k,(t,offset,n) in ref['layout'].items()}


def pack(arrays):
    layout,data = {},bytearray()
    for k,a in arrays.items():
        data.extend(bytes(-len(data)%4))
        layout[k] = [next(t for t,d in TYPES.items() if d==a.dtype.str.replace('|','')),len(data),len(a)]
        data.extend(a.tobytes())
    return bytes(data),layout


def grade(terrain,bed,x,z,width):
    p = terrain['p'].reshape(161,width//5+1,3)
    n = terrain['n'].reshape(p.shape)
    for u,v,h in bed:
        if x<=u<=x+width:
            p[(v-z)//5,(u-x)//5,1] = round(h*40)
    # Recalculate both sides from one extended height field in the caller.
    return p,n


def bake(kit,raw,work,out):
    start = perf_counter()
    root = kit/'serve/strip'
    pin = json.loads((kit/'BUILD.json').read_bytes())['pin']
    base = (root/pin).read_bytes()
    index = json.loads(base)
    assert index['schema']==1 and hashlib.sha256(base).hexdigest()==pin
    out.mkdir(parents=True,exist_ok=True)
    rows = sorted([r for r in index['rows'] if r['key'] in KEYS],key=lambda r:r['key'])
    assert [r['key'] for r in rows]==list(KEYS)
    measurements = []

    def fetch(ref):
        name = ref['hash']
        path = out/name if (out/name).exists() else root/name
        data = path.read_bytes()
        assert hashlib.sha256(data).hexdigest()==name and len(data)==ref['bytes']
        return data

    def replace(kind,ref,data):
        old = fetch(ref)
        h = hashlib.sha256(data).hexdigest()
        (out/h).write_bytes(data)
        ref.update(hash=h,bytes=len(data))
        measurements.append((kind,old,data))

    def save(kind,ref,arrays):
        data,layout = pack(arrays)
        replace(kind,ref,data)
        ref['layout'] = layout

    source = {tier:json.loads((work/(tier+'.json')).read_bytes()) for tier in ('low','high')}
    bed = source['high']['bed']
    assert np.allclose(bed,source['low']['bed'],atol=.001,rtol=0)
    patch = repaint(raw)
    grids = []
    for row in rows:
        x,z,right,_ = row['coverage']
        ref = row['terrain']
        terrain = read(fetch(ref),ref)
        p,n = grade(terrain,bed,x,z,right-x)
        grids.append((p,n,terrain))
    heights = np.hstack([grids[0][0][:,:-1,1],grids[1][0][:,:,1]])/40
    dz,dx = np.gradient(heights,5)
    normals = np.stack([-dx,np.ones_like(dx),-dz],axis=-1)
    normals = np.rint(127*normals/np.linalg.norm(normals,axis=-1,keepdims=True))
    axis = patch[4].intersection(sh.box(2800,-7874,3100,-7398))
    band = axis.simplify(.75).buffer(5.35,cap_style='flat',join_style='mitre')
    sh.prepare(band)
    def seat(fixture):
        # The kit used its survey DEM. Re-seat the same six boxes on the
        # strip terrain, accounting for the shared NW-to-SE grid diagonal.
        supports = np.array(fixture['supports']).reshape(-1,36,6)
        assert len(supports)==6
        for column in supports:
            feet = column[:,1]==column[:,1].min()
            samples = []
            for u,_,v in column[feet,:3]:
                j,i = (v+8100)/5,(u-2200)/5
                a,b = int(j),int(i)
                r,s = j-a,i-b
                corner = heights[a+int(r>s),b+int(s>=r)]
                samples.append((1-max(r,s))*heights[a,b]+abs(r-s)*corner+min(r,s)*heights[a+1,b+1])
            column[feet,1] = np.floor(40*min(samples))/40
        return supports.reshape(-1,3,6)

    control = []
    counts = {}
    for row,(p,n,terrain) in zip(rows,grids):
        x,z,right,_ = row['coverage']
        for u in range(max(x,2985),min(right,3015)+1,5):
            for v in range(-7730,-7654,5):
                n[(v-z)//5,(u-x)//5] = normals[(v-z)//5,(u-2200)//5]
        save('terrain',row['terrain'],terrain)
        # Far geometry shares the same rim samples as both detail owners.
        for key in ('coarse','fallback'):
            ref = row[key]
            mesh = read(fetch(ref),ref)
            size = row['coarse']['layout']['p'][2]//3
            a = mesh['p'][:3*size].reshape(-1,3)
            offset = np.array([12000,-8952,12000]) if key=='fallback' else np.zeros(3,int)
            u,_,v = ((a-offset)//200).T
            a[:] = p[v,u]+offset
            mesh['n'][:3*size] = n[v,u].ravel()
            if key=='fallback':
                before = len(mesh['idx'])
                parent(mesh,x,z,band,patch)
                counts[key] = counts.get(key,0)+(len(mesh['idx'])-before)//3
            save(key,ref,mesh)
        for size,ref in row['paint'].items():
            if size!='192':
                replace('paint'+size,ref,patch_png(fetch(ref),row['coverage'],patch))
        old = {}
        for tier,fixture in source.items():
            spec = row[tier]
            ref = spec['mesh']
            mesh = read(fetch(ref),ref)
            old[tier] = len(mesh['idx'])
            # Exclude unrelated embedded rails below the isolated upper span.
            deck = np.array(fixture['deck']).reshape(-1,3,6)
            deck = deck[deck[:,:,1].mean(axis=1)>264]
            assert deck[:,:,0].max()<3008
            bridge = np.concatenate((deck,seat(fixture)))
            bridge[:,:,3:] *= 255
            append(mesh,(f for tri in bridge for f in half(tri,x==3000)),x,z)
            old[tier+'End'] = len(mesh['idx'])
            control_bytes = pack(mesh)[0]
            append(mesh,(f for tri in approach() for f in half(tri,x==3000)),x,z)
            extra = (len(mesh['idx'])-old[tier])//3
            counts[tier] = counts.get(tier,0)+extra
            counts[tier+'Tie'] = counts.get(tier+'Tie',0)+(len(mesh['idx'])-old[tier+'End'])//3
            final_bytes = pack(mesh)[0]
            measurements.append((tier+'Tie',control_bytes,final_bytes))
            delta = len(final_bytes)-ref['bytes']
            save(tier,ref,mesh)
            spec['triangles'] += extra
            for k in ('decoded','gpu','resident','peak','reserveAfterPool'):
                spec[k] += delta*(1 if k in ('decoded','gpu') else 2)
        control.append(old)
    for size in ('512','800','1152'):
        west,east = [np.asarray(Image.open(io.BytesIO(fetch(r['paint'][size])))) for r in rows]
        assert np.array_equal(west[:,-1],east[:,0]),size
    assert np.array_equal(grids[0][0][:,-1,1],grids[1][0][:,0,1])
    # Rebuild the overview container using the original packet order.
    parts,offsets = bytearray(),{}
    for r in index['rows']:
        for ref in [r['coarse'],r.get('skyline'),r['paint']['192']]:
            if ref and ref['hash'] not in offsets:
                offsets[ref['hash']] = len(parts)
                parts.extend(fetch(ref))
    replace('overview',index['overview'],bytes(parts))
    index['overview']['offsets'] = offsets
    candidate = json.dumps(index,separators=(',',':')).encode()
    ref = dict(hash=pin,bytes=len(base))
    replace('index',ref,candidate)
    (out/'proof.json').write_text(json.dumps(dict(before=pin,after=ref['hash'],control=control)))
    elapsed = perf_counter()-start
    stats = {}
    for kind,old,data in measurements:
        sizes = np.array([len(old),len(data),len(gzip.compress(old,6,mtime=0)),len(gzip.compress(data,6,mtime=0))])
        stats[kind] = stats.get(kind,np.zeros(4,int))+sizes
    print(json.dumps(dict(seconds=round(elapsed,3),index=ref['hash'],triangles=counts,
                          sizes={k:v.tolist() for k,v in stats.items()})))
    with (out/'samples.csv').open('w') as file:
        sample(rows,control,fetch,index['shared'],csv.writer(file))


def sample(rows,control,fetch,shared,log):
    log.writerow(['tier','z','x','groundNAVD88','treadNAVD88'])
    # Intersect the decoded triangles in XZ, including both owners along a shared edge.
    def hits(tris,x,z):
        a,b,c = tris.transpose(1,0,2)
        v,w = b-a,c-a
        det = v[:,0]*w[:,2]-w[:,0]*v[:,2]
        with np.errstate(divide='ignore',invalid='ignore'):
            t = ((x-a[:,0])*w[:,2]-(z-a[:,2])*w[:,0])/det
            u = ((z-a[:,2])*v[:,0]-(x-a[:,0])*v[:,2])/det
            ok = (t>=-1e-8)&(u>=-1e-8)&(t+u<=1+1e-8)
        assert ok.any(), (x,z)
        return a[ok,1]+t[ok]*v[ok,1]+u[ok]*w[ok,1]

    for tier in ('low','high'):
        ground,tie,span = [],[],[]
        for row,old in zip(rows,control):
            x,z,right,_ = row['coverage']
            ref = row['terrain']
            p = read(fetch(ref),ref)['p'].reshape(-1,3)/40+[x,0,z]
            idx = shared[str(right-x)]
            g = p[read(fetch(idx),idx)['idx']].reshape(-1,3,3)
            ground.extend(g[(abs(g[:,:,0].mean(1)-2970)<60)&(abs(g[:,:,2].mean(1)+7600)<200)])
            ref = row[tier]['mesh']
            mesh = read(fetch(ref),ref)
            p = mesh['p'].reshape(-1,3)/40+[x-300,223.8,z-300]
            tie.extend(p[mesh['idx'][old[tier+'End']:]].reshape(-1,3,3))
            span.extend(p[mesh['idx'][old[tier]:old[tier+'End']]].reshape(-1,3,3))
        ground,tie = np.array(ground),np.array(tie)
        span = np.array(span)
        register = Path(__file__).resolve().parents[4]/'pipeline/prototypes/ga400/register.csv'
        clearance = []
        for line in csv.DictReader(register.read_text().splitlines()):
            if line['upper']=='197131456':
                u,v = int(line['x']),int(line['z'])
                top = max(hits(span,u,v))
                assert abs(top-float(line['top']))<.4
                clearance.append(top-.95-max(float(line['bottom']),max(hits(ground,u,v))))
        assert len(clearance)==6 and min(clearance)>=4.9
        print('crossings',tier,clearance)
        def toe(faces):
            points = faces.reshape(-1,3)
            tread = points[(abs(points[:,2]+7663)<.5)&(abs(points[:,1]-268)<.001)]
            return set(map(tuple,tread))
        assert len(toe(span))==3 and toe(span)==toe(tie)
        gaps,steps = [],[]
        # Read the quantized outer edges from the two fascia strips.
        edge = tie[np.ptp(tie[:,:,1],axis=1)>.5]
        for v in range(SEAM-60,SEAM+42):
            left,right = centre(v)-5.35,centre(v)+5.35
            if v>=SEAM:
                xs = []
                for a,b,c in edge:
                    for q,r in ((a,b),(b,c),(c,a)):
                        if q[2]!=r[2] and min(q[2],r[2])<=v<=max(q[2],r[2]):
                            xs.append(q[0]+(r[0]-q[0])*(v-q[2])/(r[2]-q[2]))
                left,right = min(xs),max(xs)
                assert abs(right-left-10.7)<.03
            for u in (left,centre(v)-3.55,centre(v),centre(v)+3.55,right):
                h = hits(ground,u,v)
                assert np.ptp(h)<.002
                road = None
                if v>=SEAM:
                    road = hits(tie,u,v).min()
                    gaps.append(road-max(h))
                    if v==SEAM:
                        steps.append(abs(road-max(h)))
                log.writerow([tier,v,round(u,5),round(max(h),6),'' if road is None else round(road,6)])
        print(tier,len(gaps),min(gaps),max(steps))
        assert min(gaps)>=-.002 and max(steps)<=.002


if __name__=='__main__':
    if not __debug__:
        raise RuntimeError("Run with assertions enabled")
    kit,raw,work,out = map(Path,sys.argv[1:])
    bake(kit,raw,work,out)
