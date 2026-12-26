"""sheet.py OUT.jpg BEFORE_DIR AFTER_DIR WIDTH QUALITY "name|caption" ... : captioned BEFORE | AFTER rows. Needs Pillow."""
import sys
from PIL import Image, ImageDraw, ImageFont
out, before, after, width, quality = sys.argv[1:6]
W, rows = int(width), [a.split("|") for a in sys.argv[6:]]
font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 20)
H, cap = round(W * 630 / 1200), 30
sheet = Image.new("RGB", (2 * W + 6, len(rows) * (H + cap) - 0), "white"); draw = ImageDraw.Draw(sheet)
for i, (name, caption) in enumerate(rows):
    for j, (d, side) in enumerate(((before, "BEFORE"), (after, "AFTER"))):
        x, y = j * (W + 6), i * (H + cap)
        draw.text((x + 8, y + 4), f"{side}  {caption}", fill="black", font=font)
        sheet.paste(Image.open(f"{d}/{name}.png").convert("RGB").resize((W, H), Image.LANCZOS), (x, y + cap))
sheet.save(out, quality=int(quality), optimize=True, progressive=True)
