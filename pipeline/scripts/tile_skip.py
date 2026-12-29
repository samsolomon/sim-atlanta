"""Generic strip shells that a modelled landmark replaces. City draws the model only with the strip on."""
import json
from pathlib import Path

LIST = Path(__file__).with_name('tile_strip_skip.json')


def skipped(path=LIST):
    """Overture building id -> the landmark that replaces it."""
    out = {}
    for name, ids in json.loads(path.read_bytes()).items():
        for i in ids:
            if i in out:
                raise ValueError('Shell listed twice '+i)
            out[i] = name
    return out


def require_all(listed, seen):
    """A listed shell that the bake never met is a stale id, and its double would ship."""
    missing = sorted(set(listed) - set(seen))
    if missing:
        raise ValueError('Listed shells not in the strip: '+', '.join(missing))
