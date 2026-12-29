# Night light at five Low road junctions · 29 December 2026 · Refs #1309

Codex owns the overlay change. The Studio lead owns integration after the lamps branch at `31b375b12`. The visitor switch stays off.

Each 100 m patch comes from the 800 px ground sheet. Its alpha stores the lamp signal. The overlay now filters this channel independently with the same Lanczos kernel used for colour, paints roofs in RGB and reattaches the filtered signal to each 40 × 40 patch. This avoids premultiplication changing daytime colours. The 800 × 40 atlas allocation is unchanged. Seasonal crowns already use source-atop, which keeps destination alpha.

Run the strip Python tests from the repository root with the City environment.

```sh
python -m unittest discover -s pipeline/scripts -p 'test_strip_*.py'
```

All 14 passed. The new test covers the full 20 patches, including the 500 m edge. It compares the alpha samples with the source crops and checks all 22 street lamp centres. There are 8, 3, 8, 3 and 0 at the five junctions from north to south. This count excludes the extra side-street lamps.

## Deploy

Rebuild the lamp sheets and pack before applying the road overlay. Regenerate the pin and build the candidate with the new road pin. The lamp changes require `pnpm data:bake`. This overlay change has no effect on previously generated packs.

## Packed check

On a private repin2 world copy I applied the lamps branch's pool bake to the four paint sizes, replaced the paint packets and overview, then ran the overlay with the original #1419 road inputs. This isolates lighting on the earlier geometry. Bake 2 still needs to be checked on the final assembled geometry. In the encoded 48,710 B junction PNG all 32,000 alpha samples matched the independently cropped and filtered sources, including beneath roof paint. The 22 street lamp centres measured 126–170 against 255 for unlit ground. The data bake and both camera builds passed.

The eight-lamp junction on Low at `2200,-10500,60,50,340`, 8 January 2027 at 21:11 Atlanta, with both sharp squares reclaimed. Both builds loaded their paint without a warning. The control has no permanent road. Pools fall on the ground. The asphalt mesh still receives no pool light.

| Without the road overlay | With the road overlay |
|---|---|
| ![Control](../log/strip-junction-alpha/control.jpg) | ![Overlay](../log/strip-junction-alpha/overlay.jpg) |

The 500 m leaves use a 1.6× crop. At the eastern join `3000,-8900,60,50,340` on the same Low night, the overlay remained visible after reclaiming both sharp squares. The pools under the street lamps look centred and show no straight cut along a patch edge. The unlit highway surface still obscures the parts underneath it.

![Pine Hills at the eastern join](../log/strip-junction-alpha/east.jpg)
