"""Stand the generic Financial Center buildings on the lid over GA 400, so its tunnel is open below them."""
import json
import math
from pathlib import Path

import shapely as sh

_table = json.loads(Path(__file__).with_name('tile_lid.json').read_text())
TOP = _table['top']
LID = sh.Polygon(_table['ring'])
sh.prepare(LID)
DATUM = 323.8       # City's zero, NAVD88
LEAST = 2           # square metres. Smaller leftovers are slivers along the outline
STAND = 2           # metres a building has to rise above the lid to be drawn on it


def polygons(g):
    return [q for q in sh.get_parts(sh.set_precision(g, .01)) if q.geom_type == 'Polygon' and q.area >= LEAST]


def stand(footprint, height, placed):
    """Re-seat one building that meets the lid. `placed` holds its (piece, base, level) as the bake has them.

    Beside the lid each piece keeps its base and roof. On it, the whole footprint stands at the lid under the
    building's highest roof, even where the bake cut it for the tracks, which run below. A building that ends
    below the lid is left out there. Bases are metres above City's datum, levels NAVD88.
    """
    if not LID.intersects(footprint):
        return placed
    out = [(q, base, level) for piece, base, level in placed for q in polygons(piece.difference(LID))]
    roof = max((level if level is not None else DATUM+base+height for _, base, level in placed), default=-math.inf)
    if roof >= TOP+STAND:
        out += [(q, round(TOP-DATUM, 2), roof) for q in polygons(footprint.intersection(LID))]
    return out
