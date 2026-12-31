"""Leave the old paint of roads the strip really draws out of its near images."""
import json
from pathlib import Path

import shapely as sh

_table = json.loads(Path(__file__).with_name('tile_drawn.json').read_text())


def _near(*names):
    """The drawn main roads, within a lane of the mapped centreline, and the drawn ramps."""
    return tuple(sh.union_all([sh.LineString(p) for name in names for p in _table[name][kind]]).buffer(wide) for kind, wide in (('lines', 4), ('ramps', 2)))


# Low has no raised I-85, and High's third and fourth squares use Low's mesh.
DRAWN = {True: _near('ga400', 'i85'), False: _near('ga400')}
DECKS = sh.union_all([sh.Polygon(p) for p in _table['decks']])
ALONG = 25          # metres, or a whole shorter way. A road that only crosses under one keeps its paint, GA 13 at its shallow angle too


def without_links(roads, masks):
    """Remove only the mapped approaches covered by plain I-85. GA 13 passes underneath."""
    cuts = {}
    for mask in masks:
        cuts.setdefault(mask['feature'], []).append(sh.Polygon(mask['ring']))
    cuts = {key: sh.union_all(parts) for key, parts in cuts.items()}
    out = []
    for road in roads:
        cut = cuts.get(road.get('feature'))
        if cut is None:
            out.append(road)
            continue
        for part in sh.get_parts(sh.LineString(road['pts']).difference(cut)):
            if part.length > .5:
                out.append({**road, 'pts': list(part.coords)})
    return out


def undrawn(roads, i85=True):
    """The mapped roads without the parts drawn as raised roads. Order and every other road stay the same."""
    out, (lines, ramps) = [], DRAWN[i85]
    # A ramp on the ground that follows a flyover is another road, and keeps its paint.
    flyovers = sh.union_all([sh.LineString(r['pts']).intersection(ramps).buffer(4, cap_style='flat')
                             for r in roads if r['cls'] == 'motorway' and r['sub'] == 'link' and r['raised']])
    for r in roads:
        line, hide = sh.LineString(r['pts']), None
        if r['cls'] == 'motorway':
            along = [g for g in sh.get_parts(line.intersection(ramps if r['sub'] == 'link' else lines)) if g.length > min(ALONG, .9*line.length)]
            if r['sub'] == 'link' and not r['raised']:
                along = [q for g in along for q in sh.get_parts(g if g.intersection(flyovers).length <= ALONG else g.difference(flyovers))]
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
