# Offline tile world · #1157 and #1076

Studio lead owns integration. Base `c9ecb1ee3`, branch `i285-tile-1`. No launch or mask change.
The [Greenway crop](../log/i285-tile-pr1/greenway.png) is a decoded input diagnostic.
The next check is the separate coloured pack comparison.

With the pinned November 18 Overture extracts, archived canopy and repository prototypes,
stage City as usual, including the #1155 downtown rebuild. The 26 context and tree
digests in `pipeline/scripts/tile_inputs.json` guard the snapshot. The 25 DEMs each
carry their own digest. No outside strips were fetched. Source rows have only 35 m
padding. Interior work uses the whole board. Do not infer complete 60 m influence at
the outer rim.

```sh
export I285_TILES="$(mktemp -d)"
pnpm data:bake
export TILE_INDEX="$(find "$I285_TILES/tiles" -type f -exec grep -Il '"schema":1' {} +)"
.venv/bin/python -m unittest discover -s pipeline/scripts -p test_tile_world.py
pnpm --filter web exec vitest run src/city/tiles/release.test.ts
.venv/bin/python pipeline/scripts/tile_release.py --tiles "$I285_TILES" --site web/dist
```

Add `--rollback` with the prior immutable files at their deployment paths. The counter
rejects collisions, symlinks, 17,000 files or a file over 25 MiB. Keep the mutable app
and its matching index pointer together. Only a separate viewer imports the reader.
No files are added to the shipped site.

Schema 1 uses a SHA-256 index filename and immutable gzip bodies. Each inclusive leaf
stores little-endian i16 NAVD88 decimetres, then XYZ signed normalized i16 normals
on the 5 m grid, then RGB8 at 1 m, then UTF-8 JSON with objects, directed axes and
deck triangles. Coordinates are x,z,absolute height and, for axes, distance from the
source run start. Costs cover this input, including terrain and tread triangles.
Parent nodes reference lossless child unions, so spectral or geometric reduction is
outside this test. Error zero refers only to that union. The painter, pavement bed
and unprofiled bridge chords are illustrative. They do not reproduce all City
materials, mapped cuts, supports or traffic. Do not use the input as a live route feed.

The pinned bake gave 61 files and 26,917,225 bytes. The audit compared 104 leaf
edges and 184 parent-to-leaf segments before reduction. All 401 bare-earth heights,
nine #1142 crossings and the meadow at x 750 passed. Of 60,422 owners, 1,545
trees overhang. There were 2,214 axis joins including 68 bridge joins and 621 across source IDs. Reusing
immutable outputs recomputes the world and skips identical writes.

[Main and flag off](../log/i285-tile-pr1/flag-off.jpg) matched at 161, 80 and 77 draws.
The three crops changed 0.0071%, 0.0029% and 0% above 24 RGB. The JS assets and data
were byte-identical across Vite builds. The site with its 253 share entries and the
offline candidate together counted 553 files and 113,317,584 bytes, excluding any
future rollback. The verified index was
`aeb0d5ffcaab75dad4a35f18f64fba0e4805349180ba79c9e6ee9f0e6534c90b`.
