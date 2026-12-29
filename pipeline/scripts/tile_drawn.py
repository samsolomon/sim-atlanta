"""Leave the old paint of roads the strip really draws, and that stand clear of the ground, out of its near images."""
import json
from pathlib import Path

import shapely as sh

_table = json.loads(Path(__file__).with_name('tile_drawn.json').read_text())
LINES = sh.union_all([sh.LineString(p) for p in _table['lines']]).buffer(4)     # within a lane of the mapped centreline
DECKS = sh.union_all([sh.Polygon(p) for p in _table['decks']])
ALONG = 20          # metres. A road that only crosses under one keeps its paint


def undrawn(roads):
    """The mapped roads without the parts drawn as raised roads. Order and every other road stay the same."""
    out = []
    for r in roads:
        line, hide = sh.LineString(r['pts']), None
        if r['cls'] == 'motorway' and r['sub'] != 'link':
            along = [g for g in sh.get_parts(line.intersection(LINES)) if g.length > ALONG]
            hide = sh.union_all(along).buffer(.05) if along else None
        elif r['raised'] and line.intersects(DECKS):
            hide = DECKS
        if hide is None:
            out.append(r)
            continue
        for g in sh.get_parts(sh.line_merge(line.difference(hide)) if line.difference(hide).geom_type == 'MultiLineString' else line.difference(hide)):
            if g.length > .5:
                out.append({**r, 'pts': list(g.coords)})
    return out
