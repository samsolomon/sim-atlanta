"""Retain street frontage outside the strip's inferred civil reservations."""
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


def restore(props, g, mask, inset, towers, reasons):
    action, overlap, parts = retain(g, mask, inset)
    result = []
    for poly, level in extrusions(props, parts, towers):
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
