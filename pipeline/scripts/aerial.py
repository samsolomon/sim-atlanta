"""One pinned fetch of an aerial from an ArcGIS ImageServer (issue #1397).

The server keeps its pixels square in degrees. Asked for any other picture shape it silently returns more ground
than asked, so a script that assumes its own box reads the picture at the wrong scale. Here the size is worked out
in degrees, and the extent the server reports is checked before the picture is used.
"""
import hashlib
import io
import json
import math
import urllib.parse
import urllib.request

import numpy as np
from PIL import Image

NAIP_URL = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer'
M_PER_DEG = 111_195          # metres in a degree of latitude, for the size and the check
TOLERANCE_M = 0.5


def check(want, got):
    """Refuse a picture whose edges (west, south, east, north, degrees) are over half a metre from the asked ones."""
    k = math.cos(math.radians((want[1] + want[3]) / 2))
    off = [abs(p - q) * M_PER_DEG * (k if i % 2 == 0 else 1) for i, (p, q) in enumerate(zip(want, got))]
    if max(off) > TOLERANCE_M:
        raise ValueError('The aerial covers other ground: edges west, south, east, north are off by '
                         f'{[round(v, 1) for v in off]} m')


def size_for(box, m_per_px):
    """The picture size whose pixels are square in degrees, m_per_px metres from north to south."""
    w, s, e, n = box
    high = max(1, round((n - s) * M_PER_DEG / m_per_px))
    return round((e - w) / (n - s) * high), high


def aerial(box, m_per_px, bands, cache=None, url=NAIP_URL, lock=None, open_url=urllib.request.urlopen):
    """The picture over exactly this box (west, south, east, north in degrees): rows north to south.

    bands: a list of band numbers. lock: raster ids to pin the picture's date. cache: a directory; the file in it
    is named after the whole request, and only a picture that passed the check is written.
    """
    wide, high = size_for(box, m_per_px)
    query = {'bbox': ','.join(f'{v:.7f}' for v in box), 'bboxSR': 4326, 'imageSR': 4326, 'size': f'{wide},{high}',
             'format': 'tiff', 'pixelType': 'U8', 'bandIds': ','.join(map(str, bands))}
    if lock:
        query['mosaicRule'] = json.dumps({'mosaicMethod': 'esriMosaicLockRaster', 'lockRasterIds': list(lock)})
    address = f'{url}/exportImage?{urllib.parse.urlencode(query)}'
    path = cache / f'aerial-{hashlib.sha256(address.encode()).hexdigest()[:16]}.tif' if cache else None

    def ask(form):
        request = urllib.request.Request(f'{address}&f={form}', headers={'User-Agent': 'sim-atlanta-data/1.0'})
        return open_url(request, timeout=120).read()

    if path and path.exists():
        data = path.read_bytes()
    else:
        got = json.loads(ask('json'))['extent']
        check([float(f'{v:.7f}') for v in box], [got[k] for k in ('xmin', 'ymin', 'xmax', 'ymax')])
        data = ask('image')
    picture = np.asarray(Image.open(io.BytesIO(data)), float)
    if picture.shape[:2] != (high, wide):
        raise ValueError(f'The aerial is {picture.shape[1]} x {picture.shape[0]}, not the {wide} x {high} asked for')
    if path and not path.exists():
        cache.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return picture
