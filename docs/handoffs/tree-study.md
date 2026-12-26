# Winter tree study (#1280)

Study only. Nothing under `web/` changes, so City's build, defaults and data are untouched. The
harness is in `scripts/tree-study/` and is not wired into any package script, test or release.

## How it works

`plugin.mjs` is a Vite plugin that patches `vignette/world.ts` and `trees/rollout-city.ts` in memory
when a study server or build runs. It throws if either source has moved. `study.ts` holds the variants,
chosen with `?treestudy=`:

| Variant | Meaning |
|---|---|
| none | today's trees |
| `b` | higher crown base, visible trunk, full height when bare |
| `c` | the lab's white, willow and water oaks on the tallest tenth of crowns |
| `d` | b and c |
| `e`, `f` | the lab oaks' limbs only, alone and with b (dropped: too sparse) |
| `g` | b, with the tallest tenth as large old trees in the generic form |

`&veil=0.3` sets the see-through crown's opacity (0.56 today).

```sh
node scripts/tree-study/shoot.mjs OUT high jan g:0.3 sherwood,sherwood-close,ansley
node scripts/tree-study/measure.mjs OUT.json high jan    # drawn sizes and pixels at the share cameras
```

## Result

- The trees look short mainly because the bare winter form is about a quarter shorter than the June
  crown, and because a wide crown leaves only the 1.2 m trunk floor. City does not clamp heights.
- Recommended: `g` with the see-through crown at about 30%. It adds no program, texture, draw or
  triangle. The lab oaks (`c`, `d`) turn to black specks at the share distance and pass High's
  program ceiling.
- Heights in `g` are inferred, and species are unknown. Nothing here may be shown as measured.

## Checks

- `git diff origin/main -- web pipeline` is empty, and a plain `vite build` matches one from
  `origin/main` file for file (204 files).
- With no variant selected, the patched page's tree buffers hash the same as City's, on High in
  January and Low in June (`trees-hash.mjs`).
- Not run: `pnpm test`, `pnpm test:perf`, `pnpm review`, a phone.

## If it goes ahead

1. Choose the variant and see-through strength, and whether June keeps today's wider crowns.
2. Rewrite it in `vignette/world.ts` and the rollout; don't port the plugin.
3. Keep the trees around the Kendeda walk as they are. The study reshapes them.
4. Check wider crowns against roads, tracks and roofs, then measure on the phone.
5. Separate data work: read crown height at its peak, and stop Low dropping tall trees. Both need a
   new bake.
