"""The lost deck: downtown ground the bare-earth DEM dropped (Gulch undercroft, 2026-11-29).

The 2018 USGS lidar (3DEP EPT, GA_Statewide_B2_2018) classifies the decks round Georgia
International Plaza (the plaza, Andrew Young International Blvd, the arena forecourt) as building,
so the bare-earth DEM drops them 10-22 m. This script reads the lidar surface per 5 m ground node,
finds where it stands over 6 m above the DEM outside buildings, and writes the precinct's surface
as web/src/city/fixtures/lost-deck-downtown.json. City (web/src/terrain/lost-deck.ts) raises the
ground to it, and only on the grid whose sha256 the fixture names: rebuilding ground.i16 needs this
script re-run (python3 pipeline/scripts/lost_deck.py all).

  scan     lidar surface per node  -> data/raw/lost-deck/surface.npz
  sites    lost-deck sites (> 6 m) -> data/raw/lost-deck/mask.npz, printed list
  fixture  the precinct            -> web/src/city/fixtures/lost-deck-downtown.json

Then cap it under the decks City draws: (cd web && LOST_DECK_CAPS=1 npx vitest run
src/city/lost-deck.transport.test.ts), re-run `fixture`, and repeat until that test passes.
"""
import io, json, math, os, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'pipeline' / 'scripts'))
B = ROOT / 'web/public/data/scene/downtown'
OUT = ROOT / 'data/raw/lost-deck'
FIXTURE = Path(os.environ.get('LOST_DECK_FIXTURE', ROOT / 'web/src/city/fixtures/lost-deck-downtown.json'))
MAXD = 12  # EPT depth: about 1 point per 0.5 m2 over the board


def grid():
    m = json.load(open(B / 'ground.json'))
    H = np.frombuffer(open(B / 'ground.i16', 'rb').read(), dtype='<i2').reshape(m['rows'], m['cols']) * 0.1 - m['vertical']['sceneZeroNavd88M']
    return m, H


def scan():
    import laspy
    from pyproj import Transformer
    from king_memorial_corridor import EPT, RAW, fetch
    from vignette import R, K
    m, H = grid(); b = m['bounds']; Z0 = m['vertical']['sceneZeroNavd88M']
    LON0, LAT0 = m['horizontal']['originLon'], m['horizontal']['originLat']
    ll = lambda x, z: (LON0 + math.degrees(x / (R * K)), LAT0 - math.degrees(z / R))
    w, n = ll(b['minX'] - 5, b['minZ'] - 5); e, s = ll(b['maxX'] + 5, b['maxZ'] + 5)
    meta = json.loads(fetch(f"{EPT}/ept.json", RAW / "ept/ept.json"))
    t3857 = Transformer.from_crs(4326, 3857, always_xy=True)
    x0, y0 = t3857.transform(w, s); x1, y1 = t3857.transform(e, n)
    eb = meta['bounds']; chunks = []
    def hierarchy(key): return json.loads(fetch(f"{EPT}/ept-hierarchy/{key}.json", RAW / f"ept/h-{key}.json"))
    def visit(h, key):
        d, X, Y, Zk = map(int, key.split('-'))
        size = (eb[3] - eb[0]) / 2 ** d; nx0, ny0 = eb[0] + X * size, eb[1] + Y * size
        if nx0 > x1 or nx0 + size < x0 or ny0 > y1 or ny0 + size < y0 or key not in h: return
        if h[key] == -1: h = hierarchy(key)
        if h.get(key, 0) > 0:
            las = laspy.read(io.BytesIO(fetch(f"{EPT}/ept-data/{key}.laz", RAW / f"ept/d-{key}.laz")))
            mk = (las.x >= x0) & (las.x <= x1) & (las.y >= y0) & (las.y <= y1) & np.isin(np.asarray(las.classification), [2, 6, 17])
            if mk.any(): chunks.append(np.stack([las.x[mk], las.y[mk], las.z[mk]], 1))
        if d >= MAXD: return
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1): visit(h, f"{d+1}-{2*X+dx}-{2*Y+dy}-{2*Zk+dz}")
    visit(hierarchy('0-0-0-0'), '0-0-0-0')
    p = np.concatenate(chunks)
    lon, lat = Transformer.from_crs(3857, 4326, always_xy=True).transform(p[:, 0], p[:, 1])
    x = (np.asarray(lon) - LON0) * math.radians(1) * R * K; z = -(np.asarray(lat) - LAT0) * math.radians(1) * R; y = p[:, 2] - Z0
    print(len(y), 'points at depth <=', MAXD)
    # Per ground node (5 m): lowest dense surface = 25th percentile of returns within 2.5 m.
    j = np.round((np.asarray(x) - b['minX']) / 5).astype(int); i = np.round((np.asarray(z) - b['minZ']) / 5).astype(int)
    ok = (i >= 0) & (i < m['rows']) & (j >= 0) & (j < m['cols'])
    key = i[ok] * m['cols'] + j[ok]; yy = y[ok]
    order = np.argsort(key, kind='stable'); key, yy = key[order], yy[order]
    surf = np.full(m['rows'] * m['cols'], np.nan); count = np.zeros(m['rows'] * m['cols'], int)
    starts = np.r_[0, np.flatnonzero(np.diff(key)) + 1, len(key)]
    for a, c in zip(starts[:-1], starts[1:]):
        k = key[a]; v = yy[a:c]; count[k] = len(v)
        if len(v) >= 4: surf[k] = np.percentile(v, 25)
    np.savez_compressed(OUT / 'surface.npz', surf=surf.reshape(m['rows'], m['cols']), count=count.reshape(m['rows'], m['cols']), dem=H)
    print('saved; nodes with surface', int(np.isfinite(surf).sum()))


