"""Write pipeline/scripts/tile_malls.json: paved ground around Lenox Square, Phipps Plaza and one lot north of the parking box.

    python trace.py

Site outlines were traced by eye on USGS NAIP aerials (public domain), to the middle of the streets around them:
the street paint goes on top. Planted beds and islands are where the same aerial's near infrared shows plants.
"""
import io
import json
import urllib.parse
import urllib.request
from pathlib import Path
import sys

import numpy as np
import shapely as sh
from affine import Affine
from PIL import Image
from rasterio.features import shapes
from scipy.ndimage import gaussian_filter

SCRIPTS = Path(__file__).parents[2]/'scripts'
sys.path.insert(0, str(SCRIPTS))
import vignette_trees as vt

URL = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage'
SITES = {
    'Lenox Square': [(2482, -10565), (2545, -10579), (2615, -10609), (2660, -10649), (2700, -10693), (2730, -10721),
                     (2745, -10715), (2780, -10673), (2805, -10621), (2835, -10571), (2860, -10522), (2873, -10462),
                     (2905, -10408), (2935, -10360), (2975, -10336), (2950, -10270), (2995, -10210), (2960, -10174),
                     (2905, -10101), (2860, -10053), (2830, -9993), (2800, -9939), (2765, -9951), (2755, -10023),
                     (2700, -10041), (2640, -10053), (2590, -10071), (2570, -10101), (2545, -10162), (2525, -10216),
                     (2500, -10236), (2428, -10240), (2415, -10366), (2430, -10396), (2485, -10396), (2492, -10462),
                     (2480, -10510)],
    'Phipps Plaza': [(2450, -11006), (2475, -11060), (2535, -11126), (2560, -11168), (2625, -11192), (2655, -11156),
                     (2685, -11108), (2725, -11096), (2770, -11126), (2800, -11168), (2855, -11144), (2900, -11126),
                     (2930, -11102), (2940, -11084), (2910, -11036), (2870, -10964), (2835, -10904), (2790, -10832),
                     (2740, -10769), (2715, -10774), (2660, -10838), (2610, -10886), (2605, -10916), (2585, -10976),
                     (2520, -10976)],
    # A shopping centre's lot, carried under its buildings so the paving meets their walls.
    'Lot at 894, -11253': [(845, -11321), (945, -11321), (945, -11266), (908, -11266), (908, -11190), (884, -11190), (880, -11223),
                           (868, -11230), (845, -11230)],
}
# Phipps's south lot, around its mapped drives. Street trees hang over its end bays in the aerial.
LOT = sh.Polygon([(2713, -10805), (2745, -10789), (2793, -10861), (2751, -10886), (2719, -10845)])
GREEN, SMALL, HOLE = .12, 40, 60      # plant index, and the smallest bed and gap kept, in square metres
JOIN, THIN = 2.5, 1.5                 # crowns this close, twice over, are one bed; a strip narrower than twice THIN is a lone crown's edge
KERB = 6                              # how far a bed beside the street reaches for its edge
SCALE = 2                             # pixels a metre, north to south


def aerial(box, bands, scale=SCALE, lock=None):
    """The aerial over exactly this box, and its pixels a metre along x and z.

    The server keeps square pixels in degrees. Given any other picture shape it silently returns more ground than
    asked, so the size is worked out in degrees and the extent it reports is checked. `lock` pins a raster id,
    and so the flight date.
    """
    lon = lambda x: vt.LON0+x/(vt.DEG*vt.K)
    lat = lambda z: vt.LAT0-z/vt.DEG
    a, b, c, d = box
    want = lon(a), lat(d), lon(c), lat(b)
    w, h = round((c-a)*scale/vt.K), round((d-b)*scale)
    query = (f'?bbox={",".join(map(str, want))}&bboxSR=4326&imageSR=4326&size={w},{h}'
             f'&bandIds={bands}&format=png')
    if lock:
        query += '&mosaicRule='+urllib.parse.quote(json.dumps({'mosaicMethod': 'esriMosaicLockRaster', 'lockRasterIds': [lock]}))
    query += '&f='

    def ask(form):
        return urllib.request.urlopen(urllib.request.Request(URL+query+form, headers={'User-Agent': 'survey-client'}), timeout=60).read()
    got = json.loads(ask('json'))['extent']
    check(want, [got[k] for k in ('xmin', 'ymin', 'xmax', 'ymax')])
    picture = np.asarray(Image.open(io.BytesIO(ask('image'))).convert('RGB')).astype(float)
    if picture.shape[:2] != (h, w):
        raise ValueError(f'The aerial is {picture.shape[1]} x {picture.shape[0]}, not the {w} x {h} asked for')
    return picture, (w/(c-a), h/(d-b))


def check(want, got):
    """Refuse a picture whose edges are more than half a metre from the ones asked for."""
    off = [abs(p-q)*vt.DEG for p, q in zip(want, got)]
    if max(off) > .5:
        raise ValueError(f'The aerial covers other ground: edges are off by {[round(v, 1) for v in off]} m')


def main():
    out = []
    for name, ring in SITES.items():
        site = sh.Polygon(ring)
        a, b, c, d = (int(v) for v in site.buffer(5).bounds)
        picture, (wide, high) = aerial((a, b, c, d), '3,0,1')
        near, red, _ = (gaussian_filter(v, 1) for v in np.moveaxis(picture, 2, 0))
        plants = ((near-red)/np.maximum(near+red, 1) > GREEN).astype('u1')
        beds = [sh.geometry.shape(g) for g, v in shapes(plants, transform=Affine.translation(a, b)*Affine.scale(1/wide, 1/high)) if v]
        # A row of street trees is one planted strip with a smooth edge, and it runs out to the kerb.
        beds = sh.union_all(beds).buffer(JOIN).buffer(-JOIN-THIN).buffer(THIN)
        beds = sh.union_all([p for p in sh.get_parts(beds) if p.area > SMALL])
        beds |= beds.buffer(KERB).intersection(site.difference(site.buffer(-1.5*KERB)))
        beds = beds.buffer(JOIN).buffer(-JOIN-THIN).buffer(THIN).intersection(site).difference(LOT)
        beds = [sh.Polygon(p.exterior, [h for h in p.interiors if sh.Polygon(h).area > HOLE]).simplify(.3)
                for p in sh.get_parts(beds) if p.area > SMALL]
        # On the 0.1 m grid the file stores, so rounding cannot make an outline cross itself.
        paved = sh.set_precision(site.difference(sh.union_all(beds)), .1)
        parts = [p for p in sh.get_parts(paved) if p.area > SMALL]
        rings = [[[[round(x, 1), round(z, 1)] for x, z in r.coords[:-1]] for r in (p.exterior, *p.interiors)] for p in parts]
        out.append(dict(name=name, rings=rings))
        print(name, 'site', round(site.area), 'paved', round(sum(p.area for p in parts)), 'beds', len(beds),
              'points', sum(len(r) for p in rings for r in p))
    table = dict(about='Paved ground at the two malls and one lot, metres from Five Points. Generated by pipeline/prototypes/mall-paving/trace.py. '
                       'Tier: inferred.', source='USGS NAIP, imagery.nationalmap.gov, read 28 December 2026. Public domain.', malls=out)
    (SCRIPTS/'tile_malls.json').write_text(json.dumps(table, separators=(',', ':'))+'\n')


if __name__ == '__main__':
    main()
