"""Re-extract the building lists of every OSM board in the rectangle from its archived map.

Only `buildings` is rewritten; terrain, roads, ground cover and sources are left as
committed. A south or east row's height attribution and `inputs.json` are refreshed with them. Run after changing `king_memorial_context.extract_context`:

    .venv/bin/python pipeline/scripts/rebake_buildings.py [--check]

`--check` exits non-zero when any committed context would change.
"""
import gzip
import json
import sys
from pathlib import Path

from king_memorial_context import extract_context
from square_board import ROW_PARENTS, heights_note, record, row_buildings, source_path
from vignette import MIDTOWN_ROWS, ROOT

PROTO = Path(ROOT) / "pipeline/prototypes"
SQUARE = PROTO / "square-board"


def boards():
    for name in ["north-band", "north-corner", "south-band", "south-corner", *MIDTOWN_ROWS, *ROW_PARENTS]:
        station = dict(station_building="osm:way:265350477", named_deck=38978515) if name == "brookwood-station" else {}
        yield name, SQUARE / name / "context.json", source_path(name), station
    yield "sweet-auburn", PROTO / "sweet-auburn/context.json", PROTO / "sweet-auburn/source/osm-map.json.gz", {}
    yield "king-memorial", PROTO / "king-memorial/context.json", PROTO / "expanded-canopy/source/king-map.json.gz", dict(king=True)


def rebake(check=False):
    changed = []
    for name, path, source, kwargs in boards():
        text = path.read_text()
        context = json.loads(text)
        raw = gzip.decompress(source.read_bytes())
        context["buildings"], _, _ = extract_context(raw, context["bounds"], **kwargs)
        if name in ROW_PARENTS:
            context["buildings"], heights = row_buildings(name, context["buildings"])
            context["source"]["heights"] = heights_note(heights)
        out = json.dumps(context, separators=(",", ":")) + "\n"
        stale = out != text
        if stale and not check:
            path.write_text(out)
        if name in ROW_PARENTS:
            # The row's acceptance record holds the context's hash and height counts.
            inputs = path.with_name("inputs.json")
            if stale and check:
                pass
            elif (current := record(name, path.parent, raw, context, heights)) != inputs.read_text():
                stale = True
                if not check:
                    inputs.write_text(current)
        if stale:
            changed.append(name)
        print(name, len(context["buildings"]), "buildings", "changed" if stale else "unchanged")
    return changed


if __name__ == "__main__":
    check = "--check" in sys.argv
    changed = rebake(check)
    if check and changed:
        sys.exit(f"would change: {', '.join(changed)}")
