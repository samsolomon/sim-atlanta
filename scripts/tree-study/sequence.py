"""Study only (#1280): sequence.py STILLS OUT : today and round 2 every five days, one camera."""
import sys, datetime
from PIL import Image, ImageDraw, ImageFont
T, O = sys.argv[1:]; F = lambda n: ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", n)
for v, P in (("sherwood", "Sherwood Forest"), ("ansley", "Ansley Park")):
    for s, d0 in (("fall", 308), ("spring", 61)):
        w, h = 600, 420; im = Image.new("RGB", (6 * w + 30, 70 + 4 * (h + 34) + 50), "white"); d = ImageDraw.Draw(im)
        d.text((12, 14), f"{P}, High, 150 m, every five days. Trees only: light and ground are held at one date. Top two rows: today. Bottom two rows: round 2, strength 1", font=F(32), fill="#111")
        for b, var in enumerate(("a", "n1")):
            for i, day in enumerate(range(d0, d0 + 60, 5)):
                a = Image.open(f"{T}/{v}-{s}-high-{var}-{day:03d}.png").convert("RGB").crop((300, 0, 1200, 630)).resize((w, h))
                x, y, dt = i % 6 * (w + 6), 70 + (b * 2 + i // 6) * (h + 34) + b * 40, datetime.date(2027, 1, 1) + datetime.timedelta(day - 1)
                d.text((x + 8, y + 5), ("TODAY " if var == "a" else "ROUND 2 ") + f"{dt.day} {dt:%B}", font=F(22), fill="#222"); im.paste(a, (x, y + 34))
        im.save(f"{O}/sequence-{v}-{s}.jpg", quality=88)
