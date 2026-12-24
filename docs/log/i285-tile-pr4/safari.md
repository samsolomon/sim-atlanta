# Safari repaint checks · 24 December 2026

**All 56 settled views repainted.** No blank patches, stale rows or white placeholders appeared on Safari 27.3.1. Every east stop mounted its requested row. The full board showed all eleven far rows, and Summerhill North remounted with its original fingerprint on each return. The [Cherokee road paint seam](../i285-tile-pr2/cherokee-seam.md) remains visible in both browsers.

The staged candidate build at `61fa9d05a` has the same code as `96a068da4`. Each tier and clock started in a fresh, visible WebDriver session with east enabled. The clock stayed fixed on November 20, 2026 Eastern. Each run opened at Cherokee, jumped north to S1, stepped south to S11, zoomed out to 10 km and returned to Cherokee. Both browsers received x = 1795 m for Cherokee and landed at 1795 on opening and **1800 on return**. Each comparison uses the corresponding stop in the other browser. These captures measure settled views only. They cannot rule out a transient during motion.

Chrome was recaptured at Safari’s 960 × 486 CSS pixels and 2× scale. Camera and target coordinates agreed within 0.001 m. Both browsers showed the same mounted areas, visible far rows, selected sets, draws and programs (80 Low, 95 High). Selection order varied at Low night S7–S8 and High day S1–S7. Safari triangle counts differed from Chrome by −210 to +153. The source of that small variation remains unverified. No capture had pending work, zero draws or a failed mount fingerprint.

I checked the full frames, scanned the native 1920 × 972 pairs for flat or repeated areas and inspected the largest local scene differences at native scale. The tables show maximum camera coordinate difference in metres, mounted east rows, Safari draws and white placeholder counts. **Clear** means the scene repainted without blank, stale or white areas.

Each score counts pixels with an absolute difference above 24 in any RGB channel after resizing to the CSS viewport and cropping to 12–88% horizontally and 25–90% vertically. Raw compares stored values. The sheets and sRGB column convert Safari’s embedded display profile to sRGB and treat untagged Chrome pixels as sRGB. The largest raw difference was 3.11% at High day S4. After conversion the largest difference was 0.60% at Low day S11. Neither reached the 4% review threshold. Scores round to two decimal places.

## Low · 13:20

Stop | Camera Δ | sRGB | Raw | Chrome east | Safari east | Safari draws | Safari white | Repaint
---|---:|---:|---:|---|---|---:|---:|---
Cherokee | 0.000 | 0.27% | 1.41% | — | — | 78 | 0 | Clear, existing road seam
S1 | 0.000 | 0.28% | 1.20% | s1 | s1 | 72 | 0 | Clear
S2 | 0.000 | 0.18% | 1.52% | s1, s2 | s1, s2 | 95 | 0 | Clear
S3 | 0.000 | 0.17% | 1.08% | s2, s3 | s2, s3 | 109 | 0 | Clear
S4 | 0.000 | 0.15% | 1.99% | s3, s4 | s3, s4 | 117 | 0 | Clear
S5 | 0.000 | 0.14% | 1.68% | s4, s5 | s4, s5 | 114 | 0 | Clear
S6 | 0.000 | 0.26% | 1.47% | s5, s6 | s5, s6 | 113 | 0 | Clear
S7 | 0.000 | 0.12% | 0.70% | s6, s7 | s6, s7 | 118 | 0 | Clear
S8 | 0.000 | 0.27% | 1.08% | s7, s8 | s7, s8 | 123 | 0 | Clear
S9 | 0.000 | 0.26% | 0.68% | s8, s9 | s8, s9 | 111 | 0 | Clear
S10 | 0.000 | 0.17% | 0.94% | s10, s9 | s10, s9 | 87 | 0 | Clear
S11 | 0.000 | 0.60% | 2.54% | s10, s11 | s10, s11 | 66 | 0 | Clear
Full board | 0.000 | 0.11% | 0.18% | — | — | 275 | 0 | Clear, 11 far rows
Cherokee return | 0.000 | 0.27% | 1.37% | — | — | 77 | 0 | Clear, remount verified

[Opening through S6](safari-low-day-1.jpg) · [S7 through return](safari-low-day-2.jpg)

## Low · 22:20

