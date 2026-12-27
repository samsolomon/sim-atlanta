"""Compare the original road budget, the 5A phone head and the savings trace."""
import csv
import json
import sys
from pathlib import Path


def frames(data):
    result = {}
    for i, (_, cost, key, held, *rest) in enumerate(data['peak']):
        # The extra keys also include any still-pending earlier reservations.
        pending = rest[2] if len(rest) > 2 else []
        if 'near/r16' in [key, *held, *pending]:
            result[('reserve', i, rest[1], key)] = cost
    for row in data['list']:
        if 'near/r16' in row['held']:
            result[('settled', row['name'], row['name'], 'near/r16')] = row['cost']
    return result


def compare(tier, roots):
    low = tier == 'low'
    traces = [json.loads((Path(root) / f'{tier}-route-candidate-day.json').read_text()) for root in roots]
    old, base, new = map(frames, traces)
    assert old.keys() == base.keys() == new.keys() and len(new) == (9 if low else 15)
    original, candidate = traces[1:]
    assert len(original['list']) == len(candidate['list']) == 30
    # Grouped overview builds have one extra temporary response ticket.
    for trace in (original,candidate):
        overview = sum(p[2] == 'strip-overview' for p in trace['peak'])
        assert overview <= 1 and len(trace['peak']) == 159 + overview
    assert len(candidate['peak']) == len(original['peak'])
    assert max(p[1]['draws'] for p in candidate['peak']) <= 220
    assert max(p[1]['bytes'] for p in candidate['peak']) <= (98 if low else 208)*2**20
    for a, b in zip(original['list'], candidate['list']):
        assert max(abs(x-y) for x,y in zip(a['target'], b['target'])) < .001
        assert (a['draws'], a['tris']) == (b['draws'], b['tris'])
        assert b['cost']['draws'] <= 220
        assert not (b['pending'] or b['failed'] or b['cover'])
    afc = (2380 + 3960) * 120
    target = (629768 if low else 1238500 + 30590) + afc
    available = (98 if low else 208) * 2**20
    rail = (2820 * 54 * 2 if low else 19000 * 120) + 24576
    road = (4000 if low else 8000) * 120
    for event, cost in new.items():
        total = cost['bytes']
        saved = base[event]['bytes'] - total
        triangles = cost['triangles']
        stressed = triangles + 70120 + 6340 + (2820 + 4000 if low else 19000 + 8000)
        if low:
            assert base[event]['triangles'] - triangles == 29511
            assert stressed <= 1475000
        margin = available - rail - road - afc - total
        assert saved >= target and margin >= 0
        yield [tier, *event, old[event]['bytes'], base[event]['bytes'], total,
               saved, saved-target, margin, base[event]['triangles'], triangles, stressed]


if __name__ == '__main__':
    if len(sys.argv) != 4:
        raise SystemExit('replay.py ROAD_BASE PHONE_BASE SAVINGS')
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow(['tier','event','ordinal','stop','ticket','road_base_B','a16d_B','head_B',
                     'saved_vs_a16d_B','above_target_B','after_rail_road_afc_and_reserve_B',
                     'a16d_triangles','head_triangles','combined_stress_triangles'])
    for quality in ('low', 'high'):
        writer.writerows(compare(quality, sys.argv[1:]))
