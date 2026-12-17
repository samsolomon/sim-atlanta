#!/usr/bin/env python3
"""Lab only: the Christmas study contact sheet. xmas-study-sheet.py <outdir> <shots.log>"""
import html, json, sys
from pathlib import Path

out, log = Path(sys.argv[1]), Path(sys.argv[2])
head = sys.argv[3]
stats = {}
for line in log.read_text().splitlines():
    p = line.split(' ', 2)
    if len(p) == 3 and p[1] in ('high', 'low') and p[2].startswith('{'):
        stats[p[0], p[1]] = json.loads(p[2])
results = json.loads((out / 'stills/results.json').read_text())
bpv = max(r.get('bytesPerVertex', 0) for r in results.values())

BASE = {'a': 'base-block', 'c': 'base-close', 'd': 'base-wide', 'e': 'base-wide', 'f': 'base-block'}
def base(v):
    if v.startswith('a150-'): return 'base-close'
    if v.startswith('apt-'): return 'base-apt'
    if v == 'b-star': return 'base-plaza'
    if v.startswith('b-'): return 'base-park'
    return BASE[v[0]]

def cost(v):
    rows = []
    for tier in ('high', 'low'):
        s, b = stats[v, tier], stats[base(v), tier]
        tri = s['night']['frame']['triangles'] - b['night']['frame']['triangles']
        calls = s['night']['frame']['calls'] - b['night']['frame']['calls']
        trees, tally = s.get('trees'), s.get('tally')
        built_tri = built_bytes = 0
        per = '—'
        if tally and tally['built']['verts']:
            built_tri, built_bytes = tally['built']['verts'] // 3, tally['built']['verts'] * bpv
            if tally['view']['lit']:
                per = f"{tally['view']['verts'] / 3 / tally['view']['lit']:.0f}"
        if trees:
            built_tri += trees['triangles']; built_bytes += trees['bytes']
        lit = f"{tally['view']['lit']} of {tally['view']['houses']} houses" if tally else ''
        if tally and v.startswith('apt-'): lit += f" (apartment-style: {tally['view']['litFlats']} of {tally['view']['flats']} lit)"
        if trees: lit = (lit + ' · ' if lit else '') + f"{trees['on']} of {trees.get('eligible', trees['found'])} eligible trees"
        rows.append(f"<tr><th>{tier.title()}</th><td>{lit or '—'}</td><td>{per}</td><td>{built_tri:,}</td><td>{built_bytes / 1e6:.2f} MB</td>"
                    f"<td>{tri:+,}</td><td>{calls:+d}</td><td>{s['night']['programs']} ({s['night']['programs'] - b['night']['programs']:+d})</td></tr>")
    return ('<table><tr><th>Tier</th><th>Lit near camera</th><th>Triangles per lit house</th><th>Triangles added (all built tiles)</th>'
            '<th>Geometry memory added</th><th>Triangles per frame, night</th><th>Draws, night</th><th>Programs</th></tr>' + ''.join(rows) + '</table>')

def pics(v, alt, times=('day', 'night')):
    cells = ''
    for tier in ('high', 'low'):
        for t in times:
            f = f'stills/{v}-{tier}-{t}.jpg'
            assert (out / f).exists(), f
            label = f"{'2 pm' if t == 'day' else '10 pm'} · {tier.title()}"
            cells += f'<figure><a href="{f}"><img loading="lazy" src="{f}" alt="{html.escape(alt)} · {label}"></a><figcaption>{label}</figcaption></figure>'
    return f'<div class="grid">{cells}</div>'

def variant(v, title, text):
    return f'<article data-variant="{v}"><h3>{title}</h3><p>{text}</p>{pics(v, title)}{cost(v)}</article>'

def row(key, title, rec, body, note):
    return (f'<section id="{key}"><h2>{title}</h2><p class="rec"><b>Recommendation:</b> {rec}</p><p>{note}</p>{body}</section>')

B = lambda v, title: f'<details><summary>{title} (no decorations, same camera)</summary>{pics(v, title)}</details>'