Stop | Camera Δ | sRGB | Raw | Chrome east | Safari east | Safari draws | Safari white | Repaint
---|---:|---:|---:|---|---|---:|---:|---
Cherokee | 0.000 | 0.00% | 0.00% | — | — | 80 | 0 | Clear, existing road seam
S1 | 0.000 | 0.00% | 0.00% | s1 | s1 | 74 | 0 | Clear
S2 | 0.000 | 0.00% | 0.00% | s1, s2 | s1, s2 | 97 | 0 | Clear
S3 | 0.000 | 0.00% | 0.00% | s2, s3 | s2, s3 | 113 | 0 | Clear
S4 | 0.000 | 0.00% | 0.00% | s3, s4 | s3, s4 | 121 | 0 | Clear
S5 | 0.000 | 0.00% | 0.00% | s4, s5 | s4, s5 | 119 | 0 | Clear
S6 | 0.000 | 0.02% | 0.01% | s5, s6 | s5, s6 | 118 | 0 | Clear
S7 | 0.000 | 0.00% | 0.00% | s6, s7 | s6, s7 | 123 | 0 | Clear
S8 | 0.000 | 0.00% | 0.00% | s7, s8 | s7, s8 | 126 | 0 | Clear
S9 | 0.000 | 0.00% | 0.00% | s8, s9 | s8, s9 | 114 | 0 | Clear
S10 | 0.000 | 0.00% | 0.00% | s10, s9 | s10, s9 | 89 | 0 | Clear
S11 | 0.000 | 0.00% | 0.01% | s10, s11 | s10, s11 | 67 | 0 | Clear
Full board | 0.000 | 0.00% | 0.00% | — | — | 297 | 0 | Clear, 11 far rows
Cherokee return | 0.000 | 0.00% | 0.00% | — | — | 79 | 0 | Clear, remount verified

[Opening through S6](safari-low-night-1.jpg) · [S7 through return](safari-low-night-2.jpg)

## High · 13:20

Stop | Camera Δ | sRGB | Raw | Chrome east | Safari east | Safari draws | Safari white | Repaint
---|---:|---:|---:|---|---|---:|---:|---
Cherokee | 0.000 | 0.23% | 1.12% | — | — | 97 | 0 | Clear, existing road seam
S1 | 0.000 | 0.15% | 1.02% | s1 | s1 | 89 | 0 | Clear
S2 | 0.000 | 0.17% | 2.29% | s1, s2 | s1, s2 | 121 | 0 | Clear
S3 | 0.000 | 0.17% | 2.25% | s2, s3 | s2, s3 | 139 | 0 | Clear
S4 | 0.000 | 0.12% | 3.11% | s3, s4 | s3, s4 | 149 | 0 | Clear
S5 | 0.000 | 0.11% | 2.01% | s4, s5 | s4, s5 | 148 | 0 | Clear
S6 | 0.000 | 0.13% | 1.16% | s5, s6 | s5, s6 | 144 | 0 | Clear
S7 | 0.000 | 0.11% | 0.74% | s6, s7 | s6, s7 | 144 | 0 | Clear
S8 | 0.000 | 0.13% | 1.02% | s7, s8 | s7, s8 | 145 | 0 | Clear
S9 | 0.000 | 0.12% | 0.57% | s8, s9 | s8, s9 | 127 | 0 | Clear
S10 | 0.000 | 0.14% | 0.77% | s10, s9 | s10, s9 | 100 | 0 | Clear
S11 | 0.000 | 0.16% | 0.82% | s10, s11 | s10, s11 | 81 | 0 | Clear
Full board | 0.000 | 0.11% | 0.22% | — | — | 314 | 0 | Clear, 11 far rows
Cherokee return | 0.000 | 0.24% | 1.12% | — | — | 97 | 0 | Clear, remount verified

[Opening through S6](safari-high-day-1.jpg) · [S7 through return](safari-high-day-2.jpg)

## High · 22:20

Stop | Camera Δ | sRGB | Raw | Chrome east | Safari east | Safari draws | Safari white | Repaint
---|---:|---:|---:|---|---|---:|---:|---
Cherokee | 0.000 | 0.01% | 0.01% | — | — | 112 | 0 | Clear, existing road seam
S1 | 0.000 | 0.01% | 0.01% | s1 | s1 | 104 | 0 | Clear
S2 | 0.000 | 0.01% | 0.01% | s1, s2 | s1, s2 | 135 | 0 | Clear
S3 | 0.000 | 0.01% | 0.01% | s2, s3 | s2, s3 | 154 | 0 | Clear
S4 | 0.000 | 0.01% | 0.01% | s3, s4 | s3, s4 | 163 | 0 | Clear
S5 | 0.000 | 0.01% | 0.01% | s4, s5 | s4, s5 | 163 | 0 | Clear
S6 | 0.000 | 0.01% | 0.01% | s5, s6 | s5, s6 | 159 | 0 | Clear
S7 | 0.000 | 0.01% | 0.02% | s6, s7 | s6, s7 | 160 | 0 | Clear
S8 | 0.000 | 0.01% | 0.01% | s7, s8 | s7, s8 | 162 | 0 | Clear
S9 | 0.000 | 0.01% | 0.01% | s8, s9 | s8, s9 | 144 | 0 | Clear
S10 | 0.000 | 0.02% | 0.02% | s10, s9 | s10, s9 | 116 | 0 | Clear
S11 | 0.000 | 0.01% | 0.01% | s10, s11 | s10, s11 | 94 | 0 | Clear
Full board | 0.000 | 0.01% | 0.01% | — | — | 351 | 0 | Clear, 11 far rows
Cherokee return | 0.000 | 0.01% | 0.01% | — | — | 112 | 0 | Clear, remount verified

[Opening through S6](safari-high-night-1.jpg) · [S7 through return](safari-high-night-2.jpg)
