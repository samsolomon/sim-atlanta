"""Snapshot OpenStreetMap for the proposed south rows, one API 0.6 map call per row.

The boxes are the ones pipeline/scripts/square_board.py `bbox` would use (the row plus 35 m), so
each file is what a build would archive under pipeline/prototypes/square-board/source/. Writes
<row>.json.gz into OUT and prints node counts against the API's 50,000-node cap.

  python -I fetch_osm.py REPO OUT
"""
import gzip
import json
import math
import sys
import time
import urllib.request
from pathlib import Path

REPO, OUT = (Path(a).resolve() for a in sys.argv[1:3])
sys.path[:0] = [str(REPO / 'pipeline' / 'scripts'), str(REPO / 'docs/log/south-band/tools')]
from rows import ROWS  # noqa: E402
from vignette import K, LAT0, LON0, R  # noqa: E402

OUT.mkdir(parents=True, exist_ok=True)
for name, (z0, z1) in ROWS.items():
    pad = 35
    bbox = ','.join(f'{v:.6f}' for v in (
        LON0 + math.degrees((-1000 - pad) / (R * K)), LAT0 - math.degrees((z1 + pad) / R),
        LON0 + math.degrees((1800 + pad) / (R * K)), LAT0 - math.degrees((z0 - pad) / R)))
    path = OUT / f'{name}.json.gz'
    url = 'https://api.openstreetmap.org/api/0.6/map.json?bbox=' + bbox
    started = time.time()
    if not path.exists():
        for attempt in range(5):
            try:
                request = urllib.request.Request(url, headers={'User-Agent': 'sim-atlanta-pipeline'})
                data = urllib.request.urlopen(request, timeout=180).read()
                break
            except Exception as error:  # noqa: BLE001
                if attempt == 4:
                    raise
                print('retry', attempt + 1, error)
                time.sleep(5 * (attempt + 1))
        path.write_bytes(gzip.compress(data, 9, mtime=0))
        time.sleep(2)
    data = gzip.decompress(path.read_bytes())
    nodes = sum(e['type'] == 'node' for e in json.loads(data)['elements'])
    print(f'{name}: {len(data):,} B, {path.stat().st_size:,} B gz, {nodes:,} nodes, {time.time() - started:.1f} s\n  {url}')
