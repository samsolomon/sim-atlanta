# Christmas lights, part 1

Branch `samsolomon/xmas-build`, stacked on `samsolomon/house-floor` (69b21e326).

- **What:** C9 and icicle strings (amber) on 35% of houses, deer, snowmen, yard trees, spirals on
  yard conifers and one invented tree in Woodruff Park. No wreaths; round trees stay unlit.
- **Where:** `web/src/city/holiday-lights.ts`. Everything but the plaza tree is drawn in the near
  house tile, so it adds no draw call or program and is freed with the tile.
- **Season:** 27 November to 6 January in Auto or a picked Winter. Spring, Summer and Autumn turn it
  off. Nothing is built outside the window.
- **Deploy:** needs `pnpm data:bake` and a `web/dist` rebuild.
- **Later (part 2):** far points, camera-target card, Colony Square, park conifers, round trees.
