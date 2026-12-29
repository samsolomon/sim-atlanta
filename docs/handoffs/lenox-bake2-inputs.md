# Lenox inputs for bake 2 · 29 December 2026 · Refs #1244, #1309

Branch `samsolomon/lenox-bake2-inputs`, on main b6860ca42. It carries the GA 400 owner's four portal caps ([their note](lenox-portal-caps.md)) and two more changes. The strip stays off, so visitors see no change.

- **The hill behind the southwest mouth comes back.** The `westPortal` reservation in `tile_reserves.py` digs out up to 6 m of it. A new kind of run, `fill`, puts ground back to 283.4 to 283.8 m, the surveyed height behind the headwall. It only raises, and every road and track wins over it, so the audit asks nothing of it. The run is `Lenox southwest cover` in `ground.py`.
- **Resurgens Plaza reaches the northeast mouth.** The `eastPortal` reservation cut its east wing back 10 m from the mouth, though its mapped outline reaches it. The wing now stops 3 m inside, just behind the dark face at the back of the portal.

The 31 runs already on main are unchanged in `tile_ground.json`, which was regenerated from the same pinned track file (`fb24db5a7`). If the table is regenerated from the track owner's rounded rails (`4a652447a`), keep both changes. They do not depend on the rails.
