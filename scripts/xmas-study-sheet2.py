#!/usr/bin/env python3
"""Lab only: round 2 of the Christmas sheet, with round 1 kept below. xmas-study-sheet2.py <dir> <head> <notes.json>"""
import html, json, re, sys
from pathlib import Path

out, head = Path(sys.argv[1]), sys.argv[2]
notes = json.loads(Path(sys.argv[3]).read_text())
R = json.loads((out / 'stills2/results.json').read_text())
BPV = 23


def base(i):
    if i.startswith(('r-', 'w-', 'y-', 'set-150')): return 'base-block' if i.endswith('-200') else 'base-close'
    if i == 'set-330': return 'base-wide'
    if i == 'kit-90': return 'base-kit'
    if i == 't-plaza': return 'base-plaza'
    if i.startswith('t-'): return 'base-park'
    if i.startswith(('open-', 'far13-')) and i.endswith('-points'): return i[:-6] + 'near'


def cost(i):
    rows = []
    for tier in ('high', 'low'):
        r = R.get(f'{i}|{tier}')
        if not r: continue
        n, b = r['night'], R.get(f'{base(i)}|{tier}') if base(i) else None
        tally, trees, far = r.get('tally'), r.get('trees'), r.get('far')
        built, per, lit = 0, '—', []
        if tally and tally['built']['verts']:
            built = tally['built']['verts'] // 3
            if tally['view']['lit']:
                per = f"{tally['view']['verts'] / 3 / tally['view']['lit']:.0f}"
                lit.append(f"{tally['view']['lit']} of {tally['view']['houses']} houses")
        if trees:
            built += trees['triangles']; lit.append(f"{trees['on']} of {trees.get('eligible', trees['found'])} trees")
        if far:
            built += far['triangles']; lit.append(f"{far['points']:,} far points")
        delta = f"{n['frame']['triangles'] - b['night']['frame']['triangles']:+,}" if b else '—'
        calls = f"{n['frame']['calls'] - b['night']['frame']['calls']:+d}" if b else '—'
        mem = f'{built * 3 * BPV / 1e6:.2f} MB' if built else '—'
        rows.append(f"<tr><th>{tier.title()}</th><td>{' · '.join(lit) or '—'}</td><td>{per}</td><td>{f'{built:,}' if built else '—'}</td><td>{mem}</td><td>{delta}</td><td>{calls}</td><td>{n['programs']}</td></tr>")
    return ('<table><tr><th>Tier</th><th>Lit</th><th>Triangles per lit house</th><th>Triangles added (built)</th><th>Geometry memory</th>'
            '<th>Triangles per frame, night</th><th>Draws</th><th>Programs</th></tr>' + ''.join(rows) + '</table>')


def pics(i, folder='stills2', tiers=('high', 'low'), times=('day', 'night'), cls='grid'):
    cells = ''
    for tier in tiers:
        for t in times:
            f = f'{folder}/{i}-{tier}-{t}.jpg'
            if not (out / f).exists(): continue
            label = f"{'2 pm' if t == 'day' else '10 pm'} · {tier.title()}"
            cells += f'<figure><a href="{f}"><img loading="lazy" src="{f}" alt="{i} · {label}"></a><figcaption>{label}</figcaption></figure>'
    assert cells, i
    return f'<div class="{cls}">{cells}</div>'


def item(i, title, text, costs=True, **k):
    return f'<article data-variant="{i}"><h3>{title}</h3><p>{text}</p>{pics(i, **k)}{cost(i) if costs else ""}</article>'


def fold(title, body):
    return f'<details><summary>{title}</summary>{body}</details>'


def section(key, title, rec, body):
    return f'<section id="{key}"><h2>{title}</h2><p class="rec"><b>{"Recommendation"}:</b> {rec}</p>{body}</section>'


def cam(c):
    return f'<code>/?view=city&amp;cam={c}</code>'


s = []
s.append(section('r2-roof', '1 · Roofline and icicles, one warm amber-white', notes['roof'],
    fold('No decorations, same camera (150 m)', pics('base-close'))
    + '<p>These rows light 60% of houses so the style is easy to judge.</p>'
    + item('r-c9-150', 'C9 bulbs', 'Individual bulbs every 60 cm, all amber-white.')
    + item('r-icicle-150', 'Icicles', 'The same colour as the C9s. No cool or daylight white is left anywhere.')
    + item('r-mix-150', 'Mixed street: 7 in 10 C9, 3 in 10 icicles', 'Seeded per house.')
    + fold('Tint: three ambers (C9, 10 pm, High). The stills above use the first.', ''.join(f'<figure><img loading="lazy" src="stills2/tune-{a}-high-night.jpg" alt="#{a}"><figcaption>#{a}</figcaption></figure>' for a in ('ffc56e', 'ffb04a', 'ff9e3c')))
    + fold('The same three at 200 m', item('r-c9-200', 'C9, 200 m', '') + item('r-icicle-200', 'Icicles, 200 m', '') + item('r-mix-200', 'Mix, 200 m', ''))))
