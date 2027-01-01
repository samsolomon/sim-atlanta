from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont

report, output = map(Path, sys.argv[1:])
angles = (70, 78, 85, 88)
places = (
    ("downtown", "Downtown · Centennial Olympic Park"),
    ("midtown", "Midtown"),
    ("buckhead", "Buckhead · Red Line cut"),
)
width, height = 480, 300
gap, caption, header = 16, 34, 88
font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 18)
title = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 36)
sheet = Image.new("RGB", (5 * gap + 4 * width, header + 6 * (height + caption + gap)), "#162028")
draw = ImageDraw.Draw(sheet)
draw.text((gap, 12), "City viewing angle comparison", fill="white", font=title)
draw.text((gap, 55), "Clear daylight · 400 m orbit · tilt measured from vertical", fill="white", font=font)

for place_index, (place, label) in enumerate(places):
    for tier_index, tier in enumerate(("high", "low")):
        row = 2 * place_index + tier_index
        for col, angle in enumerate(angles):
            x = gap + col * (width + gap)
            y = header + row * (height + caption + gap)
            draw.text((x, y), f"{label} · {tier.title()} · {angle}°", fill="white", font=font)
            with Image.open(report / "stills" / f"{place}-{tier}" / f"{angle}.jpg") as shot:
                assert shot.size == (1200, 750), shot.size
                sheet.paste(shot.resize((width, height), Image.Resampling.LANCZOS), (x, y + caption))

for quality in (82, 75, 68):
    sheet.save(output, "WEBP", quality=quality, method=4)
    if output.stat().st_size < 500_000:
        break
else:
    raise ValueError(f"Composite exceeds 500 KB: {output.stat().st_size} bytes")
