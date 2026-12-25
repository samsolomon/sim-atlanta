"""Small, overlapping USGS windows. Each station uses just one window per block.
Run from repo root with the archive directory as argument. See README.md.
"""
import csv
import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point

sys.path.insert(0, 'pipeline/scripts')
from king_memorial_corridor import K, LAT0, LON0, R, ept_points


def window(cache, block, x, z):
    path = cache / f'{block}_{x}_{z}.npy'
    if not path.exists():
        lon = lambda u: LON0 + math.degrees(u / (R * K))
        lat = lambda v: LAT0 - math.degrees(v / R)
        box = lon(x-145), lat(z+145), lon(x+145), lat(z-145)
        data = ept_points(box, block=block, allow_empty=True)
        np.save(path, np.stack(data, 1))
    return np.load(path, mmap_mode='r')


def clusters(a):
    # Keep the class, support count and spread for checking ambiguous stations.
    out = []
    for cl in [2, 17, 6, 5, 1, 9]:
        h = np.sort(a[a[:, 3] == cl, 2])
        for group in np.split(h, np.flatnonzero(np.diff(h) > 1.5) + 1):
            if len(group) >= 4:
                out.append([cl, round(float(np.median(group)), 2), len(group),
                            round(float(np.ptp(group)), 2)])
    return out


def sample(folder):
    cache = folder / 'cloud'
    cache.mkdir(exist_ok=True)
    axes = json.loads((folder / 'axes.json').read_text())
    points = {}
    for key, way in axes.items():
        line = LineString(way['pts'])
        for s in sorted(set(way['samples'])):
            p = line.interpolate(s)
            points[key, s] = [p.x, p.y]
    xy = np.array(list(points.values()))
    observations = [[] for _ in xy]
    boxes = json.loads((folder / 'windows.json').read_text())
    nearest = cKDTree(boxes).query(xy, p=np.inf)[1]
    for j, (x, z) in enumerate(boxes):
        indices = np.where((nearest == j) & (np.abs(xy - [x, z]).max(axis=1) < 142))[0]
        for block in ['B2', 'B3']:
            a = window(cache, block, x, z)
            if not len(a):
                continue
            tree = cKDTree(a[:, :2])
            for i, ids in zip(indices, tree.query_ball_point(xy[indices], 2.4)):
                observations[i].extend([[block, *c] for c in clusters(a[ids])])
    with (folder / 'stations.csv').open('w') as f:
        writer = csv.writer(f)
        writer.writerow(['way', 'metres', 'x', 'z', 'clusters'])
        for ((key, s), (x, z)), levels in zip(points.items(), observations):
            writer.writerow([key, s, round(x, 2), round(z, 2), json.dumps(levels)])


if __name__ == '__main__':
    sample(Path(sys.argv[1]))