s.append(section('r2-trees', '2 · Trees: conifers hug the cone', notes['trees'],
    fold('No decorations (Piedmont Park at 10th Street, 150 m)', pics('base-park'))
    + '<p>The 2 pm stills are plain on purpose: unlit bulbs this small ink black, so tree lights are left out by day. I also made the plaza tree, yard tree and wreath bulbs amber; you only asked for that on the roofline and icicles. Round 1 has the coloured versions.</p>'
    + item('t-spiral', 'Spiral', 'On the conifers the spiral now follows the drawn cone tiers. Round trees are as before.')
    + item('t-sparkle', 'Canopy sparkle', 'On the conifers the points lie on the cone faces.')
    + item('t-trunk', 'Trunk and lower limbs, round trees only', 'Conifers get nothing in this option.')
    + item('t-plaza', 'Woodruff Park: starred plaza tree', 'An invented tree, not a model of a real one. Now all amber-white.')))
s.append(section('r2-yard', '3 · Yard and door items', notes['yard'],
    item('kit-90', 'All four together, close (90 m, dev view)', 'Items on most houses, to judge the shapes. The public app stops at 150 m.')
    + item('w-a', 'Wreath, 1.0 m (round 1 size)', 'On the porch fascia, or over the door, so a porch roof no longer hides it.')
    + item('w-b', 'Wreath, 1.8 m', '')
    + item('w-c', 'Wreath, 2.6 m', '')
    + item('y-deer', 'Deer, simplified', notes['deer'])
    + item('y-snow', 'Snowman', 'Unchanged.')
    + item('y-ytree', 'Wrapped yard tree, bigger', 'About 3.5 m with a star (was 2.3 m), amber-white lights.')))
s.append(section('r2-set', '4 · Your set together: 35% of houses, 1 deer in 10', notes['set'],
    item('set-150', '150 m', 'Residential mix at 35%; C9 and icicles; on all houses: deer 10%, yard tree 10%, wreath 17%, snowman 5%; park and yard tree sparkle.')
    + item('set-330', '330 m', 'Same set.')))
cams = [('cam-brookwood-400', 'Brookwood Hills, 400 m', '127,-5452,176,48,400'), ('cam-brookwood', 'Brookwood Hills, 640 m (the app’s neighbourhood distance)', '127,-5452,176,48,640'),
        ('cam-inman', 'Inman Park, 640 m', '3016,-800,0,48,640'), ('cam-park', 'Piedmont Park, 400 m', '1739,-3150,0,52,400')]
s.append(section('r2-see', '5 · How anyone sees it', notes['see'],
    '<h3>Camera targets</h3><p>Lights exist only in near house tiles (under about 1 km). Proposed: a seasonal “Holiday lights” card listing these views; tapping one flies there.</p>'
    + ''.join(item(i, t, f'Camera {cam(c)}', tiers=('high', 'low')) for i, t, c in cams)
    + '<h3>From the opening view (sketch)</h3><p>One warm point over each lit house, in the far form. ' + notes['far'] + '</p>'
    + item('open-phone-near', 'Phone opening view, today', 'Low tier, 390 px wide phone.', tiers=('low',), times=('night',), cls='grid phone')
    + item('open-phone-points', 'Phone opening view, with far points', 'Same camera.', tiers=('low',), times=('night',), cls='grid phone')
    + item('open-desk-near', 'Desktop opening view, today', '', tiers=('high',), times=('night',))
    + item('open-desk-points', 'Desktop opening view, with far points', '', tiers=('high',), times=('night',))
    + item('far13-near', 'Brookwood Hills at 1.3 km, today', '', times=('night',))
    + item('far13-points', 'Brookwood Hills at 1.3 km, with far points', '', times=('night',))))
s.append('<section><h2>What would be hard in production</h2><ul>' + ''.join(f'<li>{x}</li>' for x in notes['hard']) + '</ul></section>')

old = (out / 'round1.html').read_text()
style = old.split('<style>')[1].split('</style>')[0]
round1 = old.split('<main>')[1].split('</main>')[0]
doc = f'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Christmas decorations · style study</title><style>
{style}.phone{{grid-template-columns:minmax(0,420px)}}code{{font-size:13px}}</style><main>
<h1>Christmas decorations · round 2</h1>
<p>Your picks, rendered on current main (December 17). Stills only; nothing is in production. Each variant is day and night, High and Low, from one matched camera. Lab branch <code>samsolomon/xmas-study</code> at <code>{head}</code>. Round 1 is kept <a href="#round1">below</a>.</p>
<p class="rec"><b>Read first:</b> {notes['first']}</p>
<p>Jump to <a href="#r2-roof">roofline</a> · <a href="#r2-trees">trees</a> · <a href="#r2-yard">yard items</a> · <a href="#r2-set">full set</a> · <a href="#r2-see">how anyone sees it</a> · <a href="#round1">round 1</a></p>
<p><small>Costs are on minus off at the same camera; triangles per frame include shadow passes. “Built” is every near house tile loaded at that camera, {BPV} bytes a vertex. The decorations add no shader program; counts move by one or two between loads (High 97–98, Low 81–83, with or without them). Only the far-point sketch adds one. No frame-time run was made.</small></p>
{''.join(s)}
<hr id="round1">
<h1>Round 1 (kept as sent)</h1>
{round1}
</main></html>'''
(out / 'index.html').write_text(doc)
refs = set(re.findall(r'(?:src|href)="(stills2?/[^"]+)"', doc))
print('wrote', len(refs), 'refs, missing', [f for f in refs if not (out / f).exists()])
