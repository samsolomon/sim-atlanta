"""Create captioned comparison sheets and count changed RGB pixels before JPEG encoding."""
from pathlib import Path
import argparse

from PIL import Image, ImageChops, ImageDraw, ImageFont


PANELS = [
    ("r72", "stock", "R72"),
    ("r73", "stock", "#1217"),
    ("r73", "sparse", "Half the bulbs"),
    ("r73", "range", "225 m camera range"),
    ("r73", "night", "Build only when lit"),
    ("r73", "merge", "Separate merged batch per tile"),
]


def make_sheet(source, destination, view, location=None):
    images = [
        Image.open(source / f"{rev}{'-' + location if location else ''}-{variant}-{view}.png").convert("RGB")
        for rev, variant, label in PANELS
    ]
    baseline = images[1]
    width, height = baseline.size
    for image, (_, _, label) in zip(images, PANELS):
        red, green, blue = ImageChops.difference(baseline, image).split()
        channel_max = ImageChops.lighter(ImageChops.lighter(red, green), blue)
        changed = width * height - channel_max.histogram()[0]
        print(f"{location or 'toe'} {view} {label}: {changed} changed RGB pixels vs #1217")
    columns = 3
    pad = 12
    label_height = 46
    header_height = 64
    sheet = Image.new("RGB", (pad + columns * (width + pad),
                              header_height + 2 * (height + label_height + pad)), "#191d27")
    draw = ImageDraw.Draw(sheet)
    title_font = ImageFont.load_default(size=26)
    label_font = ImageFont.load_default(size=20)
    form, phase = view.split("-")
    clock = "13:00" if phase == "day" else "22:00"
    title = "Ansley Park control" if location else "Toe camera"
    draw.text((pad, 16), f"{title}  ·  Low {form}  ·  14 Dec 2026, {clock} ET", font=title_font, fill="#ffffff")
    for i, (image, (_, _, label)) in enumerate(zip(images, PANELS)):
        column, row = i % columns, i // columns
        x = pad + column * (width + pad)
        y = header_height + row * (height + label_height + pad)
        draw.text((x + 4, y + 10), label, font=label_font, fill="#e7e9f0")
        sheet.paste(image, (x, y + label_height))
    name = f"{location or 'toe'}-{view}.jpg"
    sheet.save(destination / name, quality=92, subsampling=0, optimize=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("captures", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--ansley", action="store_true")
    args = parser.parse_args()
    args.destination.mkdir(parents=True, exist_ok=True)
    for phase in ("day", "night"):
        for form in ("phone", "desktop"):
            make_sheet(args.captures, args.destination, f"{form}-{phase}")
        if args.ansley:
            make_sheet(args.captures, args.destination, f"phone-{phase}", "ansley")
