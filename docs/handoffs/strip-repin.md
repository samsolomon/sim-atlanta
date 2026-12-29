# Strip re-pin after Phipps Plaza and the Financial Center · 29 December 2026 · Refs #1244, #1309

Branch `samsolomon/strip-repin`, on main 01130a896. The strip stays off, so visitors see no change. This branch adds only this note and two pictures: the pack itself is not in the repo.

**The pin did not change.** Main now gives the same package as bake 1's second pin, file for file. Bake 1 was made from a tree that already held both landmarks.

| Reference | sha256 | Bytes |
|---|---|---:|
| Look | `d49fe16ffdfd6a65d004095067aa3fd1004051a6018081bdd17dfb7509bf713b` | 48,555 |
| Strip | `e292e15b9f5e22ea6f5d6536a2f0570dc778b19254620e3191ab63b6b1ebc9cc` | 123,417 |

**Order used.** `pnpm data:bake` first, then the look, the strip worlds, the pack, and `tools/strip-assets.mjs` last. Repeat that order whenever main changes a distant shape, or City says "Some ground colours couldn't load".

**Checked**
- Two bakes are byte-identical, both the worlds and the packs.
- Strip audit. Strip tests: 27 passed, none skipped, with 7 Lenox, 7 Phipps and 5 Financial Center shells left out of the bake.
- Track clearance, with and without Armour. 445 loader and script tests against the staged package.
- Build with the strip off: no strip code in it.
- Ground audit of City, Low and High, run twice. The second run lists the same worst sites as bake 1's. The first listed three more on High at north-band, near 388, −1448, from the same tree, so the audit's list varies between runs. The deepest site is 2.24 m at north-corner, as in bake 1. None is in the strip.
- City at Lenox, Phipps and the Financial Center, Low and High, day and night: the ground colours warning did not appear. [Day](../log/strip-repin/day.jpg) and [night](../log/strip-repin/night.jpg), Low left, High right.

**Not in this pin:** the GA 400 bridges, street decks, I-85 and ramps. They need another pin when they merge. The ground around the Financial Center tunnel still shows bare steps until the bridges branch adds its walls.

**Not checked:** a phone.
