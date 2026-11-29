"""Draw the south band's extent map, its survey map and its tile list.

  python -I maps.py REPO OSM_DIR SCAN_GROUND_DIR STRUCTURES.json SITES.json CHECK.json OUT_DIR
"""
import gzip
import json
import math
import sys
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.patheffects as pe  # noqa: E402
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from matplotlib.collections import LineCollection, PolyCollection  # noqa: E402
from matplotlib.lines import Line2D  # noqa: E402
from matplotlib.patches import Patch, Rectangle  # noqa: E402
from shapely.geometry import Polygon, box, shape  # noqa: E402
from shapely.ops import transform, unary_union  # noqa: E402

REPO, OSM, GROUND, STRUCTURES, SITES, CHECK, OUT = (Path(a).resolve() for a in sys.argv[1:8])
sys.path[:0] = [str(REPO / 'pipeline' / 'scripts'), str(REPO / 'docs/log/south-band/tools')]
from rows import ROWS, X  # noqa: E402
from sites import BANK, LANDMARK, ROAD  # noqa: E402
from vignette import project  # noqa: E402

Z0, Z1 = min(a for a, _ in ROWS.values()), max(b for _, b in ROWS.values())
halo = [pe.withStroke(linewidth=2.6, foreground='white')]
nodes, ways = {}, {}
for f in sorted(OSM.glob('*.gz')):
    for e in json.loads(gzip.decompress(f.read_bytes()))['elements']:
        if e['type'] == 'node':
            nodes[e['id']] = project(e['lon'], e['lat'])
        elif e['type'] == 'way':
            ways[e['id']] = e


def lines(pred):
    return [[nodes[n] for n in w['nodes'] if n in nodes] for w in ways.values() if pred(w.get('tags', {}))]


