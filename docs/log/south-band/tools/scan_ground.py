"""Bake the survey's ground grid, z 900..3100: the rows plus the seam above and the edge below.

The pinned USGS tile and downtown_terrain.bake, checked node for node against today's south band
(23,001 shared nodes).

  python -I scan_ground.py REPO DEM_TIF OUT_DIR
"""
import sys
from pathlib import Path

REPO, TIF, OUT = (Path(a).resolve() for a in sys.argv[1:4])
sys.path.insert(0, str(REPO / 'pipeline' / 'scripts'))
import downtown_terrain as terrain  # noqa: E402
import vignette  # noqa: E402

vignette.VIGNETTES['south-scan'] = dict(x=(-1000., 1800.), z=(900., 3100.))
terrain.bake(str(TIF), OUT, 'south-scan', REPO / 'pipeline/prototypes/square-board/south-band')
