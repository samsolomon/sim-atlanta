# Tile spike 0b, part one: the re-cut (every tile in view at level 0) against the live release 35
# bundle, masked to today's footprint, with two floors: release 35 against itself (a repeat load) and
# this branch without tiles against release 35 (code and data drift).
# python part1.py <dir> <out>   where <dir> has r35/, r35b/, control/, tiles/ from opener.mjs
import os, sys, json
import numpy as np
from PIL import Image, ImageDraw

FOOT = (-1000, 1800, -6500, 1100)  # today's board, flag off: x0, x1, z0, z1 (scene metres); its ground ends at z 1100 (spike/coverage.ts)
THR = 24

def mask_for(cam, w, h):
    mw = np.array(cam['mw']).reshape(4, 4).T; pinv = np.array(cam['pinv']).reshape(4, 4).T
    sx = cam['w'] / w
    ys, xs = np.mgrid[0:h, 0:w]
    nx = (xs + 0.5) * sx / cam['w'] * 2 - 1; ny = 1 - (ys + 0.5) * sx / cam['h'] * 2
    pts = np.stack([nx, ny, np.full_like(nx, 0.5), np.ones_like(nx)], -1) @ pinv.T
    pts = pts[..., :3] / pts[..., 3:4]
    origin = mw[:3, 3]
    d = pts @ mw[:3, :3].T  # camera-space point → world direction (rotation only)
    t = -origin[1] / np.where(np.abs(d[..., 1]) < 1e-9, -1e-9, d[..., 1])
    gx = origin[0] + t * d[..., 0]; gz = origin[2] + t * d[..., 2]
    return (t > 0) & (gx >= FOOT[0]) & (gx <= FOOT[1]) & (gz >= FOOT[2]) & (gz <= FOOT[3])

def load(p):
    return np.asarray(Image.open(p).convert('RGB')).astype(np.int16) if os.path.exists(p) else None

def main(src, out):
  os.makedirs(out, exist_ok=True)
  rows = []
  for name in sorted(os.listdir(os.path.join(src, 'tiles'))):
      if not name.endswith('.png'): continue
      key = name.replace('-tiles.png', '').replace('-base.png', '')
      base = name.replace('-tiles.png', '-base.png')
      T = load(os.path.join(src, 'tiles', name))
      R = load(os.path.join(src, 'r35', base)); R2 = load(os.path.join(src, 'r35b', base)); C = load(os.path.join(src, 'control', base))
      if T is None or R is None: continue
      camp = os.path.join(src, 'tiles', name.replace('.png', '.cam.json'))
      h, w = T.shape[:2]
      m = mask_for(json.load(open(camp)), w, h) if os.path.exists(camp) else np.ones((h, w), bool)
      for d in ('tiles', 'r35'):
          uip = os.path.join(src, d, (name if d == 'tiles' else base).replace('.png', '.ui.json'))
          if os.path.exists(uip):
              cw = json.load(open(camp))['w'] if os.path.exists(camp) else w
              k = w / cw
              for x0, y0, x1, y1 in json.load(open(uip)): m[max(0, int(y0 * k)):int(y1 * k) + 1, max(0, int(x0 * k)):int(x1 * k) + 1] = False
      def share(A, B):
          if A is None or B is None: return None
          big = (np.abs(A - B).max(-1) > THR) & m
          return big.sum() / max(1, m.sum())
      r = dict(key=key, mask=m.mean(), tiles=share(T, R), control=share(C, R), repeat=share(R2, R), tiles_vs_control=share(T, C))
      rows.append(r)
      W = 640; H = int(h * W / w)
      diff = np.clip(np.abs(T - R).max(-1) * 4, 0, 255).astype(np.uint8)
      heat = np.stack([diff] * 3, -1); heat[~m] = (heat[~m] * 0.25).astype(np.uint8)
      comp = Image.new('RGB', (W * 3, H + 28), 'white')
      for i, im in enumerate((R, T, heat)):
          comp.paste(Image.fromarray(im.astype(np.uint8)).resize((W, H)), (i * W, 28))
      dr = ImageDraw.Draw(comp)
      f = lambda v: '-' if v is None else f'{v:.1%}'
      caps = ('RELEASE 35 (live bundle)', 'TILES, all level 0 (re-cut)', f'DIFF x4 in footprint: {f(r["tiles"])}  (repeat {f(r["repeat"])}, branch w/o tiles {f(r["control"])})')
      for i, cap in enumerate(caps): dr.text((i * W + 8, 8), f'{key}  {cap}', fill='black')
      comp.save(os.path.join(out, key + '.jpg'), quality=82)
  print('key\tfootprint share\ttiles vs r35\tbranch w/o tiles vs r35\tr35 repeat\ttiles vs branch w/o tiles')
  for r in rows:
      f = lambda v: '-' if v is None else f'{v:.1%}'
      print(f"{r['key']}\t{r['mask']:.0%}\t{f(r['tiles'])}\t{f(r['control'])}\t{f(r['repeat'])}\t{f(r['tiles_vs_control'])}")

if __name__ == '__main__':
  main(sys.argv[1], sys.argv[2])
