"""Content-addressed staging outside web/public. Run with --tiles OUTPUT --site DIST."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

from tile_surface import SCENE, sources, surface, paint, routes, deck_packets
from tile_world import coverage, window

LIMIT = 25 * 1024**2


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def put(dest, data):
    key = digest(data)
    path = dest / key
    if len(data) > LIMIT:
        raise ValueError(f"Oversize asset {key}")
    if path.exists():
        if path.read_bytes() != data:
            raise ValueError(f"Corrupt immutable asset {key}")
    else:
        path.write_bytes(data)
    return key


def union(*roots):
    """Actual mounted paths. Distinct paths with identical bytes count separately."""
    files = {}
    for root in roots:
        if not root.is_dir():
            raise ValueError(f"Missing stage {root}")
        for path in root.rglob("*"):
            if path.is_symlink():
                raise ValueError(f"Symlink in stage {path}")
            if path.is_file():
                relative = path.relative_to(root)
                size = path.stat().st_size
                if size > LIMIT:
                    raise ValueError(f"Oversize asset {relative}")
                if relative in files and files[relative].read_bytes() != path.read_bytes():
                    raise ValueError(f"Stage collision {relative}")
                files[relative] = path
                if len(files) >= 17000:
                    raise ValueError("17000 file stop (20000 host limit)")
    return len(files), sum(path.stat().st_size for path in files.values())


def children(key, keys):
    level, i, j = map(int, key.split("/"))
    return [k for x in range(i*2, i*2+2) for z in range(j*2, j*2+2)
            if (k := f"{level-1}/{x}/{z}") in keys]


def bounds(boxes):
    return [f(values) for f, values in zip((min, min, max, max), zip(*boxes))]


def validate(dest, release):
    data = (dest / release).read_bytes()
    if digest(data) != release:
        raise ValueError("Index hash mismatch")
    index = json.loads(data)
    nodes = index["nodes"]
    mask = dict(coverage())
    if index["schema"] != 1 or set(nodes) != set(mask):
        raise ValueError("Bad schema or coverage")
    for key, box in mask.items():
        node = nodes[key]
        if node["coverage"] != list(box) or node["children"] != children(key, mask):
            raise ValueError(f"Bad references {key}")
        if not node["children"]:
            sha = node["sha256"]
            if len(sha) != 64 or any(c not in '0123456789abcdef' for c in sha):
                raise ValueError("Invalid digest")
            blob = (dest / sha).read_bytes()
            if digest(blob) != sha or len(blob) != node["bytes"] or len(gzip.decompress(blob)) != node["decoded"]:
                raise ValueError(f"Corrupt packet {key}")


def stage(root):
    dest = root / "tiles"
    dest.mkdir(parents=True, exist_ok=True)
    land, roads, rail, objects = sources()
    image = paint(land, roads)
    grid, normals = surface(image)
    axes = routes(grid, roads, rail)
    decks = deck_packets(axes)
    nodes = {}
    mask = dict(coverage())
    for key, box in mask.items():
        refs = children(key, mask)
        node = nodes[key] = dict(coverage=box, children=refs, tier="both", errorM=0)
        if refs:
            node["bounds"] = bounds([nodes[k]["bounds"] for k in refs])
            for field in ("bytes", "decoded", "triangles"):
                node[field] = sum(nodes[k][field] for k in refs)
            continue
        x, z, right, bottom = box
        region = window(box)
        colors = image.crop((x+1000, z+6500, right+1001, bottom+6501))
        # Grid diagonal NW-SE. Inclusive edges permit standalone neighbourhood sampling.
        raw = (grid[region].tobytes() + normals[region].tobytes() + colors.tobytes()
               + canonical(dict(objects=objects[key], axes=axes[key], decks=decks[key])))
        blob = gzip.compress(raw, compresslevel=4, mtime=0)
        node.update(bounds=bounds([box] + [o[-1] for o in objects[key]]),
                    sha256=put(dest, blob), bytes=len(blob), decoded=len(raw),
                    triangles=(right-x)*(bottom-z)*2//25 + len(decks[key]))
    release = put(dest, canonical(dict(schema=1, nodes=nodes)))
    validate(dest, release)
    return release


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tiles", type=Path, required=True)
    parser.add_argument("--site", type=Path)
    parser.add_argument("--rollback", type=Path)
    args = parser.parse_args()
    if args.tiles.resolve().is_relative_to(SCENE.parents[1].resolve()):
        parser.error("Choose an output outside web/public")
    release = stage(args.tiles)
    print("Tile index", args.tiles / "tiles" / release)
    if args.site:
        roots = [args.site, args.tiles] + ([args.rollback] if args.rollback else [])
        print("Staged files and bytes", union(*roots))
