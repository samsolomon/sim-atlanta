"""The Atlanta BeltLine loop's extent, the smallest square-edged board round it, and a map.

OSM (Overpass, one small query, with backoff): ways named "Atlanta BeltLine <side> Trail ...",
built or proposed. OSM does not map all of the planned northwest section, so Atlanta BeltLine Inc.'s
published corridor centre line is read too (it closes the loop and checks the extent). Both
downloads are cached in CACHE and never committed.

  python -I beltline.py REPO CACHE OUT.json OUT.png
"""
import json
import math
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

REPO, CACHE, OUT, PNG = (Path(a).resolve() for a in sys.argv[1:5])
sys.path.insert(0, str(REPO / 'pipeline' / 'scripts'))
import matplotlib  # noqa: E402
matplotlib.use('Agg')
import matplotlib.patheffects as pe  # noqa: E402
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.lines import Line2D  # noqa: E402
from matplotlib.patches import Patch, Rectangle  # noqa: E402

from vignette import project  # noqa: E402

QUERY = '[out:json][timeout:90];way["name"~"belt ?line",i](33.62,-84.52,33.87,-84.30);out tags geom;'
OVERPASS = ('https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter')
CORRIDOR = ('https://services1.arcgis.com/2delBzhixET903gV/arcgis/rest/services/'
            'Atlanta_BeltLine_Corridor_(line)/FeatureServer/0/query')
LOOP = re.compile(r'^Atlanta Belt ?Line (Southside|Southwest|Westside|Northwest|Northside|Northeast|Eastside|Southeast) Trail', re.I)
MARGIN = 300


def fetch(path, requests):
    if not path.exists():
        for attempt in range(8):
            url, body = requests[attempt % len(requests)]
            try:
                request = urllib.request.Request(url, data=body, headers={'User-Agent': 'sim-atlanta-pipeline'})
                data = json.load(urllib.request.urlopen(request, timeout=150))
                if complete(data):
                    path.write_text(json.dumps(data))
                    break
                print('empty or partial result, retrying', url, data.get('remark') or data.get('error'))
            except Exception as error:  # noqa: BLE001
                print('retry', attempt + 1, url, error)
            time.sleep(8 * (attempt + 1))
        else:
            raise SystemExit(f'no result for {path.name}')
    data = json.loads(path.read_text())
    if not complete(data):
        raise SystemExit(f'{path.name} is empty or partial: delete it and run again')
    return data


def complete(data):
    """Rows, and no sign of a cut-off answer: an Overpass remark or an ArcGIS error or transfer limit."""
    limited = data.get('exceededTransferLimit') or (data.get('properties') or {}).get('exceededTransferLimit')
    return bool(data.get('elements') or data.get('features')) and not (data.get('remark') or data.get('error') or limited)


CACHE.mkdir(parents=True, exist_ok=True)
body = urllib.parse.urlencode(dict(data=QUERY)).encode()
osm = fetch(CACHE / 'ways-name.json', [(u, body) for u in OVERPASS])
abi = fetch(CACHE / 'abi-corridor-0.geojson',
            [(CORRIDOR + '?' + urllib.parse.urlencode(dict(where='1=1', outFields='*', outSR=4326, f='geojson')), None)])

trails = [(w['tags'], [project(g['lon'], g['lat']) for g in w['geometry']]) for w in osm['elements']
          if LOOP.match(w.get('tags', {}).get('name', ''))]
corridor = []
for f in abi['features']:
    g = f['geometry']
    for line in g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]:
        corridor.append([project(*c[:2]) for c in line])


def extent(lines):
    pts = [p for line in lines for p in line]
    xs, zs = [p[0] for p in pts], [p[1] for p in pts]
    return dict(minX=round(min(xs)), maxX=round(max(xs)), minZ=round(min(zs)), maxZ=round(max(zs)))


def km2(b):
    return round((b['maxX'] - b['minX']) * (b['maxZ'] - b['minZ']) / 1e6, 1)


