# White tower at load (task white-tower, 2026-12-16)

- Owner: the white-tower worker. PR #1028, branch `samsolomon/white-tower-fix`; the reviewed head is in the PR body.
- Cause and fix: docs/build-log.md, "The white tower was two nodes of paper ground".
- Next: the coordinator's merge go. Not part of R52.1.
- Deploy needs the placeholder bake (`pnpm data:bake`); only `scene/placeholder/board.bin.gz` changes.
- Low's white far form draws masses only, never paper ground, so it never showed the tower.
- Stills: docs/log/white-tower/high.jpg and low.jpg.
- View: `/?view=city&t=2026-11-20T14:00:00-05:00&cam=0,-1000,0,68,3800&q=high&clean`. To hold the white,
  use the dev server and add `&dev&placeholderhold`.
