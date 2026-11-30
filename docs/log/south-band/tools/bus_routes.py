"""MARTA bus routes whose GTFS shapes enter the proposed rows, with a weekday's trips.

  python -I bus_routes.py REPO marta_gtfs.zip YYYYMMDD OUT.json
"""
import collections
import csv
import datetime
import hashlib
import io
import json
import sys
import zipfile
from pathlib import Path

REPO, FEED, DAY, OUT = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve(), sys.argv[3], Path(sys.argv[4]).resolve()
sys.path[:0] = [str(REPO / 'pipeline' / 'scripts'), str(REPO / 'docs/log/south-band/tools')]
from rows import ROWS, X  # noqa: E402
from terrain_transport import clip_runs  # noqa: E402
from vignette import project  # noqa: E402

z = zipfile.ZipFile(FEED)


def table(name):
    return csv.DictReader(io.TextIOWrapper(z.open(name), 'utf-8-sig'))


bounds = dict(minX=X[0], maxX=X[1], minZ=min(a for a, _ in ROWS.values()), maxZ=max(b for _, b in ROWS.values()))
shapes = collections.defaultdict(list)
for r in table('shapes.txt'):
    shapes[r['shape_id']].append((int(r['shape_pt_sequence']), float(r['shape_pt_lon']), float(r['shape_pt_lat'])))
inside = {k for k, v in shapes.items() if any(True for _ in clip_runs([project(lon, lat) for _, lon, lat in sorted(v)], bounds))}
routes = {r['route_id']: r for r in table('routes.txt')}
weekday = datetime.datetime.strptime(DAY, '%Y%m%d').strftime('%A').lower()
on = {r['service_id'] for r in table('calendar.txt') if r[weekday] == '1' and r['start_date'] <= DAY <= r['end_date']}
for r in table('calendar_dates.txt'):
    if r['date'] == DAY:
        (on.add if r['exception_type'] == '1' else on.discard)(r['service_id'])
count = collections.Counter()
for t in table('trips.txt'):
    if routes[t['route_id']]['route_type'] == '3' and t['shape_id'] in inside and t['service_id'] in on:
        count[t['route_id']] += 1
rows = sorted(((routes[i]['route_short_name'], routes[i]['route_type'], n) for i, n in count.items()), key=lambda r: -r[2])
OUT.write_text(json.dumps(dict(feedSha256=hashlib.sha256(FEED.read_bytes()).hexdigest(), day=DAY,
                               routes=[dict(route=a, type=int(b), trips=n) for a, b, n in rows]), indent=1) + '\n')
print(len(rows), 'bus routes on', DAY, rows)
