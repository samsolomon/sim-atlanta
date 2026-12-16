# White tower at load (task white-tower, 2026-12-16)

- Cause and fix: docs/build-log.md, "The white tower was two nodes of paper ground".
- Deploy needs the placeholder bake (`pnpm data:bake`); only `scene/placeholder/board.bin.gz` changes.
- View: `/?view=city&t=2026-11-20T14:00:00-05:00&cam=0,-1000,0,68,3800&q=high&clean`. To hold the white,
  use the dev server and add `&dev&placeholderhold`.
