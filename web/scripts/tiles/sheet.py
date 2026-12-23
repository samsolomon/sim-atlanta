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
board_rows = []
night = Image.new("RGB", (2880, 2*664), "#101820")
captions = ImageDraw.Draw(night)
for number, name in enumerate(labels):
    sheet = Image.new("RGB", (2880, 4*664), "#101820")
    draw = ImageDraw.Draw(sheet)
    for row, (tier,time) in enumerate([("high","day"),("high","night"),("low","day"),("low","night")]):
        current, equal, candidate = [photo(arm,name) for arm in arms]
        states = [json.loads((root/f"{tier}-{time}-{arm}-{name.lower()}.json").read_text()) for arm in arms]
        if np.ptp([state["camera"] for state in states],axis=0).max() > .05:
            raise ValueError(f"Unmatched camera {tier} {time} {name}")
        if name == "Board":
            for arm, state in zip(arms, states):
                far = [int(k.split("-s")[1]) for k in state["far"]]
                if far != [5,6,7,10,11] or "summerhill-north" in state["areas"] or any(
                        k.startswith("east-") for k in state["areas"]):
                    raise ValueError(f"Recheck white coverage for {tier} {time} {arm}")
                board_rows.append(" | ".join([tier, time, arm, str(len(state["areas"])), ", ".join(map(str,far))]))
        draws.append(" | ".join([name, tier, time] + [" / ".join(str(s[field]) for s in states)
                                                 for field in ("calls", "triangles", "programs")]))
        results = [score(current,photo("current",name,"-repeat")),score(current,equal),
                   score(current,candidate),score(equal,candidate)]
        rows.append(" | ".join([name, tier, time]+[f"{n:.4f}%"+(" *" if n>4 else "") for n in results]))
        for column,(title,im) in enumerate(zip(["Current","Equal L0 (hot)","Candidate (compact)"],[current,equal,candidate])):
            left,top = 960*column,664*row
            draw.text((left+18,top+16),f"{dict(Houses='East pool', Residential='East houses').get(name,name)}   /   {tier.title()}   /   {time.title()}    ·    {title}",font_size=28,fill="white")
            if name == "Cherokee" and time == "night":
                y=664*(row//2)
                captions.text((left+18,y+16), f"Cherokee   /   {tier.title()}   /   Night 1:1    ·    {title}",
                              font_size=28, fill="white")
                night.paste(im.crop((240,225,1200,825)), (left,y+64))
            sheet.paste(im.resize((960,600),Image.Resampling.LANCZOS),(left,top+64))
    sheet.save(out/f"{number+1:02}-{name.lower()}.jpg", quality=92, subsampling=0)
night.save(out/"14-night.jpg", quality=95, subsampling=0)
# Fixed image-space discs sit inside the same six crowns before and after
# crossing the join. Equal weight per crown keeps large trees from dominating.
crowns = [(925,458,13), (1016,437,10), (975,501,20),
          (1037,543,20), (962,665,8), (1090,648,14)]


def crown_luma(im):
    a = np.asarray(im, dtype=float)
    y, x = np.ogrid[:im.height, :im.width]
    return np.mean([a[(x-u)**2+(y-v)**2 <= r*r].mean(axis=0) @ [.2126,.7152,.0722]
                    for u,v,r in crowns])


rows.extend(["", "## Cherokee crown luma", "",
    "At 22:20 Eastern on November 20, the first visit shows far S11. The return to the "
    "same camera shows mounted S11. Each figure averages six crown interiors, with equal "
    "weight per crown. Use display luma Y′ = 0.2126 R + 0.7152 G + 0.0722 B on 0–255 PNG "
    "channels before JPEG compression. The previous compact far sample was 0.05 on both tiers. "
    "The adjustment preserves the far palette. Near-row species can differ.", "",
    "Disc centres and radii in pixels (x, y, r) " + ", ".join(map(str, crowns)) + ".", "",
    "Tier | Hot far | Hot near | Compact far | Compact near",
    "---|---:|---:|---:|---:"])
time = "night"
for tier in ["high", "low"]:
    values = []
    for arm in ["equal", "candidate"]:
        pair = [json.loads((root/f"{tier}-{time}-{arm}-{name}.json").read_text())
                for name in ("cherokee", "back")]
        if ("east-s11" not in pair[0]["far"] or "east-s11" not in pair[1]["areas"]
                or np.ptp([s["camera"] for s in pair],axis=0).max() > .05):
            raise ValueError(f"Unmatched S11 crowns for {tier} {arm}")
        values.extend(f"{crown_luma(photo(arm, name)):.2f}" for name in ("cherokee", "back"))
    rows.append(" | ".join([tier, *values]))

rows.extend(["", "## Ground textures and board coverage", "",
    "RGBA8 with mipmaps, using 4/3 of base storage. This counts only east far ground maps. "
    "The 1,700 × 8,000 m atlas stays resident. Two extra S10/S11 maps at 1.5 texels/m "
    "add 2,550 × (1,230 + 600) texels. Crown shading changes neither map.", "",
    "Tier | Current | Equal L0 and candidate before shading | After shading | Added over current",
    "---|---:|---:|---:|---:", "High | 17.3 MiB | 41.0 MiB | 41.0 MiB | +23.7 MiB",
    "Low | 4.3 MiB | 28.1 MiB | 28.1 MiB | +23.7 MiB", "",
    "The [full board](12-board.jpg) uses the same white placeholders in all three arms. "
    "No east near row or Summerhill North was mounted. The camera is past the 5 km "
    "fetch limit in `farRows`, so only previously held east rows show in colour. "
    "The full-board request in `square-mosaic.ts` excludes white-floor rows.", "",
    "White source | x metres | z metres | Intersected L0 columns × rows",
    "---|---|---|---", "S1–S4 | 1800…3500 | −6500…−3300 | 40–42 × 32–35",
    "S8–S9 | 1800…3500 | −1300…280 | 40–42 × 38–40",
    "Summerhill North | −1000…1800 | 1100…1500 | 37–40 × 41", "",
    "Ranges include partial leaves. A white row covers only its intersection with a leaf. "
    "Low can also use white far masses on mounted boards. The Low residential view is a "
    "mounted S9/S10 control with no far crowns visible. Use [cold Cherokee](01-cherokee.jpg) "
    "and the [night crop](14-night.jpg) to judge the trees.", "",
    "Tier | Clock | Arm | Mounted areas | Visible east far rows",
    "---|---|---|---:|---", *board_rows])
rows.extend(["", "## First visit versus return to Cherokee", "",
             "Tier | Clock | Current | L0 hot | Compact", "---|---|---:|---:|---:"])
for tier in ["high","low"]:
    for time in ["day","night"]:
        delta = [score(photo(arm,"cherokee"),photo(arm,"back")) for arm in arms]
        rows.append(" | ".join([tier,time]+[f"{n:.4f}%" + (" *" if n>4 else "") for n in delta]))
(out/"scores.md").write_text("\n".join(rows+draws)+"\n")
