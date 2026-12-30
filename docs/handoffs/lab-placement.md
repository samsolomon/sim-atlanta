# Buckhead Lab placement · 30 December 2026

Refs #1228 · Codex owns integration on `samsolomon/lab-placement`. Base `a03a1a813`, rendering code `9502509f5`. **Keep the opening switch off.** This is a review build, pending visual approval and the coordinator’s go. No PR or deployment.

## Opening and trial

`CITY_LAB_MODELS=1` adds the Lab entries and enables City placement in the packed strip build. A normal production build still has the strip disabled. The flag defaults off and has no URL override. The same source filter feeds Vite and the downtown transport fingerprint. Turning the trial on needs fresh downtown, R16 and S1 proofs and a web rebuild. It uses the existing strip packets, with no feed, worker, texture or service changes.

On the same public data, a recursive byte comparison of independently built Vite outputs matched all **204 app files**. Main rendered the 35 share JPEGs once. Holding those fixed and running `writeSharePages` again for the 253 pages gave **492 identical files**, including the previews. Both directory hashes were `b9422cdd816dfb90e81b09eeda3acedae026e8f30b4d8c1980a4475a8f17f904` (sorted relative paths, NUL after each path and the raw SHA-256 of each file). This staging set omitted the optional art map. Both comparison builds reported the same stale downtown bakes. The enabled measurement build used fresh ones.

## Placement

[Camera index and paired stills](../log/lab-placement/README.md). All dimensions are metres. [Five Points projection](../../web/src/core/scene-data.ts) of each model reference, rounded to 0.1 m here. Village adds the local offsets (99, 90), (−37, 205) and (−9, 90) to the common projected point. The OSM outlines, Overture plans and reference photos are linked in the four source handoffs below. Model heights include plant or spires where present. Night lighting is illustrative throughout.

| Model | Latitude, longitude | x, z | Geographic group | Packed leaf | Height | Far | Low | High |
|---|---|---|---|---|---:|---:|---:|---:|
| Salesforce Tower | 33.8467684, −84.3571111 | 3188.5, −10326.5 | Lenox | 42/27 | 130 | 12 | 372 | 762 |
| Elora | 33.848675, −84.366987 | 2275.5, −10538.5 | Tower Place | 41/26 | 128 | 12 | 514 | 1,584 |
| 2828 Peachtree | 33.833038, −84.385347 | 578.1, −8799.7 | Village/Roswell south | 38/29 | 128 | 12 | 1,027 | 2,269 |
| Park Place | 33.827464, −84.388162 | 317.9, −8179.9 | Village/Roswell south | 38/29 | 128 | 12 | 1,478 | 5,088 |
| Two Alliance | 33.8511177, −84.3666274 | 2308.7, −10810.1 | Tower Place | 41/26 | 125 | 12 | 258 | 798 |
| Three Alliance | 33.8520568, −84.3674732 | 2230.6, −10914.5 | Tower Place | 41/26 | 122 | 12 | 482 | 1,768 |
| Monarch | 33.8517904, −84.3644429 | 2510.7, −10884.9 | Phipps | 41/26 | 118 | 12 | 1,094 | 2,660 |
| Tower Place 100 | 33.847444, −84.370955 | 1908.7, −10401.6 | Tower Place | 40/27 | 123.5 | 12 | 592 | 1,338 |
| Realm | 33.845788, −84.369309 | 2060.8, −10217.5 | Piedmont/Peachtree | 40/27 | 114 | 12 | 1,296 | 3,966 |
| Resurgens Plaza (held) | 33.8465918, −84.3560255 | 3288.9, −10306.9 | Lenox | 42/27 | 103 | 12 | 824 | 2,628 |
| Village north | 33.8395, −84.380 | 1171.4, −9428.3 | Village/Roswell | 39/28 | 30 est. | 58 | 996 | 3,132 |
| Village south | 33.8395, −84.380 | 1035.4, −9313.3 | Village/Roswell | 39/28 | 22 est. | 43 | 493 | 1,945 |
| Village Peachtree | 33.8395, −84.380 | 1063.4, −9428.3 | Village/Roswell | 39/28 | 9 est. | 26 | 174 | 474 |
| **Placed, 12** | | | | | | **235** | **8,776** | **25,784** |

The geographic groups describe the camera neighbourhoods. Mesh ownership follows the **five actual packet leaves** above, including the two southern towers beyond the Village camera. Each uses the leaf’s existing draw, so a pair can still be merged by Skyline. Counts include the original Lab box at each tower, measured from its vertex count. The full list would be 247 far triangles. In the overview 235 replace 633 generic triangles, a net reduction of 398 on either tier. Elora’s previous 6.4 m building and both low Peachtree wedges were absent from the overview. The same replacement runs before tree extraction on sharp rows, where 235 replace 681. The original budget tickets remain intact. The index prefix is compacted in place, and the tree and lamp suffix stays in order. If the footprint or available space changes the original row survives.

**Distant cost on Low and High** is zero added draws, programs and resident packet bytes. Even gross 235 is below Low’s 2,466 and High’s 2,978,700 spare. No new renderer material or texture for these forms. A sharp row pays one additional draw per visible near model, including Tower Place’s green lights. Each Lab near model has two draws before merging, except Tower Place’s three. Near admission at 620 m and release at 700 m use camera distance and the existing strip ledger. The box returns on release and remains on refusal. The Village trio together reserves 419,076 B Low against the earlier 630,011 B margin. The other nine never all load together.

**Held for after opening** — Resurgens needs the [Lenox span](../../pipeline/scripts/tile_footprints.py). At (3342, −10329) inside the surveyed span the Lab’s solid parking base covers local (56.6, 10.1). It would replace a 287.1 m NAVD88 soffit with solid wall down to about 282.5 m. The existing measured massing stays in City. Atlanta Plaza duplicates Salesforce and is excluded. No Atlantic deck work.

## Visual evidence and open points

- [Glass towers](https://github.com/samsolomon/sim-atlanta/blob/696e09cd3/docs/handoffs/lab-large-plain.md) include Salesforce’s surveyed 126 m roof, estimated terrace caps and 130 m plant. The Alliance towers retain the Lab’s estimated curtain walls.
- [Residential](https://github.com/samsolomon/sim-atlanta/blob/5ec3d87f9/docs/handoffs/lab-towers-resi.md) includes Realm’s atrium extending into its court and Park Place’s east porte-cochère. Elora changes from grey in shade to cream in sun.
- [Offices](https://github.com/samsolomon/sim-atlanta/blob/4a4cdbc6e/docs/handoffs/lab-towers-office.md) include Monarch’s estimated southeast window treatment and Tower Place’s green night strips.
- [Village](https://github.com/samsolomon/sim-atlanta/blob/f350989df/docs/handoffs/lab-village-district.md) uses the rebuilt street-facing blocks. The paseo screen dates to December 2022. Its current appearance and the residential bars’ heights are uncertain. Lighting uses dusk references and estimated windows.

