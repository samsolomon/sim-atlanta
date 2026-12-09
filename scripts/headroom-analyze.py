#!/usr/bin/env python3
"""Per-cap tables from headroom-run result files: analyze.py <runs dir> [--stops]"""
import json, re, statistics as st, sys
from pathlib import Path

CAPS = ['today', '4', '6', 'all']
runs = {}
for f in sorted(Path(sys.argv[1]).glob('*.json')):
    d = json.loads(f.read_text())
    kind = d['mode'] + ('-uncapped' if d.get('uncapped') else '')
    runs.setdefault((kind, d['time'], d['cap']), []).append((f.name, d))

def rng(xs, nd=0):
    xs = [x for x in xs if x is not None]
    if not xs: return '-'
    lo, hi, md = min(xs), max(xs), st.median(xs)
    f = lambda v: f'{v:.{nd}f}'
    return f(md) if f(lo) == f(hi) else f'{f(md)} ({f(lo)}–{f(hi)})'

def stop(d, name): return next(s for s in d['stops'] if s['stop'] == name)
WALK = [f's{i}' for i in range(1, 11)]
BACK = ['back-s8', 'back-s5', 'back-s3', 'back-s1']

def table(title, kind, time, rows):
    have = [c for c in CAPS if any(not d['error'] for _, d in runs.get((kind, time, c), []))]
    if not have: return
    print(f'\n### {title}\n')
    print('| | ' + ' | '.join(have) + ' |')
    print('|---|' + '---:|' * len(have))
    good = {c: [d for _, d in runs[(kind, time, c)] if not d['error']] for c in have}
    print('| valid runs | ' + ' | '.join(str(len(good[c])) for c in have) + ' |')
    for label, fn, nd in rows:
        print(f'| {label} | ' + ' | '.join(rng([fn(d) for d in good[c]], nd) for c in have) + ' |')

def peak_in(keys):
    return lambda d: max([v for k, v in (d['peaksAfter'] or {}).items() if k in keys], default=None)

for time in ['day', 'night']:
    table(f'Heap, live peak (GC every second), {time}, MB', 'peak', time, [
        ('whole tour', lambda d: d['livePeakMB'], 0),
        ('S1–S10 walk', peak_in(['boot'] + WALK[:-1]), 0),
        ('to and on R16, row 1', peak_in(['s10', 'r16']), 0),
        ('return and after', peak_in(['row1'] + BACK + ['along-strip', 'strip-wide', 'full-board', 'full-board-turning', 'after-s5']), 0),
        ('geometry peak', lambda d: d['geometryPeakMB'], 0),
    ])
    table(f'Memory, {time} frame runs (GC between stops), MB', 'time', time, [
        ('heap after GC, most at any stop', lambda d: max(s['heapAfterGcMB'] for s in d['stops']), 0),
        ('heap after GC on the full board', lambda d: stop(d, 'full-board')['heapAfterGcMB'], 0),
        ('heap not collected, peak', lambda d: d['rawPeakMB'], 0),
        ('geometry, most at any stop', lambda d: max(s['geometryMB'] for s in d['stops']), 0),
        ('geometry peak while moving', lambda d: d['geometryPeakMB'], 0),
        ('textures and targets (estimate), most', lambda d: max(s['textureMB'] for s in d['stops']), 0),
        ('renderer process, most at a stop', lambda d: max((s.get('renderer') or {}).get('MB', 0) for s in d['stops']), 0),
        ('renderer process, lifetime peak', lambda d: max((s.get('renderer') or {}).get('peakMB', 0) for s in d['stops']), 0),
        ('GPU process, most at a stop', lambda d: max((s.get('gpu') or {}).get('MB', 0) for s in d['stops']), 0),
        ('GPU process, lifetime peak', lambda d: max((s.get('gpu') or {}).get('peakMB', 0) for s in d['stops']), 0),
    ])
    for view in ['back-s5', 'along-strip', 'strip-wide', 'full-board', 'full-board-turning']:
        table(f'{view}, {time}', 'time', time, [
            ('draws (median frame)', lambda d: stop(d, view)['hold']['calls'], 0),
            ('draws (most)', lambda d: stop(d, view)['hold']['callsMax'], 0),
            ('triangles, M', lambda d: stop(d, view)['hold']['triangles'] / 1e6, 2),
            ('fps', lambda d: stop(d, view)['hold']['fps'], 1),
            ('p95 frame, ms', lambda d: stop(d, view)['hold']['p95'], 1),
            ('render CPU p50, ms', lambda d: stop(d, view)['hold']['renderP50'], 1),
            ('east rows built', lambda d: len(stop(d, view)['east']), 0),
        ])
    table(f'Across the whole tour, {time}', 'time', time, [
        ('lowest fps at any stop', lambda d: min(s['hold']['fps'] for s in d['stops']), 1),
        ('worst p95 at any stop, ms', lambda d: max(s['hold']['p95'] for s in d['stops']), 1),
        ('worst gap held, ms', lambda d: max(s['hold']['maxGapMs'] for s in d['stops']), 0),
        ('worst gap moving or building, ms', lambda d: max(s['move']['maxGapMs'] for s in d['stops']), 0),
        ('gaps over 50 ms, moving', lambda d: sum(s['move']['gapsOver50'] for s in d['stops']), 0),
        ('longest task, ms', lambda d: max(s['move']['longestTaskMs'] for s in d['stops']), 0),
        ('row builds in the tour (east, R16, row 1)', lambda d: sum(1 for s in d['stops'] for a in s['mounted'] if a.startswith('east') or a in ('r16', 'summerhill-north')), 0),
        ('return stops already built (of 4)', lambda d: sum(bool(stop(d, n)['builtOnArrival']) for n in BACK), 0),
        ('return stop arrival, mean s', lambda d: st.mean(stop(d, n)['arrivalMs'] for n in BACK) / 1000, 1),
        ('context lost', lambda d: d['contextLost'], 0),
    ])
    table(f'Uncapped (no vsync) frame time, ms, {time}', 'time-uncapped', time, [
        (f'{v} p50 / p95 gap', (lambda v: lambda d: stop(d, v)['hold']['p50'])(v), 1) for v in ['back-s5', 'along-strip', 'strip-wide', 'full-board']
    ] + [(f'{v} p95', (lambda v: lambda d: stop(d, v)['hold']['p95'])(v), 1) for v in ['back-s5', 'along-strip', 'strip-wide', 'full-board']])

print('\n### Invalid or incomplete runs\n')
for key, items in runs.items():
    for name, d in items:
        if d['error'] or d.get('missed') or d.get('logs'):
            print(f"- {name}: error={d['error']} missed={d.get('missed')} logs={d.get('logs', [])[:3]}")
if '--stops' in sys.argv:
    for (kind, time, cap), items in runs.items():
        d = items[0][1]
        print(f'\n## {kind} {time} {cap}: {items[0][0]}')
        for s in d['stops']:
            h = s['hold']
            print(f"{s['stop']:19} calls={h['calls']} geo={s['geometryMB']} tex={s['textureMB']} heapGC={s.get('heapAfterGcMB')} gpu={(s.get('gpu') or {}).get('MB')} rows={len(s['east'])} r16={s['r16']} row1={s['row1']} built={sum(1 for a in s['mounted'])} draws={s['draws']}")