sections = [
 row('a', 'A · House lights', 'A1, warm-white roofline. It reads first and costs least. Keep C9 as an occasional house (about 1 in 5) if you want colour.',
     B('base-block', 'Brookwood Hills block') +
     variant('a-warm', 'A1 · Warm-white roofline', 'A continuous strip on every eave and gable rake. Reads clearly as Christmas lights; by day it is a thin pale trim.') +
     variant('a-c9', 'A2 · Multicolour C9 roofline', 'Five-colour bulbs every 60 cm. Colour survives at this distance, but at 200 m the string is close to a dotted line (it reads clearly at 150 m, below). Costs about 12 times A1.') +
     variant('a-icicle', 'A3 · Icicle strings', 'Cool-white drops 20–75 cm long. At 200 m the drops merge into a thick white band, hard to tell from a fat roofline, at the highest cost.') +
     variant('a-outline', 'A4 · Windows and door outlined', 'No roof lights. Very bright and legible, but from a distance it reads as lit windows more than as decoration. Low outlines fewer windows because Low houses have fewer.')
     + '<h3>The same four at 150 m</h3>' + variant('a150-warm', 'A1 at 150 m', 'A clean warm line at night; a thin pale trim by day.') + variant('a150-c9', 'A2 at 150 m', 'Reads clearly as coloured C9 bulbs, day and night.') + variant('a150-icicle', 'A3 at 150 m', 'The drops read as icicles, day and night.') + variant('a150-outline', 'A4 at 150 m', 'Bright window outlines at night; pale frames by day.'),
     'Brookwood Hills, camera 127,-5452 looking north, 200 m. About 60% of houses lit so the style is easy to judge (not a proposed density). Bulbs and strips are several times real size; real ones are below a pixel.'),
 row('b', 'B · Trees', 'B2, canopy sparkle, for park and yard trees; B4, one starred tree, on a plaza. Skip the spiral: around December’s bare crowns it reads as floating hoops, at about 1.6 times the triangles of sparkle.',
     B('base-park', 'Piedmont Park edge at 10th Street') +
     variant('b-spiral', 'B1 · Spiral wrap', 'A five-turn warm spiral round each crown. The brightest and most legible, but it reads as hoops more than as a wrapped tree.') +
     variant('b-sparkle', 'B2 · Canopy sparkle', 'Warm points scattered through the crown volume. December broadleaves here are bare, so these sit in the see-through crown. Subtle and natural. Pines get the same round cloud, which ignores their cone shape; production should fix that.') +
     variant('b-trunk', 'B3 · Trunk and lower branches', 'Wrapped trunk and six lower limbs only. Very quiet: it reads as small dotted V shapes.') +
     B('base-plaza', 'Woodruff Park') +
     variant('b-star', 'B4 · Plaza tree with a star', 'An invented 14 m cut tree with a coloured spiral and a star, plus sparkle on about 60% of the park trees. It is not a model of any real Atlanta tree.'),
     'Park: camera 1739,-3150, 150 m. Plaza: Woodruff Park, camera 300,-150, 220 m. Day stills of B1–B3 therefore look like the plain park on purpose; the tree-light mesh is left out by day: unlit bulbs this small are inked into black dots. Low uses half as many, larger bulbs.'),
 row('c', 'C · Yard and door items', 'Light-up deer on about 1 house in 10, plus the inflatable if you want one daytime cue. Do not build the wreath; skip the small yard tree. The lab’s deer are 230 triangles a house (A1 is 21), so simplify them first.',
     B('base-close', 'Same block at 150 m') +
     variant('c-wreath', 'C1 · Door wreath', '<b>Not readable at our camera distances.</b> A 1 m wreath (already oversized) is a few dark pixels at 150 m, often behind a porch roof, day or night.') +
     variant('c-deer', 'C2 · Light-up deer', 'Readable at night as two glowing animals. By day they are small tan specks: visible if you look, not identifiable.') +
     variant('c-inflatable', 'C3 · Inflatable (a generic snowman)', 'The most readable item: a snowman by day and night, and the brightest thing in the yard after dark.') +
     variant('c-tree', 'C4 · Small lit yard tree', 'Marginal: by day it is one more shrub; at night a few coloured dots.'),
     'Camera 127,-5452 at 150 m. About half the houses have the item, placed on a seeded side of the front yard.'),
 row('d', 'D · Which houses', 'D3, residential mix (houses more than apartments), seeded per building, with lit trees limited to parks, plazas and yards (D4’s tree rule). Where few houses are apartment-style, D3 looks the same as D1; it matters only in places like the second pair below.',
     B('base-wide', 'Wider block') +
     variant('d-random', 'D1 · Random 20% of houses', 'Each house decides from its own id. Even scatter.') +
     variant('d-street', 'D2 · Clustered by street', 'One street inside a 180 m cell is all-in or not at all; 20% overall. Reads as neighbourly, but whole views can be nearly dark.') +
     variant('d-res', 'D3 · Residential mix', 'Small apartment-style houses at a quarter of the house rate, detached houses raised to keep 20% overall. Close to D1 here because this area has few of them. Large apartment buildings get nothing.') +
     variant('d-parks', 'D4 · Lit trees only in parks, plazas and yards', 'D1 houses, plus sparkle on eligible trees, each picked by a seeded 20% chance (the share actually lit runs higher here; see the table). Eligible: inside a mapped park, garden or plaza, or within 20 m of a planned house (a yard), and never within 11 m of a street. The map has no woodland polygons, so unmapped woods outside parks and yards are left dark by the same test.') +
     '<h3>D1 against D3 where apartment-style houses are common</h3>' +
     variant('apt-random', 'D1 at camera 1000,-5380', 'Random 20%.') +
     variant('apt-res', 'D3 at camera 1000,-5380', 'Residential mix 20%. The table gives apartment-style houses lit in view for both.'),
     'Camera 127,-5452, 330 m, warm roofline throughout. 20% of the area’s houses in every variant (the count in view varies, most with D2).'),
 row('e', 'E · Density', '35% on the residential mix. 10% looks like a few porch lights; 35% reads as Christmas without every roof lit, for about 8,000 triangles and 0.6 MB with A1 at this camera.',
     variant('e-res-10', 'E1 · 10% residential mix', 'Sparse.') +
     variant('d-res', 'E2 · 20% residential mix', 'The D3 stills again.') +
     variant('e-res-35', 'E3 · 35% residential mix', 'Recommended.') +
     '<details><summary>Street clustering at 10% and 35%, for comparison</summary>' + variant('e-street-10', 'Street clusters, 10%', 'Almost nothing in this view.') + variant('e-street-35', 'Street clusters, 35%', 'Strong blocks next to dark ones.') + '</details>',
     'Same camera. The smaller set is always inside the larger one, so turning density up never moves a lit house.'),
]

