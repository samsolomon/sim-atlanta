"""Study only (#1280): captioned sheet. sheet.py OUT.jpg COLS "title" file=caption ..."""
import sys
from PIL import Image, ImageDraw, ImageFont
out, cols, title, *items = sys.argv[1:]; cols = int(cols)
F = lambda n: ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", n)
ims = [(Image.open(f).convert("RGB"), c) for f, c in (i.split("=", 1) for i in items)]
w, h = ims[0][0].size; bar, top, gap = 46, 60, 6; rows = -(-len(ims) // cols)
im = Image.new("RGB", (cols * w + (cols - 1) * gap, top + rows * (h + bar)), "white"); d = ImageDraw.Draw(im)
d.text((14, 12), title, font=F(32), fill="#111")
for i, (a, c) in enumerate(ims):
    x, y = i % cols * (w + gap), top + i // cols * (h + bar)
    d.text((x + 14, y + 8), c, font=F(25), fill="#222"); im.paste(a, (x, y + bar))
im.save(out, quality=90); print(out, im.size)
