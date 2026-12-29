"""Offline Buckhead catalogue. See docs/handoffs/buckhead-traffic-pr1.md for inputs."""
import argparse
import csv
import hashlib
import json
from collections import Counter
from pathlib import Path

import shapely as sh
from shapely.ops import substring

import arterials as hp

ROOT = Path(__file__).resolve().parents[2]
MASK = sh.box(-1000, -11300, 3500, -6500)
ROADS = '3869041d54de612f4994713dd59f88267f8efc5de06e7a2a72274e7c42a57310'
# HPMS uses one line for both sides of divided roads. A match is the
# corridor's reported total, never a second copy of that flow per carriageway.
ROUTES = {
    'peachtree rd': {19, 141}, 'roswell rd': {19}, 'piedmont rd': {237},
    'lindbergh dr': {236}, 'ne expressway': {85},
    't harvey mathis pkwy': {400}, 'buford spring connector': {13},
    'buford highway': {13},
}


def compatible(p, s, direction):
    ramp = p['subclass'] == 'link'
    freeway = p['class'] == 'motorway'
    if ramp:
        return freeway and s['FACILITY_TYPE'] == 4 and s['F_SYSTEM'] in (1, 2)
    if s['F_SYSTEM'] not in ((1, 2) if freeway else (3, 4)):
        return False
    if s['FACILITY_TYPE'] not in ((2,) if direction == 'both' else (1, 2)):
        return False
    name = hp.norm(p['name'])
    names = {hp.norm(n) for n in (s['RouteName'] or '').split(';')}
    return bool(name) and (name in names or s['RouteNumber'] in ROUTES.get(name, ())
                           or (name == 'lenox rd' and '141co' in names))


def match(p, line, direction, segments, tree, lines):
    # A divided freeway can put the opposite carriageway across a broad
    # median from the single HPMS line. Only widen for named mainlines,
    # requiring the matching route number and a two-direction total.
    divided = p['class'] == 'motorway' and p['subclass'] != 'link'
    radius = 60 if divided else hp.MAX_D
    candidates = [(int(i), lines[i]) for i in sorted(tree.query(line.buffer(radius)))
                  if not divided or (segments[i]['FACILITY_TYPE'] == 2 and
                                     segments[i]['RouteNumber'] in ROUTES.get(hp.norm(p['name']), ()))
                  if compatible(p, segments[i], direction)]
    votes = Counter()
    for point, bearing, length in hp.samples(list(line.coords)):
        hit = hp.best_line(point, bearing, candidates, radius)
        if hit:
            s = segments[hit[0]]
            votes[s['ROUTE_ID'], s['AADT'], s['FACILITY_TYPE']] += length
    if votes and max(votes.values()) >= hp.MIN_COVER * line.length:
        (route, aadt, facility), _ = votes.most_common(1)[0]
        return dict(route=route, aadt=aadt, facility=facility)


def parts(line, props):
    # Fractions refer to the original oriented line, before clipping.
    spans = [(r.get('between') or [0, 1], flag)
             for r in props.get('road_flags') or [] for flag in r['values']
             if flag in ('is_bridge', 'is_tunnel')]
    spans.extend((r.get('between') or [0, 1], 'level') for r in props.get('level_rules') or []
                 if r['value'])
    cuts = sorted({0, 1} | {t for interval, _ in spans for t in interval})
    for a, b in zip(cuts, cuts[1:]):
        grade = next((flag for (lo, hi), flag in spans if lo <= a and b <= hi), 'ground')
        for part in sh.get_parts(substring(line, a, b, normalized=True).intersection(MASK)):
            if part.length > 0:
                yield part, grade


def main(raw):
    def read(name):
        return json.loads((raw / name).read_bytes())

    roads = read('roads.geojson')
    signals = read('signals.json')
    hpms = read('hpms_downtown.json')
    if roads['release'] != '2026-11-18.0' or hashlib.sha256((raw / 'roads.geojson').read_bytes()).hexdigest() != ROADS:
        raise ValueError('Wrong strip archive')
    if 'remark' in signals or not signals['elements'] or hpms['service'] != hp.HPMS:
        raise ValueError('Incomplete extract')
    segments = [s for s in hpms['segments'] if (s.get('AADT') or 0) > 0]
    if {s['DATA_YEAR'] for s in segments} != {2024}:
        raise ValueError('Expected HPMS 2024')
    lines = [[hp.project(*point) for point in s['lonlat']] for s in segments]
    tree = sh.STRtree([sh.LineString(line) for line in lines])
    result = dict(release=roads['release'], hpmsYear=2024, osm=signals['osm3s']['timestamp_osm_base'],
                  attribution='© OpenStreetMap contributors (ODbL) via Overture Maps and Overpass',
                  tiers=dict(geometry="reported", direction="reported", aadt="reported",
                             directionalFlow="inferred", traffic="illustrative", signalTiming="illustrative"),
                  roads=[], paths=[], signals=[])
    rejected = []
    for f in sorted(roads['features'], key=lambda f: f['properties']['id']):
        p = f['properties']
        kind = p['class']
        path = kind in ('footway', 'cycleway', 'path', 'steps') or p['subclass'] == 'parking_aisle'
        line = sh.LineString([hp.project(*point) for point in f['geometry']['coordinates']])
        if not line.intersects(MASK):
            continue
        direction = hp.oneway(p)
        for i, (part, grade) in enumerate(parts(line, p)):
            key = f"{p['id']}:{i}"
            coords = [[round(x, 2), round(z, 2)] for x, z in part.coords]
            base = dict(id=key, name=p['name'], kind=p['subclass'] or kind, grade=grade, points=coords)
            if path:
                result['paths'].append(base)
                continue
            reason = None
            if kind not in hp.CLASSES | {'motorway'} and not (kind == 'tertiary' and hp.norm(p['name']) == 'lenox rd'):
                reason = 'outside traffic classes'
            elif not direction:
                reason = 'conditional direction'
            elif not (volume := match(p, part, direction, segments, tree, lines)):
                reason = 'no compatible HPMS coverage'
            else:
                result['roads'].append(dict(**base, roadClass=kind, direction=direction, **volume))
            if reason:
                rejected.append([key, p['name'], kind, p['subclass'], grade, round(part.length, 2), reason])
    for node in sorted(signals['elements'], key=lambda n: n['id']):
        x, z = hp.project(node['lon'], node['lat'])
        if node['tags']['highway'] == 'traffic_signals' and MASK.covers(sh.Point(x, z)):
            result['signals'].append([node['id'], round(x, 2), round(z, 2)])
    out = ROOT / 'web/src/city/tiles/traffic-paths.json'
    out.write_text(json.dumps(result, separators=(',', ':'), ensure_ascii=False) + '\n')
    with (ROOT / 'docs/handoffs/buckhead-traffic-rejected.csv').open('w', newline='') as file:
        writer = csv.writer(file, lineterminator='\n')
        writer.writerow(['source:part', 'name', 'class', 'subclass', 'grade', 'metres', 'reason'])
        writer.writerows(rejected)
    print(len(result['roads']), len(result['paths']), len(result['signals']), len(rejected))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('raw', type=Path)
    main(parser.parse_args().raw)
