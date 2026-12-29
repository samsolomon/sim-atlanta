"""Write pipeline/scripts/tile_malls.json: paved ground around Lenox Square, Phipps Plaza and one lot north of the parking box.

    python trace.py

Site outlines were traced by eye on USGS NAIP aerials (public domain), to the middle of the streets around them:
the street paint goes on top. Planted beds and islands are where the same aerial's near infrared shows plants.
"""
import io
import json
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
    'Lenox Square': [(2482, -10525), (2545, -10537), (2615, -10562), (2660, -10595), (2700, -10632), (2730, -10655), (2745, -10650),
                     (2780, -10615), (2805, -10572), (2835, -10530), (2860, -10490), (2873, -10440), (2905, -10395), (2935, -10355),
                     (2975, -10335), (2950, -10280), (2995, -10230), (2960, -10200), (2905, -10140), (2860, -10100), (2830, -10050),
                     (2800, -10005), (2765, -10015), (2755, -10075), (2700, -10090), (2640, -10100), (2590, -10115), (2570, -10140),
                     (2545, -10190), (2525, -10235), (2500, -10252), (2428, -10255), (2415, -10360), (2430, -10385), (2485, -10385),
                     (2492, -10440), (2480, -10480)],
    'Phipps Plaza': [(2450, -11005), (2475, -11050), (2535, -11105), (2560, -11140), (2625, -11160), (2655, -11130), (2685, -11090),
                     (2725, -11080), (2770, -11105), (2800, -11140), (2855, -11120), (2900, -11105), (2930, -11085), (2940, -11070),
                     (2910, -11030), (2870, -10970), (2835, -10920), (2790, -10860), (2740, -10808), (2715, -10812), (2660, -10865),
                     (2610, -10905), (2605, -10930), (2585, -10980), (2520, -10980)],
    # A shopping centre's lot, carried under its buildings so the paving meets their walls.
    'Lot at 894, -11253': [(845, -11312), (945, -11312), (945, -11262), (908, -11262), (908, -11195), (884, -11195), (880, -11228),
                           (868, -11234), (845, -11234)],
}
# Phipps's south lot, around its mapped drives. Street trees hang over its end bays in the aerial.
LOT = sh.Polygon([(2718, -10812), (2741, -10795), (2788, -10861), (2752, -10885), (2702, -10850)])
GREEN, SMALL, HOLE = .12, 40, 60      # plant index, and the smallest bed and gap kept, in square metres
JOIN, THIN = 2.5, 1.5                 # crowns this close, twice over, are one bed; a strip narrower than twice THIN is a lone crown's edge
KERB = 6                              # how far a bed beside the street reaches for its edge
SCALE = 2                             # pixels a metre


def aerial(box, bands):
    lon = lambda x: vt.LON0+x/(vt.DEG*vt.K)
    lat = lambda z: vt.LAT0-z/vt.DEG
    a, b, c, d = box
    query = (f'?bbox={lon(a)},{lat(d)},{lon(c)},{lat(b)}&bboxSR=4326&imageSR=4326&size={(c-a)*SCALE},{(d-b)*SCALE}'
             f'&bandIds={bands}&format=png&f=image')
    request = urllib.request.Request(URL+query, headers={'User-Agent': 'survey-client'})
    return np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(request, timeout=60).read())).convert('RGB')).astype(float)


def main():
    out = []
    for name, ring in SITES.items():
        site = sh.Polygon(ring)
        a, b, c, d = (int(v) for v in site.buffer(5).bounds)
        near, red, _ = (gaussian_filter(v, 1) for v in np.moveaxis(aerial((a, b, c, d), '3,0,1'), 2, 0))
        plants = ((near-red)/np.maximum(near+red, 1) > GREEN).astype('u1')
        beds = [sh.geometry.shape(g) for g, v in shapes(plants, transform=Affine.translation(a, b)*Affine.scale(1/SCALE)) if v]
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