def union(*boxes):
    return {k: (min if k.startswith('min') else max)(b[k] for b in boxes) for k in boxes[0]}


def overlap(a, b):
    w = min(a['maxX'], b['maxX']) - max(a['minX'], b['minX'])
    h = min(a['maxZ'], b['maxZ']) - max(a['minZ'], b['minZ'])
    return max(w, 0) * max(h, 0) / 1e6


def lattice(b):
    """Snap outwards to the 800 m tile lattice anchored at (-1000, -5700)."""
    snap = lambda v, origin, up: origin + (math.ceil if up else math.floor)((v - origin) / 800) * 800  # noqa: E731
    return dict(minX=snap(b['minX'], -1000, False), maxX=snap(b['maxX'], -1000, True),
                minZ=snap(b['minZ'], -5700, False), maxZ=snap(b['maxZ'], -5700, True))


osm_box, abi_box = extent([p for _, p in trails]), extent(corridor)
loop = union(osm_box, abi_box)
board = dict(minX=loop['minX'] - MARGIN, maxX=loop['maxX'] + MARGIN, minZ=loop['minZ'] - MARGIN, maxZ=loop['maxZ'] + MARGIN)
today = dict(minX=-1000, maxX=1800, minZ=-6500, maxZ=1100)
row1 = dict(minX=-1000, maxX=1800, minZ=1100, maxZ=1500)
east_old = dict(minX=1800, maxX=5400, minZ=-6500, maxZ=1500)
east = dict(minX=1800, maxX=board["maxX"], minZ=-6500, maxZ=1500)
north = dict(minX=-1000, maxX=board["maxX"], minZ=-11000, maxZ=board["minZ"])
report = dict(
    asOf=dict(osm=osm.get('osm3s', {}).get('timestamp_osm_base'), corridorLayerEdited='2018-10-17'),
    osmLoopTrails=dict(extent=osm_box, ways=len(trails), proposedWays=sum(t.get('highway') == 'proposed' for t, _ in trails)),
    abiCorridor=dict(extent=abi_box, km=round(sum(math.dist(a, b) for l in corridor for a, b in zip(l, l[1:])) / 1000, 1)),
    loop=dict(extent=loop, widthM=loop['maxX'] - loop['minX'], heightM=loop['maxZ'] - loop['minZ'], bboxKm2=km2(loop)),
    board=dict(marginM=MARGIN, extent=board, widthM=board['maxX'] - board['minX'], heightM=board['maxZ'] - board['minZ'], km2=km2(board)),
    boardOnLattice=dict(extent=lattice(board), km2=km2(lattice(board))),
    today=dict(extent=today, km2=km2(today)), todayPlusRow1Km2=km2(union(today, row1)),
    eastPlan=dict(extent=east, km2=km2(east), insideBoardKm2=round(overlap(east, board), 1)),
    boardWithEastPlan=dict(extent=union(board, east), km2=km2(union(board, east))))
OUT.write_text(json.dumps(report, indent=1) + '\n')
print(json.dumps(report, indent=1))

halo = [pe.withStroke(linewidth=2.6, foreground='white')]
fig, ax = plt.subplots(figsize=(9.6, 14.2), dpi=110)
fig.subplots_adjust(left=0, right=1, top=1, bottom=.105)
ax.set_xlim(-5200, 6000)
ax.set_ylim(4700, -11700)
ax.set_aspect('equal')
ax.set_xticks([])
ax.set_yticks([])
ax.set_facecolor('#f4f3ee')
for f in json.loads((REPO / 'web/public/data/ga/neighborhoods.json').read_text())['features']:
    g = f['geometry']
    for poly in g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]:
        ax.plot(*zip(*[project(*p) for p in poly[0]]), color='#c4bfb2', lw=.6, zorder=1)


def rect(b, **kw):
    ax.add_patch(Rectangle((b['minX'], b['minZ']), b['maxX'] - b['minX'], b['maxZ'] - b['minZ'], **kw))


