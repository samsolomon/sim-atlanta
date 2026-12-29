# Lenox inputs for bake 2 · 29 December 2026 · Refs #1244, #1309

Branch `samsolomon/lenox-bake2-inputs`, on main b6860ca42. It carries the GA 400 owner's four portal caps ([their note](lenox-portal-caps.md)) and two more changes. The strip stays off, so visitors see no change.

- **The hill behind the southwest mouth comes back.** The `westPortal` reservation in `tile_reserves.py` digs out up to 6 m of it. A new kind of run, `fill`, puts ground back to 283.4 to 283.8 m, the surveyed height behind the headwall. It only raises, and every road and track wins over it, so the audit asks nothing of it. The run is `Lenox southwest cover` in `ground.py`.
- **Resurgens Plaza reaches the northeast mouth.** The `eastPortal` reservation cut its east wing back 10 m from the mouth, though its mapped outline reaches it. The wing now stops 3 m inside, just behind the dark face at the back of the portal. Over the tracks it is a separate block with its underside at 287.1 m, 6.1 m above the rails, so no wall stands in either opening. The rest of the wing stands on the ground beside them, and 13 m inside the mouth.

The 31 runs already on main are unchanged in `tile_ground.json`, which was regenerated from the same pinned track file (`fb24db5a7`). If the table is regenerated from the track owner's rounded rails (`4a652447a`), keep both changes. They do not depend on the rails.

**Trial bake, 29 December 2026.** One bake of this branch on repin2's inputs. Only squares 0/41/27 and 0/42/27 changed ground. The strip audit and the world tests pass on it. Three of the audit's fixed checkpoints moved by 0.1 to 0.2 m and are updated: one from the hill, two from the caps. Not run: the repeat bake and the ground audit in City. Track clearance passed later, on the trial bakes for the review rounds, and `test_pinned_snapshot` passes on a clean set of pinned inputs.

**Coarse ground, review round 2.** City shows a coarser ground past about 2,200 m, or on squares away from the view. The bake and its audit only kept that ground off the Gold tracks up to the tunnel mouths, while the caps run 3 m further in. On the trial bake it stood 0.3 m over the northbound track inside the southwest mouth. The checked track now ends where the caps end, so the bake lowers the coarse ground there and the audit rejects the earlier bake. Only the coarse files of squares 0/41/27 and 0/42/27 changed. Track clearance passes with and without Armour Yard.

The hill behind the southwest headwall was missing from the coarse ground, which sat 3 to 5 m lower and left the roof overhanging a gap. The coarse mesh now keeps every node under a `fill` run. That square's coarse node list is slightly smaller than before, so it costs nothing.

Stills at 150, 2,100, 2,300 and 3,500 m, High and Low, magnified so each mouth keeps its size: [southwest](../log/lenox-bake2/southwest.webp), [northeast](../log/lenox-bake2/northeast.webp). The stations and rails in them come from a review-only hook. The strip is on, with a trial bake. The two outward-looking cameras are the reviewer's. A tower hides the northeast mouth in that one, so each mouth is also shown from outside.
