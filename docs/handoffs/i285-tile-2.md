# Coloured pack comparison · #1157 and #1076

Studio lead owns integration. This draft stacks on `i285-tile-1` at `379ec2827`.
Sam judges the sheet before any work on admission, replacing the rows or opening
the strip. No mask growth. No production import or application flag.

## Reproduce

Follow [the offline bake](i285-tile-1.md) to set `TILE_INDEX` and stage City. Use an
empty scratch directory for the look test. Use the Studio lock for builds and renders.

```sh
export I285_TILES="$(mktemp -d)"
pnpm --filter web exec vitest run --config scripts/tiles/config.ts
pnpm --filter web exec vite build --config scripts/tiles/config.ts --outDir "$I285_TILES/serve"
cp -R "$I285_TILES/tiles" "$I285_TILES/serve/"
web/node_modules/.bin/vite preview --host 127.0.0.1 --port 5522 --strictPort --outDir "$I285_TILES/serve"
```

From the repository root with the listener verified, use the same scratch directory.

```sh
node web/scripts/tiles/capture.mjs "$I285_TILES/shots" http://127.0.0.1:5522 current equal candidate
.venv/bin/python web/scripts/tiles/sheet.py "$I285_TILES/shots" docs/log/i285-tile-pr2
```

## Scope

Only the separate comparison configuration instruments City. It assembles 45 row
fragments of L0 across S1–S11. Both encodings use the same far wall order, roof
triangles, colours and painted windows. Compact sends rings and tree parameters.
Hot sends expanded attributes. Tests compare every typed array before staging.
The pitched roofs on small quadrilaterals and November tree colours are illustrative.
S10 and S11 paint at 1.5 texels per metre in both test arms. Keep the existing median,
decks, rails, lighting, spires and hand-built landmarks. A batch whose landmark
mask changed the ring count keeps its original walls.

All 33 ancestors premerge relief and tall outlines. L6 and L5 stay decoded in CPU
memory. City still draws its current full-board scene and mounted near rows. The
skyline proxy uses estimated colours and heights from the archive, including its
gaps. It is not a visual substitute for the named landmarks. West-side images are
retention controls. This does not test replacement scheduling, eviction, a root
fallback or the memory cost of replacing all City layers.

The comparison bundle embeds its immutable list. Serve the named hash paths
without automatic gzip decoding. A failed comparison must be rerun. No new
visitor request, Worker route, deploy or shader change.
