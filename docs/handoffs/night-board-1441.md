# High night board · 1 January 2027

Loading owner, `samsolomon/night-board-1441`, runtime c0707da47 on 265afc6f1.
At 22:00 Atlanta on 28 December, the desktop High board measured 495 draws
on eac93bbb6 and 496 on 72fdc49ee (#1580). The only extra draw was the
timetable bus mesh (29,270 triangles). R97, 0862f2fad, a0e63b944, 9e1a2132e,
R98 and the current base all measured 496.

The Biltmore letters use one additive pass for both sides. The same view now
measures 495 draws, 5,849,289 submitted triangles and 87 programs. Both shader
sweeps passed. Recheck with `PERF_ONLY=high-night-board pnpm test:perf`.
The coordinator has the merge decision. The ceiling stays at 495 and #1441
still needs four more draws for the BeltLine reserve.
