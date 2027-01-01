# R95 · Armour Yard tidy-up and the Atlanta Terminal line with Clear Creek

Live 1 January 2027 at 12:57 Atlanta time. The release coordinator reported
1,049 matching public assets, 25 live trains, 141 live buses, 59.5 fps and no
exceptions. Worker `891f4620-ba05-428d-8069-1c701f856e4c`, rollback R94
`88ef924d-df7b-4e7d-ac80-ce9c530130ab`. Deployed from the built candidate.

**Built from main.** Release head `98652dcd8f305360d82952f3783e542f0203001a` is
R94b (`11aa7ec92`) plus #1631 (Armour Yard) and #1620 (Atlanta Terminal line and
creek). `pnpm data:bake` ran before both marked production builds.

**Candidate verified.** Two marked production builds matched across 1,051 files.
Manifest SHA-256 `bbf780c20935541152b3234d62f8567939ebd667c46f548e2bb0f40080442330`.
The worker bundle `3f6b2e41fbf0556f9ad0f6072f8e21ddbb4a78b8d0b57b9cbd4e8616956e67ec`
is unchanged from R91, R93 and R94. Road pin (`strip.hash`)
`8b9ecacd0e51e21d1abb6986967142c9f3bfd490828854c7277b16766223a074`, rail
timetable `60cc648f` and the bus timetable (`b7858c94…5030`) are unchanged. The
R16 proof passed (`verifiedR16()` true, `packedR16` on). Against R94b: 39 added,
39 removed, 259 changed (253 share pages, four HTML entries and two downtown
transport bakes); the only new modules are `web/src/city/tiles/atlanta-terminal.ts`
and `atlanta-terminal.json`. The ground bake ID stayed `765642cbe36f7e70` (its
payloads are byte-identical to R94b, because #1620 touches no ground fingerprint
input); the transport bake ID changed from `1efaf678800d712c` to
`65ab8791eb813c64` with header changes only.

## What shipped

| PR | Main commit | Change |
|---|---|---|
| #1631 | `ea1d372fd` | Armour Yard: parked CQ400 sets draw the shared car batch on High and colour-by-car on Low; west junction turnouts join with long sleepers (#1622, #1623) |
| #1620 | `98652dcd8` | The Atlanta Terminal freight line between R16 and East S1 with one Clear Creek bridge; creek and banks painted grey-blue on the ground charts (greyer in winter), night left dark |

## Checks

- **A16 Low, one run each (R95 `98652dcd8`, strip `8b9ecacd0`, 32.9 to 33.3 °C)**
  - West return against the first R94 candidate (`bd22285bd`, which differs from
    the live R94b by #1632 only), in one pair: R16 in 30.138 s on R94 and
    24.578 s on R95, worst gap 156 and 144 ms, 54.0 and 61.3 fps, no refusals.
    An earlier R94 run read 23.05 s, so R95 is 1.53 s slower than that run; one
    pair does not show the spread.
  - Armour yard: the taps read "Armour Yard stock", "Parked in the yard" and
    "Shunting in the yard" with "Example yard activity", 6 and 2 CQ400 cars, all
    three fields Illustrative. Follow on the shunt at 1x moved 23.77 m in 15.01 s
    over 1,031 frames with no stationary step, largest step 0.210 m, longest
    interval 133.4 ms while a screenshot was captured (88.9 ms before). One leg,
    no reversal.
  - Terminal line and Clear Creek in a winter daylight still: the channel and
    banks meet the terrain with no visible seam under the elevated track. Not a
    night check and not a ground audit.
- **Desktop combined West gate**: Low 102,542,693 B, 1,494,623 triangles, 214
  draws, 83 programs; High 201,364,452 B, 2,537,073 triangles, 218 draws, 98
  programs. Armour yard clearance 1,318 faces; `audit:ground` 13 of 13.
- **Coordinator's own views** on the release build: yard High and Low, creek High
  winter and Low July, clean at 60 fps.

## Known limits (release notes)

1. The creek and banks fade out at the west, east and south edges of the paint;
   those are our cuts, not the land (#1628, west first).
2. The ground bake did not change, so the grey-blue creek colours come from the
   ground charts at run time, not a new bake.
3. The single West pair above is the only A16 timing on R95.

## Still open

#1628 (creeks beyond the paint cuts), #1614 (Terminal line questions on freight
trains and the creek under the bridges), #1629 (High West draw headroom).