def sites():
    from scipy import ndimage
    from matplotlib.path import Path as MP
    m, dem = grid(); b = m['bounds']; R_, C = m['rows'], m['cols']
    surf = np.load(OUT / 'surface.npz')['surf']
    xs = b['minX'] + np.arange(C) * 5; zs = b['minZ'] + np.arange(R_) * 5
    X, Z = np.meshgrid(xs, zs); P = np.stack([X.ravel(), Z.ravel()], 1)
    bld = np.zeros(R_ * C, bool)
    v=json.load(open(B / 'vignette.json'))
    xs=b['minX']+np.arange(C)*5; zs=b['minZ']+np.arange(R_)*5
    X,Z=np.meshgrid(xs,zs); P=np.stack([X.ravel(),Z.ravel()],1)
    bld=np.zeros(R_*C,bool)
    for bd in v['buildings']:
        r=bd.get('rings')
        if not r or len(r[0])<3: continue
        ring=np.array(r[0]); lo=ring.min(0)-3; hi=ring.max(0)+3
        sel=(P[:,0]>=lo[0])&(P[:,0]<=hi[0])&(P[:,1]>=lo[1])&(P[:,1]<=hi[1])
        if sel.any(): bld[np.flatnonzero(sel)[MP(ring).contains_points(P[sel])]]=True
    bld=bld.reshape(R_,C)
    lift=surf-dem
    lost=np.isfinite(lift)&(lift>6)&~bld
    lab,n=ndimage.label(lost)
    np.savez_compressed(OUT / 'mask.npz',lost=lost,bld=bld,lab=lab)
    sites=[]
    for k in range(1,n+1):
        ii,jj=np.nonzero(lab==k)
        if len(ii)<8: continue  # under 200 m²
        sites.append((len(ii)*25, xs[jj].min(),xs[jj].max(),zs[ii].min(),zs[ii].max(), float(np.median(lift[ii,jj])), float(np.median(surf[ii,jj]))))
    sites.sort(reverse=True)
    print(f'{len(sites)} sites of 200 m²+ ({n} components); lost-deck nodes {int(lost.sum())} = {lost.sum()*25/1e4:.1f} ha')
    for a,x0,x1,z0,z1,l,s in sites[:25]:
        print(f'{a:7.0f} m²  x {x0:6.0f}..{x1:6.0f}  z {z0:6.0f}..{z1:6.0f}  median lift {l:5.1f} m  surface {s:6.1f}')


