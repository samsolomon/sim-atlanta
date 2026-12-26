"""Study only (#1280): histograms.py DATA_DIR OUT.png"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
D = Path(sys.argv[1]); S = json.loads((D / "summary.json").read_text())
F = lambda n: ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", n)
W, HH = 1800, 1330; im = Image.new("RGB", (W, HH), "#fafaf7"); d = ImageDraw.Draw(im)
d.text((40, 24), "Trees are drawn about a quarter shorter in January than in June", font=F(34), fill="#111")
d.text((40, 68), "Deciduous trees in frame at the share cameras, High. Bars are share of trees per 2 m of height; the line marks the median.", font=F(20), fill="#444")
series = [("h", "Mapped height", "#6b7280"), ("leafTop", "Drawn top, June", "#3f8f4e"), ("veilTop", "Drawn top, 4 January", "#b4532a"), ("base", "Clear trunk, 4 January", "#7b4fa3")]
for c, view in enumerate(("sherwood", "ansley", "loring")):
    ts = [t for t in S["high-" + view] if t["h"] and t["leafTop"]]; x0 = 60 + c * 585
    d.text((x0, 112), {"sherwood": "Sherwood Forest", "ansley": "Ansley Park", "loring": "Loring Heights"}[view] + f"  ({len(ts)} trees)", font=F(24), fill="#111")
    for r, (k, label, col) in enumerate(series):
        y0 = 340 + r * 215; v = sorted(t[k] for t in ts); bins = [0] * 20
        for a in v: bins[min(19, int(a // 2))] += 1
        for i, b in enumerate(bins): d.rectangle([x0 + i * 26, y0 - min(130, b / len(v) * 260), x0 + i * 26 + 23, y0], fill=col)
        d.line([x0, y0, x0 + 520, y0], fill="#999"); med = v[len(v) // 2]; X = x0 + med / 2 * 26
        d.line([X, y0 - 135, X, y0], fill="#111", width=2)
        d.text((x0, y0 - 172), f"{label}: median {med:.1f} m, 90th pct {v[int(.9*(len(v)-1))]:.1f} m", font=F(18), fill="#222")
        for m in range(0, 41, 10): d.text((x0 + m / 2 * 26, y0 + 4), f"{m} m", font=F(14), fill="#666")
y0 = 1290
d.text((40, 1030), "Raw 1 m canopy height map around each camera (580 m square), share of canopy cells per metre: the source itself stops at 26 to 27 m", font=F(20), fill="#222")
for c, view in enumerate(("sherwood", "ansley", "loring")):
    h = json.loads((D / f"chm-{view}.json").read_text())["hist"]; n = sum(h); x0 = 60 + c * 585
    for i, b in enumerate(h[:40]): d.rectangle([x0 + i * 13, y0 - b / n * 1700, x0 + i * 13 + 11, y0], fill="#4a6fa5")
    d.line([x0, y0, x0 + 520, y0], fill="#999")
    for m in range(0, 40, 10): d.text((x0 + m * 13, y0 + 4), f"{m} m", font=F(14), fill="#666")
im.save(sys.argv[2]); print(im.size)
