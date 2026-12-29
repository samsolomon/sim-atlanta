"""Retain street frontage outside the strip's inferred civil reservations."""
import math

import shapely as sh
from shapely.ops import split

UPTOWN = 'f1b2ab00-0df0-4d6f-a203-a4616f6bab8e'


def polygons(geometry):
    return [g for g in sh.get_parts(geometry) if g.geom_type == 'Polygon' and g.area]


def simple_parts(g):
    """The v2 packet has one wall ring per extrusion. Open courtyards
    along an interior chord rather than decking them with a false roof."""
    if not g.interiors:
        yield g
        return
    x = sh.Polygon(g.interiors[0]).representative_point().x
    _, bottom, _, top = g.bounds
    parts = polygons(split(g, sh.LineString([(x, bottom-1), (x, top+1)])))
    if not parts or any(len(q.interiors) >= len(g.interiors) for q in parts):
        raise ValueError('Could not split courtyard')
    for q in parts:
        yield from simple_parts(q)


def retain(g, mask, inset):
    """The union counts overlapping reserves just once. A contact less
    than two metres deep may meet the wall without a cut in the facade."""
    overlap = g.intersection(mask).area
    if overlap >= g.area / 2:
        return 'drop', overlap, []
    if not g.intersects(inset):
        return 'keep', overlap, [g]
    parts = polygons(g.difference(mask))
    if not parts or sum(q.area for q in parts) < g.area / 2:
        raise ValueError('Civil mask discarded a majority-exterior building')
    return 'clip', overlap, parts


def extrusions(props, parts, towers):
    """Georgia 3DEP B2, NAVD88 metres. The two fifteen-level Overture
    parts reach 328 m at the roof. Ignore the small rooftop penthouses.
    Apply the lower atrium level to the remainder of the parent."""
    for part in parts:
        if props['id'] == UPTOWN:
            for tower in towers:
                for q in polygons(part.intersection(tower)):
                    yield q, 328
            for q in polygons(part.difference(sh.union_all(towers))):
                yield q, 283.2
        else:
            yield part, None


PLAZA = '1afb2077-be8a-4ee4-85e7-d6e0b7cce649'
WINGS = 'bd4d183d-2dd7-4943-a84e-a2341aeba29f'
ANNEX = '43f85062-d142-4fdf-950b-c3a52444965c'


# Resurgens Plaza stands over the tracks right up to the northeast Lenox mouth. This line crosses them 3 m inside it,
# half a metre behind the dark face at the back of the portal. Only the ground beyond it is open.
MOUTH = [(3331.1,-10357.2),(3351.1,-10324.7)]


def beyond_mouth(length=60):
    """The ground northeast of MOUTH, well past the reach of the approach cut."""
    (a,b),(c,d) = MOUTH
    n = length/math.hypot(c-a,d-b)
    return sh.Polygon([(a-(c-a),b-(d-b)),(c+(c-a),d+(d-b)),(c+(c-a)+(d-b)*n,d+(d-b)-(c-a)*n),(a-(c-a)+(d-b)*n,b-(d-b)-(c-a)*n)])


# Between the lid's side walls, from 13 m inside the mouth, the tower spans both openings instead of standing in them.
# Its underside is 6.1 m over the rails, just below the top of the portal's lid.
SPAN = [(3333.21,-10334.76),(3343.85,-10317.47),(3353.22,-10323.23),(3342.58,-10340.52)]
SPAN_BASE = 287.1


def spans_mouth(key, piece):
    """Whether a piece is the part of the east wing that bridges the two openings."""
    return key == WINGS and sh.Polygon(SPAN).buffer(.1).covers(piece)


def plaza_box(a, b, c, d):
    """Metres along and across the long facade from the centre of the office."""
    return sh.Polygon([(3300+.84*u+.542*v, -10315-.542*u+.84*v)
                       for u,v in [(a,b),(a,d),(c,d),(c,b)]])


def lenox_roofs(key, g, reasons):
    """Georgia 3DEP B3 main roof planes, NAVD88 m. Only these surveyed
    parts may straddle the covered line. Leave a metre for rounding and
    simplification beside the actual openings. The northeast approach
    cut overlaps the tower by 10 m, so only its open part counts."""
    open_cut = lambda name, m: m.buffer(1).intersection(beyond_mouth()) if name == 'Lenox eastPortal' else m.buffer(1)
    clear = g.difference(sh.union_all([open_cut(name,m) for name,m in reasons.items()
                                       if name != 'Lenox tunnel' and m.intersects(g)]))
    if key == PLAZA:
        # Inner edges of the two Overture wings. The parent covers both.
        core = sh.Polygon([(3262.86,-10313.27),(3283.63,-10281.04),
                           (3336.67,-10315.30),(3315.98,-10347.40)])
        if not clear.buffer(.1).covers(core):
            raise ValueError('Resurgens joints or portal changed')
        yield core, 379.2
    elif key == WINGS:
        # The two detached ends share a single feature id.
        level = 324.2 if g.centroid.x < 3300 else 323.8
        for part in (clear.difference(sh.Polygon(SPAN)), clear.intersection(sh.Polygon(SPAN))):
            for q in polygons(part):
                yield q, level
    else:
        # Only the two flat planes beside the west wing. The narrow
        # continuation over the platform is not a solid building.
        for lo, hi, h in [(-20,20,295.6),(20,32,291.0)]:
            yield clear.intersection(plaza_box(-74,lo,-50,hi)), h


def restore(props, g, mask, inset, towers, reasons):
    action, overlap, parts = retain(g, mask, inset)
    result = []
    roofs = extrusions(props, parts, towers)
    if props['id'] in (PLAZA, WINGS, ANNEX) and reasons['Lenox tunnel'].intersects(g):
        action = 'over-tunnel'
        roofs = lenox_roofs(props['id'], g, reasons)
    for poly, level in roofs:
        # Only simplify restored outlines. A sub-metre tolerance trades
        # facade jogs for the additional walls at cuts and courtyards.
        for piece in simple_parts(poly):
            for q in polygons(sh.set_precision(piece if action == 'keep' else piece.simplify(.6), .01)):
                result.append((q, level))
    retained = sum(q.area for q, _ in result)
    if retained < g.area / 2 and overlap < g.area / 2:
        raise ValueError('Lost building outside the cut '+props['id'])
    return result, dict(id=props['id'], name=props.get('name'), action=action,
                        masks=[k for k, m in reasons.items() if m.intersects(g)],
                        area=round(g.area, 2), overlap=round(overlap, 2),
                        retained=round(retained, 2), pieces=len(result))