def fixture():
    from scipy import ndimage
    m, dem = grid(); b = m['bounds']; R_, C = m['rows'], m['cols']; Z0 = m['vertical']['sceneZeroNavd88M']
    surf = np.load(OUT / 'surface.npz')['surf']
    k = np.load(OUT / 'mask.npz'); lost, bld, lab = k['lost'], k['bld'], k['lab']
    xs=b['minX']+np.arange(C)*5; zs=b['minZ']+np.arange(R_)*5
    # The precinct: the component containing the plaza (-620,-380).
    pi,pj=int(round((-380-b['minZ'])/5)),int(round((-620-b['minX'])/5))
    core=lab==lab[pi,pj]
    # Bridge corridors (road and rail decks): their ground is real, never raised.
    v=json.load(open(B / 'vignette.json')); tt=v['terrainTransport']
    X,Z=np.meshgrid(xs,zs); near_bridge=np.zeros((R_,C),bool)
    for r in tt['roads']+tt['rail']:
        if r['kind']!='bridge': continue
        for (ax,az),(bx,bz) in zip(r['pts'],r['pts'][1:]):
            dx,dz=bx-ax,bz-az; l2=dx*dx+dz*dz or 1
            t=np.clip(((X-ax)*dx+(Z-az)*dz)/l2,0,1)
            near_bridge|=np.hypot(ax+t*dx-X,az+t*dz-Z)<7
    lift=surf-dem
    # Grow the core along its own lidar ramps: neighbours standing 0.5 m+ above the DEM, within 60 m.
    ramp=np.isfinite(lift)&(lift>0.5)&~bld
    region=core.copy()
    for _ in range(12):
        grown=ndimage.binary_dilation(region)&ramp&~region
        if not grown.any(): break
        region|=grown
    # Bridges inside the core sit on the deck at grade; only the growth avoids bridge corridors.
    region&=~near_bridge|core
    # Rail cuts: within 9 m of a ground freight track the measured bed stays.
    near_rail=np.zeros((R_,C),bool)
    for r in tt['rail']:
        if r['kind']!='ground' or r['cls']!='standard_gauge': continue
        for (ax,az),(bx,bz) in zip(r['pts'],r['pts'][1:]):
            dx,dz=bx-ax,bz-az; l2=dx*dx+dz*dz or 1
            t=np.clip(((X-ax)*dx+(Z-az)*dz)/l2,0,1)
            near_rail|=np.hypot(ax+t*dx-X,az+t*dz-Z)<9
    region&=~near_rail
    # Pits: nodes enclosed by the deck that the scan left low (small gaps, a bridge corridor) join it.
    pits=ndimage.binary_fill_holes(region)&~region&~near_rail&~bld
    region|=pits
    # Values: the lidar surface, lightly smoothed; building interiors inside the region filled from it.
    val=np.where(region&~pits,surf,np.nan)
    fill_extra=pits
    # Building footprints on or beside the deck take the deck under them (no sunken buildings).
    inside=(ndimage.binary_fill_holes(region)|ndimage.binary_dilation(region,iterations=10))&bld&~(np.isfinite(lift)&(lift<2))
    fill=(inside&~region)|fill_extra
    for _ in range(40):
        if not fill.any(): break
        avg=ndimage.generic_filter(np.nan_to_num(val,nan=0.0),np.sum,3)/np.maximum(ndimage.generic_filter(np.isfinite(val).astype(float),np.sum,3),1)
        known=ndimage.generic_filter(np.isfinite(val).astype(float),np.sum,3)>0
        new=fill&known&~np.isfinite(val)
        val[new]=avg[new]; fill&=~np.isfinite(val)
    apply=np.isfinite(val)
    med=ndimage.median_filter(np.where(apply,val,np.nan_to_num(val,nan=-999)),size=5)
    val=np.where(apply&(med>-900),med,val)
    # Feather the deck's outer edge over two nodes (2/3, then 1/3 of the step) so a drop to lower
    # ground is a graded bank, not a staircase along the 5 m grid. Rail cuts and buildings keep theirs.
    deckv=np.where(np.isfinite(val),val,np.nan)
    for w,ring in ((2/3,1),(1/3,2)):
        band=ndimage.binary_dilation(np.isfinite(deckv),iterations=ring)&~np.isfinite(val)&~near_rail&~bld
        if not band.any(): continue
        near=ndimage.maximum_filter(np.nan_to_num(deckv,nan=-999),size=2*ring+1)
        ok=band&(near>-900)&(near>dem+0.3)
        val[ok]=dem[ok]+w*(near[ok]-dem[ok])
    apply=np.isfinite(val)
    # Bridges: the lidar surface includes the real decks (footbridges too), but City draws its own.
    # web/src/city/lost-deck.transport.test.ts measures each raised node against the decks
    # transport really draws and, with LOST_DECK_CAPS set, writes [row, col, scene y] caps: here the
    # node stays 0.2 m under the deck. Re-run fixture and test until the test passes.
    caps_path = ROOT / 'web/src/city/fixtures/lost-deck-caps.json'
    if caps_path.exists():
        caps = json.load(open(caps_path))
        for r, c, y in caps:
            if np.isfinite(val[r, c]): val[r, c] = max(min(val[r, c], y), dem[r, c])
        print('capped under bridges', len(caps))
    # Never lower the drawn ground.
    val=np.where(apply,np.maximum(val,dem),np.nan)
    rows=[]
    for i in range(R_):
        cols=np.flatnonzero(np.isfinite(val[i]))
        if not len(cols): continue
        # runs of consecutive columns
        for run in np.split(cols,np.flatnonzero(np.diff(cols)>1)+1):
            rows.append([int(i),int(run[0]),[int(round((val[i,c]+Z0)*10)) for c in run]])
    out={'version':1,'board':'downtown','gridSha256':m['sha256'],'stepM':5,
         'source':'USGS 3DEP GA_Statewide_B2_2018 EPT, classes 2/6/17, 25th percentile per 5 m node (pipeline/scripts/lost_deck.py)',
         'units':'NAVD88 decimetres, absolute','rows':rows}
    p=FIXTURE
    json.dump(out,open(p,'w'),separators=(',',':'))
    print('nodes',int(apply.sum()),'core',int(core.sum()),'rows',len(rows),'bytes',len(open(p).read()))


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    steps = {'scan': [scan], 'sites': [sites], 'fixture': [fixture], 'all': [scan, sites, fixture]}
    for step in steps[sys.argv[1] if len(sys.argv) > 1 else 'all']: step()
