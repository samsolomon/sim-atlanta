"""Inferred lined continuation of the Lenox exit to the north clip, in both corridor index lists."""
import gzip
import hashlib
import json
from pathlib import Path

import numpy as np

from i85_plain import LANE, SHOULDER, SIDE, mark

HERE = Path(__file__).parent
KEY = '0/40/26'
# OSM 29347048. Elevations follow the cross-section highs on the 5 m
# strip grid plus the kit tread. The last section is the first full-width
# section of 678209709, after its old painted throat.
PROFILE = [(-11300, 280.50), (-11280, 280.60), (-11260, 280.70),
           (-11240, 280.80), (-11220, 280.95), (-11200, 281.60),
           (-11180, 282.05), (-11168.901, 282.325), (-11144.527, 283.225)]


def build():
    x, z = np.array(json.loads((HERE/'axes.json').read_text())['29347048']['pts']).T
    # Ease away from the neighbouring GA 400 deck at the oblique clip.
    # Its west barrier is at x 2003.525 on the rim.
    x = x - np.clip((-11255-z)/45, 0, 1)*3.6
    cell = dict(v=[], idx=[])

    def face(points, colours, outward):
        p = np.array(points)
        n = np.cross(p[1]-p[0], p[2]-p[0])
        if n@outward < 0:
            p, colours, n = p[::-1], colours[::-1], -n
        normal = np.rint(127*n/np.linalg.norm(n)).astype(int).tolist()
        i = len(cell['v'])//9
        for q, c in zip(p, colours):
            cell['v'].extend([*np.rint((q-[1100, 223.8, -11600])*40).astype(int).tolist(), *normal, *c])
        cell['idx'].extend([i, i+1, i+2, i, i+2, i+3])

    rows = []
    for at, y in PROFILE:
        # Each cross-section is clipped parallel to the board boundary.
        slope = np.diff(np.interp([at-5, at+5], z, x))[0]/10
        half = (LANE+SHOULDER)*np.hypot(1, slope)
        rows.append([[np.interp(at, z, x)+side*half, y, at] for side in (-1, 1)])
    rows[-1] = [[1971.875, 283.225, -11144.95], [1983.25, 283.225, -11144.125]]
    along = 0
    for a, b in zip(rows, rows[1:]):
        end = along+np.linalg.norm((np.mean(b, 0)-np.mean(a, 0))[[0, 2]])
        start = 12*(along//12)
        marks = [mark(2, east, round(2*(s-start)))
                 for s, east in [(along, False), (end, False), (end, True), (along, True)]]
        face([a[0], b[0], b[1], a[1]], marks, [0, 1, 0])
        # The kit's edge skirts seat into the bank. There is no elevated span.
        for k in (0, 1):
            drop = np.array([0, (1.85, 3.45)[k], 0])
            face([a[k], b[k], b[k]-drop, a[k]-drop], [SIDE]*4, [2*k-1, 0, 0])
        along = end
    # Remove the old 24 m throat, including its fading lines and skirts.
    # Leave the original kit intact for traffic and prefix verification.
    source = json.loads(gzip.decompress((HERE/'mainline.json.gz').read_bytes()))[KEY]
    ids = np.array(source['idx']).reshape(-1, 3)
    vertices = np.array(source['v']).reshape(-1, 9)
    mid = vertices[ids, :3].mean(axis=1)/40+[1100, 223.8, -11600]
    removed = np.flatnonzero((mid[:, 0] > 1960) & (mid[:, 0] < 1987) &
                             (mid[:, 2] > -11172) & (mid[:, 2] < -11144.5))
    if len(removed) != 38 or sum(vertices[ids[removed, 0], 6] == 23) != 6:
        raise ValueError('Unexpected west throat')
    cell['remove'] = removed.tolist()
    cell['source'] = hashlib.sha256(json.dumps(source, sort_keys=True).encode()).hexdigest()
    return {KEY: cell}


if __name__ == '__main__':
    raw = json.dumps(build(), separators=(',', ':')).encode()
    (HERE/'lenox-west.json.gz').write_bytes(gzip.compress(raw, mtime=0))
