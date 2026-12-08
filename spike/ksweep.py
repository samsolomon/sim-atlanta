# Tile spike 0b, part two: each K's stills against part one's all-level-0 tiles, masked to today's
# footprint (UI boxes out), with the floor from a repeat load of the all-level-0 config.
# python ksweep.py <root with tiles/, tilesb/, K*/> <out>
import os, sys, json, re
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from part1 import mask_for  # noqa: E402  (part1.py guards its main below)

root, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
THR = 24
def load(p): return np.asarray(Image.open(p).convert('RGB')).astype(np.int16) if os.path.exists(p) else None
def mask(d, name, w, h):
    camp = os.path.join(d, name.replace('.png', '.cam.json'))
    m = mask_for(json.load(open(camp)), w, h) if os.path.exists(camp) else np.ones((h, w), bool)
    uip = os.path.join(d, name.replace('.png', '.ui.json'))
    if os.path.exists(uip) and os.path.exists(camp):
        k = w / json.load(open(camp))['w']
        for x0, y0, x1, y1 in json.load(open(uip)): m[max(0, int(y0 * k)):int(y1 * k) + 1, max(0, int(x0 * k)):int(x1 * k) + 1] = False
    return m
def tsv(d):
    r = {}
    p = os.path.join(d, 'opener.tsv')
    if os.path.exists(p):
        for line in open(p):
            f = line.rstrip('\n').split('\t')
            try: r[f[0]] = json.loads(f[2])
            except Exception: pass
    return r
ref = os.path.join(root, 'tiles')
floors = {}
for name in sorted(os.listdir(ref)):
    if not name.endswith('.png'): continue
    A, B = load(os.path.join(ref, name)), load(os.path.join(root, 'tilesb', name))
    if A is None: continue
    h, w = A.shape[:2]; m = mask(ref, name, w, h)
    floors[name] = ((np.abs(A - B).max(-1) > THR) & m).sum() / max(1, m.sum()) if B is not None else None
ks = sorted([d for d in os.listdir(root) if re.fullmatch(r'K[\d.]+', d)], key=lambda d: float(d[1:]))
print('shot\tK\tvs all-L0\tfloor\tdrawn by level\tselected MB\tdraws (renderer)\ttris (renderer)')
for name in sorted(floors):
    A = load(os.path.join(ref, name)); h, w = A.shape[:2]; m = mask(ref, name, w, h)
    for k in ks:
        B = load(os.path.join(root, k, name))
        if B is None: continue
        s = ((np.abs(A - B).max(-1) > THR) & m).sum() / max(1, m.sum())
        st = tsv(os.path.join(root, k)).get(name, {})
        sp = st.get('spike') or {}; rr = st.get('r') or {}
        fl = floors[name]
        print(f"{name.replace('-tiles.png', '')}\t{k[1:]}\t{s:.1%}\t{'-' if fl is None else f'{fl:.1%}'}\t{sp.get('drawnByLevel')}\t{(sp.get('selectedCost') or {}).get('MB')}\t{rr.get('calls')}\t{rr.get('tris')}")
        W = 480; H = int(h * W / w)
        diff = np.clip(np.abs(A - B).max(-1) * 4, 0, 255).astype(np.uint8); heat = np.stack([diff] * 3, -1); heat[~m] //= 4
        comp = Image.new('RGB', (W * 3, H + 24), 'white')
        for i, im in enumerate((A, B, heat)): comp.paste(Image.fromarray(im.astype(np.uint8)).resize((W, H)), (i * W, 24))
        dr = ImageDraw.Draw(comp)
        for i, cap in enumerate(('ALL LEVEL 0', f'K = {k[1:]}', f'DIFF x4 in footprint {s:.1%} (floor {"-" if fl is None else f"{fl:.1%}"})')): dr.text((i * W + 6, 6), f"{name.replace('-tiles.png', '')}  {cap}", fill='black')
        comp.save(os.path.join(out, f"{name.replace('-tiles.png', '')}-K{k[1:]}.jpg"), quality=80)
