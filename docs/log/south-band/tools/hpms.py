"""FHWA HPMS segments (traffic volumes) touching the proposed rows.

The same national service pipeline/scripts/vignette_traffic.py and arterials.py read.

  python -I hpms.py REPO OUT.json
"""
import collections
import json
import math
import sys
import urllib.parse
import urllib.request
from pathlib import Path

REPO, OUT = (Path(a).resolve() for a in sys.argv[1:3])
sys.path[:0] = [str(REPO / 'pipeline' / 'scripts'), str(REPO / 'docs/log/south-band/tools')]
from arterials import HPMS  # noqa: E402
from rows import ROWS, X  # noqa: E402
from vignette import K, LAT0, LON0, R  # noqa: E402

z0, z1 = min(a for a, _ in ROWS.values()), max(b for _, b in ROWS.values())
envelope = (LON0 + math.degrees(X[0] / (R * K)), LAT0 - math.degrees(z1 / R),
            LON0 + math.degrees(X[1] / (R * K)), LAT0 - math.degrees(z0 / R))
features, offset = [], 0
while True:
    query = dict(where='1=1', geometry=','.join(f'{v:.6f}' for v in envelope), geometryType='esriGeometryEnvelope', inSR=4326,
                 outSR=4326, spatialRel='esriSpatialRelIntersects', outFields='RouteName,AADT,F_SYSTEM,DATA_YEAR,THROUGH_LANES',
                 returnGeometry='false', resultOffset=offset, resultRecordCount=1000, f='json')
    request = urllib.request.Request(HPMS + '?' + urllib.parse.urlencode(query), headers={'User-Agent': 'sim-atlanta-pipeline'})
    data = json.load(urllib.request.urlopen(request, timeout=120))
    if 'error' in data:
        raise RuntimeError(data['error'])
    features += [f['attributes'] for f in data.get('features', [])]
    if not data.get('exceededTransferLimit'):
        break
    offset += len(data['features'])
by_system = collections.defaultdict(list)
for f in features:
    by_system[f['F_SYSTEM']].append(f)
summary = {str(k): dict(segments=len(v), withAadt=sum(bool(f['AADT']) for f in v), maxAadt=max((f['AADT'] or 0) for f in v),
                        names=sorted({f['RouteName'] for f in v if f['RouteName']})[:20]) for k, v in sorted(by_system.items(), key=lambda a: a[0] or 0)}
OUT.write_text(json.dumps(dict(envelope=envelope, segments=len(features), years=sorted({f['DATA_YEAR'] for f in features}, key=str),
                               byFunctionalSystem=summary), indent=1) + '\n')
print(len(features), 'segments', summary)
