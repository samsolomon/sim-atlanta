# Buckhead traffic PR 5

Keep turns and signal posts in the High ground traffic camera test. Use the same directed roads and mapped signals as the six ground approaches, and let Midtown’s controller run both straight and turning trips. Check that splitting a movement conserves traffic volume and that a car actually gets a turning route. Leave Low and the host fleet alone.

**Architecture review, 29 December 2026.** Reuse the route objects so a coordinate match alone cannot connect unrelated streets. Keep deck limits, the Peachtree slip and the board join out. Size trips for all mapped stops, then publish only the loaded approaches. Check the fleet with a replacement layer in memory and count signal draws in both views.

**Design review, 29 December 2026.** Sample each post at its foot. Omit the post and its stop when either cell is missing. Check day and night at a mapped turn, and describe the invented timing and turns in Key and About.
