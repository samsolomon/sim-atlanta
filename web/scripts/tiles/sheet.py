"""Reproduce the corridor RGB test from the original PNG files and write the review set."""
from pathlib import Path
import sys
import json
from PIL import Image, ImageDraw
import numpy as np

root, out = map(Path, sys.argv[1:])
out.mkdir(parents=True, exist_ok=True)
labels = ["Cherokee", "East", "Back", "Houses", "BofA", "Ansley", "Centennial",
          "Brookwood", "South", "Gulch", "Towers", "Board", "Residential"]
arms = ["current", "equal", "candidate"]


def score(a, b):
    x, y = a.size
    crop = (int(.12*x), int(.25*y), int(.88*x), int(.9*y))
    a, b = [np.asarray(im.crop(crop), dtype=np.int16) for im in (a,b)]
    return 100*np.mean(np.abs(a-b).max(axis=2)>24)


def photo(arm, name, suffix=""):
    return Image.open(root/f"{tier}-{time}-{arm}-{name.lower()}{suffix}.png").convert("RGB")


draws = ["", "## Renderer counters", "",
         "Each triple gives current, hot and compact in that order. These are single-frame counts.", "",
         "View | Tier | Clock | Draws | Triangles | Programs", "---|---|---|---:|---:|---:"]
rows = ["# Matched comparison scores", "",
        "At 1440 × 900, count a pixel when its largest absolute RGB channel change exceeds 24. "
        "Use x 12–88% and y 25–90%. A star marks changes over 4% for visual review. "
        "Repeat uses a second capture of the current view 400 ms later.", "",
        "View | Tier | Clock | Repeat | L0 vs current | Candidate vs current | Candidate vs L0",
        "---|---|---|---:|---:|---:|---:"]
for number, name in enumerate(labels):
    sheet = Image.new("RGB", (2880, 4*664), "#101820")
    draw = ImageDraw.Draw(sheet)
    for row, (tier,time) in enumerate([("high","day"),("high","night"),("low","day"),("low","night")]):
        current, equal, candidate = [photo(arm,name) for arm in arms]
        states = [json.loads((root/f"{tier}-{time}-{arm}-{name.lower()}.json").read_text()) for arm in arms]
        if np.ptp([state["camera"] for state in states],axis=0).max() > .05:
            raise ValueError(f"Unmatched camera {tier} {time} {name}")
        draws.append(" | ".join([name, tier, time] + [" / ".join(str(s[field]) for s in states)
                                                 for field in ("calls", "triangles", "programs")]))
        results = [score(current,photo("current",name,"-repeat")),score(current,equal),
                   score(current,candidate),score(equal,candidate)]
        rows.append(" | ".join([name, tier, time]+[f"{n:.4f}%"+(" *" if n>4 else "") for n in results]))
        for column,(title,im) in enumerate(zip(["Current","L0 hot","Compact"],[current,equal,candidate])):
            left,top = 960*column,664*row
            draw.text((left+18,top+16),f"{dict(Houses='East pool', Residential='East houses').get(name,name)}   /   {tier.title()}   /   {time.title()}    ·    {title}",font_size=28,fill="white")
            sheet.paste(im.resize((960,600),Image.Resampling.LANCZOS),(left,top+64))
    sheet.save(out/f"{number+1:02}-{name.lower()}.jpg", quality=92, subsampling=0)
rows.extend(["", "## First visit versus return to Cherokee", "",
             "Tier | Clock | Current | L0 hot | Compact", "---|---|---:|---:|---:"])
for tier in ["high","low"]:
    for time in ["day","night"]:
        delta = [score(photo(arm,"cherokee"),photo(arm,"back")) for arm in arms]
        rows.append(" | ".join([tier,time]+[f"{n:.4f}%" + (" *" if n>4 else "") for n in delta]))
(out/"scores.md").write_text("\n".join(rows+draws)+"\n")
