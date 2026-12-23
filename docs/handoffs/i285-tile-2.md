# Coloured pack comparison · #1157 and #1076

Studio lead owns integration. PR 1 has merged. This draft targets main.
Sam approved the far look and work on admission and row replacement. The strip
still needs separate approval. No mask growth. No production import or application flag.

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
node web/scripts/tiles/capture.mjs "$I285_TILES/shots" http://127.0.0.1:5522 current equal candidate --homes
.venv/bin/python web/scripts/tiles/sheet.py "$I285_TILES/shots" docs/log/i285-tile-pr2
```

## Scope

Only the separate comparison configuration instruments City. It assembles 45 row
fragments of L0 across S1–S11. Both encodings use the same far wall order, roof
triangles, colours and painted windows. Compact sends rings and tree parameters.
Hot sends expanded attributes. Tests compare every typed array from the emitted files.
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

Close each local test tab on completion, on timeout and on failure. The capture
runner owns one temporary Chrome process per tier, clock and arm. Its finalizer
closes that process by PID. Do not close any other browser or tab.

The three facade fixtures compare actual expanded wall positions, normals, colours
and indices to City’s independent far-row builder. All 45 pairs of compressed
packets are read back and hashed before comparing typed arrays. Across all
eleven east rows, the compact inputs took 614,786 bytes, versus 4,716,618 bytes
for the hot meshes. The S10 and S11 subset took 96,408 versus 682,829 bytes.
These figures omit the shared City data, upper levels and ground textures.

## Review status

PR 1 is [#1220](https://github.com/samsolomon/sim-atlanta/pull/1220) at
`379ec2827`. Its checks passed. The app and staged data in the flag-off Vite builds
of both branches matched main. All six High east walk runs settled at 423 MiB.
Main peaks were 439, 447 and 440 MiB. Head peaks were 441, 446 and 442 MiB.

The [first frame](../log/i285-tile-pr2/01-cherokee.jpg) crosses the 4% review
trigger on both tiers at both clocks. See the [return](../log/i285-tile-pr2/03-back.jpg),
[Reynoldstown houses](../log/i285-tile-pr2/13-residential.jpg), [full board](../log/i285-tile-pr2/12-board.jpg)
and [all scores](../log/i285-tile-pr2/scores.md). Cold and returned rows still
differ. The existing full-board draw still has white sections where no coloured
row has mounted. At Cherokee the experiment uses an extra draw and the full board
uses two extra draws. Keep this draft off the release path. A16 is outstanding.

## Crown follow-up

The far map uses four sRGB colours. The extra crowns now use their linear byte
equivalents with shaded facets and downward-facing lower normals. The existing
night value scales tree colours from the immutable day buffer, including after a
strip rebuild. Both encodings still total 241,352 triangles. See the matched
[1:1 night crops](../log/i285-tile-pr2/14-night.jpg) for both tiers. No extra
draw or texture is needed for shading. The sharp S10/S11 maps still add 23.7 MiB.

The [board audit](../log/i285-tile-pr2/scores.md#ground-textures-and-board-coverage)
checks every arm against the same visible east rows. The full-board request skips
white-floor rows and the camera exceeds the 5 km far fetch limit. S1–4, S8–9 and
Summerhill North have white coverage in the control too. This remains a blocker
for using these forms alone. Sonnet round two found the Low residential control
had no extra geometry. The mounted S9/S10 rows hide the far forms there. The
cold Cherokee check requires S11 packets in both experiments.

## Night calibration after the main sync

At 22:20 Eastern, six [fixed crown samples](../log/i285-tile-pr2/scores.md#cherokee-crown-luma)
in the compact packet averaged 0.05 before correction. The same interiors now
measure 7.36 far and 7.64 near on High, 7.37 far and 7.22 near on Low.
The near sample is taken after returning to exactly the opening camera.
These are mean display luma values out of 255. Individual species and shapes
can differ. Scale the three crown channels together, leaving the trunks alone.

Rebuilt from main `8fdabed21` with `pnpm data:bake` and `pnpm build` because
the upstream terrain and transport code changed. Recaptured all 78 night
frames and the current repeats. All 26 daylight composite rows retained their
pixels. Draws, triangles and programs match the previous night captures.
The cold Cherokee night crops still cross 4% against current. See the
[1:1 comparison](../log/i285-tile-pr2/14-night.jpg). No visitor assets changed
relative to the updated main build. The two Sonnet rounds for #1221 were
already exhausted. Keep the comparison off pending device and visual review.