far = ''.join(f'<figure><a href="stills/far-{t}-night.jpg"><img loading="lazy" src="stills/far-{t}-night.jpg" alt="1.3 km, {t}"></a><figcaption>10 pm · {t.title()} · 1.3 km</figcaption></figure>' for t in ('high', 'low'))

doc = f'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Christmas decorations · style study</title><style>
body{{margin:0;background:#15191d;color:#fbf8ed;font:16px/1.45 system-ui}}main{{width:min(96%,2200px);margin:auto}}h1{{letter-spacing:-.04em;margin-bottom:0}}p{{color:#c6c9cf;max-width:75em}}
h2{{margin:3rem 0 .3rem;border-top:1px solid #505862;padding-top:1rem}}h3{{margin:2rem 0 .2rem}}.rec{{color:#f6c277}}a{{color:#91dffa}}img{{display:block;width:100%;height:auto}}
.grid{{display:grid;grid-template-columns:1fr 1fr;gap:8px}}figure{{margin:0}}figcaption{{color:#bdc5cc;font-size:13px}}summary{{cursor:pointer;margin:1rem 0;color:#91dffa}}
table{{border-collapse:collapse;font-size:13px;margin:.6rem 0;display:block;overflow-x:auto}}td,th{{border:1px solid #3c444d;padding:3px 9px;text-align:right}}li{{color:#c6c9cf;max-width:75em}}
@media(max-width:660px){{.grid{{gap:3px}}main{{width:calc(100% - 32px)}}}}</style><main>
<h1>Christmas decorations · style study</h1>
<p>Real City geometry, rendered December 15, 2026. Each variant shows day and night, High and Low, from one matched camera. Nothing here is in production; pick a style and density first. The decorations are illustrative and ambient, so the scene carries no label for them. Lab branch <code>samsolomon/xmas-study</code> at <code>{head}</code>.</p>
<p class="rec"><b>One thing to know first:</b> the existing night glow was too faint for strings, so the lab adds a brighter style to the facade shader (same program, counts unchanged at 97 High and 82 Low). An option with no shader edit, the facade’s per-range glow table, was not tried.</p>
<p class="rec"><b>Suggested set:</b> A1 warm roofline + B2 sparkle and B4 plaza tree + C2 deer + D3 residential mix at 35%.</p>
<p>Jump to <a href="#a">A house lights</a> · <a href="#b">B trees</a> · <a href="#c">C yard items</a> · <a href="#d">D rules</a> · <a href="#e">E density</a> · <a href="#hard">costs and hard parts</a> · <a href="#gl">Garden Lights</a></p>
<p><small>Costs are on minus off at the same camera. No new shader program in any variant, on either tier. House items add no draws. “All built tiles” is every near house tile loaded at that camera, about {bpv:.0f} bytes a vertex. Triangles per frame include shadow passes. No timing or frame-rate run was made.</small></p>
{''.join(sections)}
<section id="hard"><h2>What would be hard in production</h2><ul>
<li><b>Nothing past about 1 km.</b> Only near house tiles carry the lights. Far houses, the far blocks and Low’s far board have none, and phone opening views are about 3.7 km out. Seeing them from afar needs its own far form.</li></ul>
<div class="grid">{far}</div><ul>
<li><b>Brighter night style.</b> The existing authored-colour glow tops out at 0.78 and the strings nearly vanish. The lab adds one style id (−6, ×2.6) to the facade shader. Program counts did not change (High 97, Low 82 in these views), but it is a shader edit.</li>
<li><b>Day look.</b> House strings are real geometry, so by day they show as pale trim or coloured dots. Very small unlit shapes ink black, which is why the tree lights are left out by day.</li>
<li><b>Tree lights need a real home.</b> The lab reads tree positions from the built scene and adds one mesh with a building material borrowed from the right board (each board clips to its own edges). Production needs a mesh per area or tree chunk, built with the trees and aware of season and tier.</li>
<li><b>Park or yard or street.</b> City has no such class for generic trees. The lab uses distance from a street.</li>
<li><b>Apartments and multi-part houses.</b> Only houses the residential planner recognises are decorated. Balcony lights on larger buildings are a separate piece of work.</li>
<li><b>Memory follows the camera.</b> House strings are rebuilt with each near tile, so they count against the phone heap. A1 is small; icicles and C9 are not.</li>
<li><b>When it appears</b> (say late November to January 6) is a decision still to make.</li></ul></section>
<section id="gl"><h2>A real landmark candidate: Atlanta Botanical Garden, “Garden Lights, Holiday Nights” (not modelled)</h2>
<ul>
<li><b>Dates:</b> November 14, 2026 to January 10, 2027, nightly. Sources: <a href="https://atlantabg.org/series/garden-lights-holiday-nights/">the Garden’s event page</a> and <a href="https://atlantabg.org/plan-your-visit/atlanta-garden-calendar/garden-lights-holiday-nights/">visit page</a>, which says it now runs until midnight with last entry at 11 p.m.</li>
<li><b>What is lit:</b> millions of LEDs; expanded displays along the Flower Walk; the “Nature’s Wonders” curtain of light and sound; an illuminated dragon sculpture in the Skyline Garden; a cone tree by the Great Lawn (the visit page). <a href="https://www.atlantanewsfirst.com/2026/11/12/atlanta-botanical-gardens-garden-lights-holiday-nights-begins-this-weekend/">Atlanta News First</a> adds: over 2 million bulbs, more than 150 trees and shrubs, a curtain of nearly 266,000 bulbs, 5 p.m. to midnight, and the returning Ice Goddess.</li>
<li><b>Night photos viewed</b> (embedded in the <a href="https://365atl.com/guide-to-visiting-garden-lights-holiday-nights-at-the-atlanta-botanical-garden/">365 ATL guide</a>; file names suggest December 2020, an earlier season): <a href="https://365atl.com/wp-content/uploads/2025/11/20201208_210309-2048x1536.jpg">a lit rabbit-and-top-hat sculpture on a round pool, warm strings on the railings, Midtown towers behind</a>; <a href="https://365atl.com/wp-content/uploads/2025/11/20201208_213504-1152x2048.jpg">a walk-through tunnel of coloured light arches</a>.</li>
<li><b>Night, on Wikimedia Commons</b> (December 2014, an earlier season): <a href="https://commons.wikimedia.org/wiki/File:Jewel_Tone_Forest_-_Atlanta_Botanical_Garden_(93316555).jpg">whole bare trees and shrubs wrapped branch by branch in cyan, green and purple</a>; <a href="https://commons.wikimedia.org/wiki/File:Complements_To_The_City_(93316561).jpeg">glowing purple globes and cones on a lawn, warm strings along a pergola, lit Midtown towers behind</a>; <a href="https://commons.wikimedia.org/wiki/File:Garland_At_The_Garden_(93316573).jpeg">warm-white strings in pine garland</a>; <a href="https://commons.wikimedia.org/wiki/File:Polar_Express_At_Terminus_(93316563).jpeg">the model-train display under the lights</a>; <a href="https://commons.wikimedia.org/wiki/File:Nightlite_Nightlife_(93316565).jpeg">artificial trees with lit blossoms</a>.</li><li><b>On our map:</b> the Garden is a mapped area beside Piedmont Park. City has no light-show geometry for it.</li><li><b>Day:</b> no daytime photo of the installations was found, so how they look unlit is a gap. Ticketed entry to the show is in the evening.</li></ul></section>
</main></html>'''
(out / 'index.html').write_text(doc)
print('wrote', out / 'index.html', len(stats), 'stat rows, bytes/vertex', bpv)
