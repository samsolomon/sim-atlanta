"""Reproduce the corridor RGB test from the original PNG files and write the review set."""
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont
import numpy as np

root, out = map(Path, sys.argv[1:])
out.mkdir(parents=True, exist_ok=True)
labels = ["Cherokee", "East", "Back", "Houses", "BofA", "Ansley", "Centennial",
          "Brookwood", "South", "Gulch", "Towers", "Board"]
arms = ["current", "equal", "candidate"]


def score(a, b):
    x, y = a.size
    crop = (int(.12*x), int(.25*y), int(.88*x), int(.9*y))
    a, b = [np.asarray(im.crop(crop), dtype=np.int16) for im in (a,b)]
    return 100*np.mean(np.abs(a-b).max(axis=2)>24)


def photo(arm, name, suffix=""):
    return Image.open(root/f"{tier}-{time}-{arm}-{name.lower()}{suffix}.png").convert("RGB")


rows = ["View | Tier | Clock | Repeat | L0 vs current | Candidate vs current | Candidate vs L0",
        "---|---|---|---:|---:|---:|---:"]
for number, name in enumerate(labels):
    sheet = Image.new("RGB", (2880, 4*664), "#101820")
    draw = ImageDraw.Draw(sheet)
    for row, (tier,time) in enumerate([("high","day"),("high","night"),("low","day"),("low","night")]):
        current, equal, candidate = [photo(arm,name) for arm in arms]
        results = [score(current,photo("current",name,"-repeat")),score(current,equal),
                   score(current,candidate),score(equal,candidate)]
        rows.append(" | ".join([name, tier, time]+[f"{n:.4f}%"+(" *" if n>4 else "") for n in results]))
        for column,(title,im) in enumerate(zip(["Current","L0 hot","Compact"],[current,equal,candidate])):
            left,top = 960*column,664*row
            draw.text((left+18,top+16),f"{name}   /   {tier.title()}   /   {time.title()}    ·    {title}",font_size=28,fill="white")
            sheet.paste(im.resize((960,600),Image.Resampling.LANCZOS),(left,top+64))
    sheet.save(out/f"{number+1:02}-{name.lower()}.jpg", quality=92, subsampling=0)
(out/"scores.md").write_text("\n".join(rows)+"\n")