places = []
for f in json.loads((REPO / 'web/public/data/ga/neighborhoods.json').read_text())['features']:
    g = f['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    shapes = [Polygon([project(*p) for p in poly[0]], [[project(*p) for p in r] for r in poly[1:]]) for poly in polys]
    places.append((f['properties']['name'], unary_union(shapes)))
routes = json.loads((REPO / 'web/public/data/ga/routes.json').read_text())['paths']
marta = []
for p in routes:
    if p['routeId'] not in ('marta:route:RED', 'marta:route:GOLD'):
        continue
    c = p['coords'] if isinstance(p['coords'][0], list) else list(zip(p['coords'][0::2], p['coords'][1::2]))
    marta.append([project(*q[:2]) for q in c])


def frame(ax, x0, x1, z0, z1):
    ax.set_xlim(x0, x1)
    ax.set_ylim(z1, z0)
    ax.set_aspect('equal')
    ax.set_xticks([])
    ax.set_yticks([])


def rect(ax, x0, x1, z0, z1, **kw):
    ax.add_patch(Rectangle((x0, z0), x1 - x0, z1 - z0, **kw))


def transport(ax, thin=False):
    ax.add_collection(LineCollection(lines(lambda t: t.get('highway') in ('motorway', 'motorway_link')),
                                     colors='#3b3b3b', linewidths=1.1 if thin else 1.6, zorder=3))
    ax.add_collection(LineCollection(lines(lambda t: t.get('railway') == 'rail'), colors='#a4502a', linewidths=.7, zorder=3))
    ax.add_collection(LineCollection(marta, colors='#0072b2', linewidths=2, linestyles='--', zorder=4))


# ---- extent map
fig, ax = plt.subplots(figsize=(9.8, 8.2), dpi=130)
fig.subplots_adjust(left=0, right=1, top=1, bottom=.17)
view = (-2300, 3700, -300, 3920)
frame(ax, *view)
ax.set_facecolor('#f4f3ee')
for name, g in places:
    for part in getattr(g, 'geoms', [g]):
        ax.plot(*part.exterior.xy, color='#b3ad9f', lw=.8, zorder=1)
ax.add_collection(LineCollection(lines(lambda t: t.get('highway') in ('residential', 'secondary', 'tertiary', 'primary')),
                                 colors='#d6d2c8', linewidths=.5, zorder=1))
rect(ax, -1000, 1800, -300, 700, fc='#1f6fd620', ec='#2d70d6', lw=2.4, zorder=2)
rect(ax, -1000, 1800, 700, 1100, fc='#1f6fd635', ec='#2d70d6', lw=2.4, zorder=2)
for z0, z1 in ROWS.values():
    rect(ax, X[0], X[1], z0, z1, fc='#c4571b24', ec='#c4571b', lw=1.2, zorder=2)
rect(ax, X[0], X[1], Z0, Z1, fc='none', ec='#c4571b', lw=3, zorder=5)
rect(ax, -200, 1800, 1100, 1500, fc='none', ec='#8a4fc4', lw=1, hatch='////', alpha=.45, zorder=2)
for z, text in ((2700, 'z 2700: cuts the Pryor Road bridge'), (3100, 'z 3100: lattice row, 5.6 km²,\ncuts the NS rail bridge')):
    ax.plot(X, (z, z), color='#c4571b', lw=1.2, ls=(0, (4, 3)), zorder=4)
    ax.text(1840, z, text, fontsize=8, color='#8a3d10', va='center', path_effects=halo, zorder=7)
for x in range(-1000, 1801, 800):
    ax.plot((x, x), (700, 3100), color='#8d7b64', lw=.6, ls=':', zorder=4)
for z in (700, 1500, 2300, 3100):
    ax.plot((-1000, 1800), (z, z), color='#8d7b64', lw=.6, ls=':', zorder=4)
ax.plot((1800, 1800), (-300, 1500), color='#8a4fc4', lw=1.2, ls='--', zorder=4)
ax.text(1840, 250, 'East plan (x ≥ 1800)', fontsize=8, color='#5c2f8a', path_effects=halo)
ax.text(1840, 1300, 'East plan I-20 strip\n(hatched), inside this band', fontsize=8, color='#5c2f8a', va='center', path_effects=halo)
transport(ax)
labels = {'Summerhill': (720, 1700), 'Mechanicsville': (-520, 1900), 'Peoplestown': (700, 2750), 'Grant Park': (1500, 2060),
          'Pittsburgh': (-1450, 2900), 'Adair Park': (-1850, 2500), 'Castleberry Hill': (-1000, 330), 'Downtown': (150, 120)}
for name, (x, z) in labels.items():
    ax.text(x, z, name, fontsize=10, style='italic', color='#4a463c', ha='center', path_effects=halo, zorder=7)
for name, x, z, dx, dz in (('Five Points', 0, 0, 40, 0), ('Garnett stn', -374, 565, 40, 0), ('West End stn', -2039, 1975, 40, -90),
                           ('Center Parc Stadium', 194, 2031, 70, 40), ('Olympic cauldron', 325, 1363, 50, 0),
                           ('Georgia Ave', 575, 1900, 20, -75), ('Grant Mansion', 1360, 1483, 40, 60)):
    ax.plot(x, z, 'o', ms=6, color='#222', mec='white', zorder=6)
    ax.text(x + dx, z + dz, name, fontsize=8.5, va='center', path_effects=halo, zorder=7)
for name, (z0, z1) in ROWS.items():
    ax.text(-975, z0 + 70, f'{name}  z {z0}…{z1}', fontsize=8, color='#8a3d10', path_effects=halo, zorder=7)
ax.plot((-2150, -1150), (3700, 3700), color='#222', lw=3)
ax.text(-1650, 3650, '1 km', ha='center', fontsize=9)
km2 = (X[1] - X[0]) * (Z1 - Z0) / 1e6
handles = [Patch(fc='#1f6fd635', ec='#2d70d6', label="Today's board (south edge z 1100)"),
           Patch(fc='#c4571b24', ec='#c4571b', label=f'Proposed band, x −1000…1800, z {Z0}…{Z1}: {km2:.2f} km², 3 rows'),
           Line2D([], [], color='#3b3b3b', lw=2, label='I-20 and the Connector'), Line2D([], [], color='#a4502a', label='Norfolk Southern track (OSM)'),
           Line2D([], [], color='#0072b2', ls='--', label='MARTA Red/Gold (GTFS)'),
           Line2D([], [], color='#8d7b64', ls=':', label='800 m tile lattice'), Line2D([], [], color='#b3ad9f', label='City neighbourhoods')]
fig.legend(handles=handles, loc='lower left', bbox_to_anchor=(.01, .035), ncol=2, fontsize=8.5, frameon=False)
fig.text(.012, .008, 'Scene metres from Five Points (x east, z south). Sources: City of Atlanta DCP GIS (neighbourhoods), '
         '© OpenStreetMap contributors, MARTA GTFS. Prepared 2026-11-29.', fontsize=7.5, color='#555')
OUT.mkdir(parents=True, exist_ok=True)
fig.savefig(OUT / 'extent.png')
fig.savefig(OUT / 'extent.svg', metadata={'Date': None})
plt.close(fig)

# ---- survey map
structures = json.loads(STRUCTURES.read_text())
check = json.loads(CHECK.read_text())
m = json.loads((GROUND / 'ground.json').read_text())
b = m['bounds']
H = np.fromfile(GROUND / 'ground.i16', '<i2').reshape(m['rows'], m['cols']) * .1
gz_, gx = np.gradient(H, 5)
shade = np.clip(.5 + 1.6 * (gx * .6 + gz_ * .6) / np.sqrt(1 + gx ** 2 + gz_ ** 2), 0, 1)
fig, ax = plt.subplots(figsize=(11, 8.7), dpi=115)
fig.subplots_adjust(left=0, right=1, top=1, bottom=.115)
frame(ax, -1030, 1830, 880, 2880)
ax.imshow(shade, cmap='gray', vmin=-.25, vmax=1.15, extent=(b['minX'] - 2.5, b['maxX'] + 2.5, b['maxZ'] + 2.5, b['minZ'] - 2.5), zorder=0)
ax.add_collection(LineCollection(lines(lambda t: t.get('highway') in ('residential', 'secondary', 'tertiary', 'primary', 'unclassified')),
                                 colors='#ffffff', linewidths=.8, alpha=.85, zorder=1))
for bank in structures['banks']:
    colour = '#d7261e' if bank['diagonal'] >= .5 else '#f29f05'
    ax.add_collection(PolyCollection([[(x - 2.5, z - 2.5), (x + 2.5, z - 2.5), (x + 2.5, z + 2.5), (x - 2.5, z + 2.5)] for x, z in bank['nodes']],
                                     facecolors=colour, edgecolors='none', alpha=.85, zorder=2))
for s in check:
    x0, x1 = s['x']
    z0, z1 = s['z']
    if not s['hard']:
        rect(ax, x0 - 2.5, x1 + 2.5, z0 - 2.5, z1 + 2.5, fc='none', ec='#1c7a43', lw=.8, zorder=4)
transport(ax, thin=True)
walk = ('footway', 'path', 'steps', 'cycleway')
by_way = {s['way']: s for s in structures['bridges']}
for s in structures['bridges']:
    w = ways.get(s['way'])
    if w:
        pts = [nodes[n] for n in w['nodes'] if n in nodes]
        ax.plot(*zip(*pts), color='#7b2cbf' if s['kind'] not in walk else '#c39be6', lw=3 if s['kind'] not in walk else 1.6, zorder=5, solid_capstyle='butt')
for c in structures['levelCrossings']:
    ax.plot(c['x'], c['z'], 'X', ms=8, color='#a4502a', mec='white', zorder=6)
for z in (1100, *sorted({b_ for _, b_ in ROWS.values()})):
    ax.plot((-1000, 1800), (z, z), color='#c4571b', lw=2.4 if z in (1100, Z1) else 1.2, ls='-' if z in (1100, Z1) else '--', zorder=6)
    ax.text(1815, z, f'z {z}', fontsize=8, color='#8a3d10', ha='right', va='bottom', path_effects=halo, zorder=8)
offsets = {'R1': (40, 95), 'R2': (-95, -45), 'R3': (-125, 25), 'R4': (-135, 65), 'R5': (50, -30), 'R6': (40, 70), 'R7': (-40, 80),
           'R8': (-40, 25), 'R9': (-90, -30), 'R10': (50, 20), 'R11': (50, -10), 'R12': (70, -40)}
for ident, _, x, z, *_ in ROAD:
    dx, dz = offsets[ident]
    ax.annotate(ident, (x, z), (x + dx, z + dz), fontsize=9.5, weight='bold', color='#4b137d', path_effects=halo, zorder=9,
                arrowprops=dict(arrowstyle='-', color='#4b137d', lw=.8))
bank_offsets = {'B1': (90, -80), 'B2': (30, 95), 'B3': (110, 40), 'B4': (-120, 40), 'B5': (90, 0), 'B6': (110, 0), 'B7': (130, -20),
                'B8': (110, 40), 'B9': (-190, 0), 'B10': (110, -20), 'B11': (-150, -80), 'B12': (-60, 100)}
for ident, _, (x, z) in BANK:
    dx, dz = bank_offsets[ident]
    ax.annotate(ident, (x, z), (x + dx, z + dz), fontsize=9, color='#7a1410', path_effects=halo, zorder=9,
                arrowprops=dict(arrowstyle='-', color='#7a1410', lw=.8))
for ident, name, x, z, *_ in LANDMARK:
    ax.plot(x, z, 's', ms=7, color='#111', mec='white', zorder=8)
    ax.text(x + 22, z - 22, ident, fontsize=9, weight='bold', path_effects=halo, zorder=9)
handles = [Line2D([], [], color='#7b2cbf', lw=3, label='Road or rail bridge (OSM)'), Line2D([], [], color='#c39be6', lw=2, label='Walk bridge'),
           Patch(fc='#f29f05', label='Bank, mostly square to the 5 m grid'), Patch(fc='#d7261e', label='Bank, diagonal to the grid (saw-tooth risk)'),
           Patch(fc='none', ec='#1c7a43', label='Lidar > 6 m, no bridge: tree canopy classed as building'),
           Line2D([], [], marker='X', ls='', color='#a4502a', ms=8, label='Level crossing'), Line2D([], [], marker='s', ls='', color='#111', label='Landmark candidate (L)'),
           Line2D([], [], color='#c4571b', ls='--', label='Row seam')]
fig.legend(handles=handles, loc='lower left', bbox_to_anchor=(.01, .022), ncol=3, fontsize=8.5, frameon=False)
fig.text(.012, .006, 'Hillshade: USGS 3DEP 1 m DEM on the 5 m City lattice. Lidar: USGS GA Statewide B2 2018. Map data © OpenStreetMap contributors.',
         fontsize=7.5, color='#555')
fig.savefig(OUT / 'survey.png')
plt.close(fig)

# ---- tiles of the 800 m lattice, anchored at (-1000, -5700) as docs/log/east-extension/tiles.json
tiles = []
for j in range(8, 11):
    for i in range(4):
        part = box(-1000 + 800 * i, -5700 + 800 * j, -200 + 800 * i, -4900 + 800 * j).intersection(box(X[0], Z0, X[1], Z1))
        if part.is_empty or not part.area:
            continue
        cx, cz = np.meshgrid(np.arange(part.bounds[0] + 12.5, part.bounds[2], 25), np.arange(part.bounds[1] + 12.5, part.bounds[3], 25))
        counts = {}
        from shapely import contains_xy
        left = np.ones(cx.shape, bool)
        for name, g in places:
            hit = contains_xy(g, cx, cz) & left
            if hit.any():
                counts[name] = int(hit.sum())
                left &= ~hit
        shares = sorted(((n, round(c / cx.size, 3)) for n, c in counts.items()), key=lambda a: -a[1])
        x0, z0, x1, z1 = (round(v) for v in part.bounds)
        tiles.append(dict(i=i, j=j, parts=[dict(minX=x0, maxX=x1, minZ=z0, maxZ=z1)], km2=round(part.area / 1e6, 3), shares=shares))
(OUT / 'tiles.json').write_text(json.dumps(dict(
    _doc='South band tiles: lattice cell (i,j) anchored at (-1000,-5700), 800 m, as the east extension; parts are the drawn '
         '(clipped) rectangles in scene metres; shares from a 25 m raster of City of Atlanta DCP neighbourhoods. 2026-11-29.',
    tiles=tiles), indent=0) + '\n')
print(len(tiles), 'tiles', round(sum(t['km2'] for t in tiles), 2), 'km2')
total = {}
for t in tiles:
    for n, s in t['shares']:
        total[n] = total.get(n, 0) + s * t['km2']
band = box(X[0], Z0, X[1], Z1)
for name, km in sorted(total.items(), key=lambda a: -a[1]):
    g = dict(places)[name]
    print(f'  {name}: {km:.2f} km2 of {g.area / 1e6:.2f} ({g.intersection(band).area / g.area:.0%})')
