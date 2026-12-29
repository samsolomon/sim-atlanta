"""The small form of the GA 400 crossings against the sharp form, both as packed."""
import gzip
import json
import sys
import unittest
from pathlib import Path

import numpy as np
import shapely as sh

HERE = Path(__file__).parents[1]/'prototypes/ga400'
sys.path.insert(0, str(HERE))
import far_form  # noqa: E402

TOPS = [(23, 24, 28), (108, 103, 91)]
LENOX = {'0/40/26', '0/40/27', '0/41/26', '0/41/27'}


def read(name):
    return json.loads(gzip.decompress((HERE/name).read_bytes()))


def tops(tri, colour):
    n = np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0])
    return tri[(n[:, 1] > .5*np.linalg.norm(n, axis=1)) & np.any([(colour == c).all(1) for c in TOPS], 0)]


def heights(tri, points, near):
    """The height of the surface at each point that is nearest to `near`, or NaN off it."""
    tree = sh.STRtree(sh.polygons(tri[:, :, [0, 2]]))
    out = np.full(len(points), np.nan)
    for i, k in zip(*tree.query(sh.points(points), predicate='intersects')):
        a, b, c = tri[k]
        m = np.array([b-a, c-a])[:, [0, 2]].T
        if abs(np.linalg.det(m)) < 1e-6:
            continue
        u, v = np.linalg.solve(m, points[i]-a[[0, 2]])
        y = a[1]+u*(b-a)[1]+v*(c-a)[1]
        if np.isnan(out[i]) or abs(y-near[i]) < abs(out[i]-near[i]):
            out[i] = y
    return out


class SmallForm(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.far = {}
        for name, p in read('far.json.gz').items():
            v = np.array(p['v'], float).reshape(-1, 9)
            i = np.array(p['idx']).reshape(-1, 3)
            cls.far[name] = v[i][:, :, :3]/40, v[i][:, 0, 6:]
        cls.road, cls.extra = {}, {}
        for key, p in read('mainline.json.gz').items():
            _, a, b = map(int, key.split('/'))
            v = np.array(p['v'], float).reshape(-1, 9)
            v[:, :3] = v[:, :3]/40+[-30600+800*a-300, -100, -32100+800*b-300]
            i = np.array(p['idx']).reshape(-1, 3)
            cut = p['road']//3
            cls.road[key] = v[i[:cut]][:, :, :3], v[i[:cut]][:, 0, 6:]
            cls.extra[key] = v[i[cut:]][:, :, :3], v[i[cut:]][:, 0, 6:]

    def sharp(self, name):
        some = [v for k, v in self.extra.items() if (k in LENOX) == (name == 'lenox')]
        return tops(np.concatenate([t for t, _ in some]), np.concatenate([c for _, c in some]))

    def test_price(self):
        self.assertLess(len(self.far['lenox'][0]), 730)
        self.assertLess(len(self.far['interchange'][0]), 1300)
        self.assertLess(sum(len(t) for t, _ in self.road.values()), 16300)

    def test_the_road_keeps_no_part_of_the_street_decks(self):
        for key, (_, colour) in self.road.items():
            self.assertFalse((colour == TOPS[1]).all(1).any(), key)

    def test_tops_are_within_10_cm_of_the_sharp_form_and_cover_it(self):
        for name in self.far:
            sharp, small = self.sharp(name), tops(*self.far[name])
            size = np.linalg.norm(np.cross(sharp[:, 1]-sharp[:, 0], sharp[:, 2]-sharp[:, 0]), axis=1)/2
            sharp = sharp[size > 1]
            size = size[size > 1]
            q = sharp.mean(1)
            y = heights(small, q[:, [0, 2]], q[:, 1])
            seen = ~np.isnan(y)
            print(name, 'covered', round(float(size[seen].sum()/size.sum()), 4), 'worst', np.abs(y-q[:, 1])[seen].max().round(3), 'at', q[seen][np.abs(y-q[:, 1])[seen].argmax()].round(1))
            self.assertGreater(size[seen].sum()/size.sum(), .985, name)
            self.assertLess(np.abs(y-q[:, 1])[seen].max(), .10, name)


if __name__ == '__main__':
    unittest.main()