rect(today, fc='#2d70d630', ec='#2d70d6', lw=2.2, zorder=2)
rect(row1, fc='#c4571b55', ec='#c4571b', lw=2.2, zorder=3)
rect(east_old, fc='none', ec='#8a4fc4', lw=1, ls=(0, (2, 3)), zorder=2)
rect(east, fc='#8a4fc433', ec='#8a4fc4', lw=2.2, zorder=2)
rect(north, fc='#88888812', ec='#777777', lw=1.6, ls=(0, (6, 4)), zorder=2)
for name, lon, lat in (('Lindbergh stn', -84.3696, 33.8233), ('Buckhead stn', -84.3672, 33.8478), ('Lenox stn', -84.3577, 33.8455)):
    px, pz = project(lon, lat)
    ax.plot(px, pz, 'o', ms=5, color='#555', mec='white', zorder=7)
    ax.text(px + 90, pz, name, fontsize=8.5, va='center', color='#444', path_effects=halo, zorder=7)
rect(board, fc='none', ec='#222222', lw=2.4, zorder=4)
for line in corridor:
    ax.plot(*zip(*line), color='#1b8a5a', lw=1.6, ls=(0, (4, 3)), zorder=5)
for tags, line in trails:
    if tags.get('highway') != 'proposed':
        ax.plot(*zip(*line), color='#1b8a5a', lw=3.2, zorder=6, solid_capstyle='round')
ax.plot(0, 0, 'o', ms=7, color='#222', mec='white', zorder=7)
ax.text(90, 0, 'Five Points', fontsize=9, va='center', path_effects=halo, zorder=7)
for text, x, z, colour in (("Today's board", 400, -5200, '#1c4c96'), ('East strip', 2650, -2600, '#5c2f8a'), ('Later: north toward Buckhead', 1250, -10600, '#555555'), ('(not committed)', 1250, -10250, '#555555'), ('old east plan', 4600, -6200, '#8a4fc4'), ('Row 1', 400, 1330, '#8a3d10')):
    ax.text(x, z, text, fontsize=11, ha='center', va='center', color=colour, weight='bold', path_effects=halo, zorder=7)
ax.text((board['minX'] + board['maxX']) / 2, board['minZ'] - 130,
        f"BeltLine board: x {board['minX']}…{board['maxX']}, z {board['minZ']}…{board['maxZ']}  ({report['board']['km2']} km²)",
        fontsize=10, ha='center', path_effects=halo, zorder=7)
ax.plot((-4900, -2900), (4500, 4500), color='#222', lw=3)
ax.text(-3900, 4420, '2 km', ha='center', fontsize=9)
handles = [Patch(fc='#2d70d630', ec='#2d70d6', label=f"Today's board, {report['today']['km2']} km²"),
           Patch(fc='#c4571b55', ec='#c4571b', label='Row 1 (summerhill-north), 1.1 km²'),
           Patch(fc='#8a4fc433', ec='#8a4fc4', label=f"East strip to the BeltLine edge, {km2(east)} km²"),
           Patch(fc='none', ec='#8a4fc4', ls=':', label='Old east plan (to x 5400), superseded'),
           Patch(fc='#88888812', ec='#777', ls='--', label=f"Possible later column north to Buckhead, {km2(north)} km²"),
           Patch(fc='none', ec='#222', label=f'Smallest board round the loop, {MARGIN} m margin'),
           Line2D([], [], color='#1b8a5a', lw=3.2, label='BeltLine loop trails mapped in OSM'),
           Line2D([], [], color='#1b8a5a', lw=1.6, ls='--', label='Corridor centre line, planned and built (ABI)')]
fig.legend(handles=handles, loc='lower left', bbox_to_anchor=(.01, .025), ncol=2, fontsize=9, frameon=False)
fig.text(.012, .007, 'Scene metres from Five Points. © OpenStreetMap contributors; Atlanta BeltLine, Inc. (corridor, layer edited 2018); '
         'City of Atlanta DCP GIS. Stations approximate. Updated 2026-11-29.', fontsize=7.5, color='#555')
fig.savefig(PNG)
