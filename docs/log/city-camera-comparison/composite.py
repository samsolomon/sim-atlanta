from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont

report = Path(sys.argv[1])
angles = [70, 78, 85, 88]
distances = [150, 400]
places = {
    "centennial": "Centennial Olympic Park",
    "five-points": "Five Points",
    "midtown": "Midtown",
    "brookwood": "Brookwood tracks",
}
variants = {"high-day": "High · Day", "high-night": "High · Night", "low-day": "Low · Day"}
font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 30)
title_font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 42)

for place, title in places.items():
    for variant, lighting in variants.items():
        name = f"{place}-{variant}"
        folder = report / "stills" / name
        if not (folder / "poses.json").exists():
            continue
        width, height = 1200, 750
        gap, caption, header = 20, 44, 82
        sheet = Image.new("RGB", (3 * gap + 2 * width, header + 4 * (height + caption + gap)), "#162028")
        draw = ImageDraw.Draw(sheet)
        draw.text((gap, 19), f"{title}  ·  {lighting}", fill="white", font=title_font)
        for row, angle in enumerate(angles):
            for col, distance in enumerate(distances):
                x = gap + col * (width + gap)
                y = header + row * (height + caption + gap)
                draw.text((x, y), f"{angle}° from vertical  ·  {distance} m orbit", fill="white", font=font)
                with Image.open(folder / f"{angle}-{distance}.jpg") as shot:
                    assert shot.size == (width, height), shot.size
                    sheet.paste(shot, (x, y + caption))
        sheet.save(report / f"{name}.jpg", quality=91, optimize=True)
