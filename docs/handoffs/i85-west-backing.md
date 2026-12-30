# I-85 west backing · 30 December 2026

Squares owner · `samsolomon/i85-west-backing` on `a03a1a813` · Refs #1309

**R85 needs a separate visitor fix.** Production main with the strip off
showed the square end on both tiers at 1850,-6380,60,47,300 and from the
west at 150 m. East S1 was present without the near R16 row. This branch
keeps the backing and its preparation behind the strip switch. The
visitor build scan found zero leaks in 46 outputs.

On strip builds S1 requests R16 before publishing either its near or far
deck. R16 can switch between near and far without holding both near rows.
A permanent failure or two transient failures still let S1 through against
white. Transient failures can retry later.

The inferred west profile replaces three flat bridge records in R16.
It carries both treads, outside faces, white edges, yellow median stripes
and four dashed dividers per direction. The 28 cm stripes follow the
oblique seam. Each direction continues its own 3 m dash and 9 m gap.
The geometry test compares the phase against the near packet. The full
stretch fits the existing mass draw on both tiers. Paint adds 486 triangles
and 45,480 B. The complete addition costs 536 triangles and 48,684 B
across CPU and GPU, with no new draw or program.

## Fresh spring returns

Ran `pnpm data:bake`, rebuilt the opening candidate with strip pin
`9972984e` and replayed 30 March 2027 at 18:02:22 UTC. Columns give
independent admission peaks and program counts. Traffic was active on High
and disabled on Low.

| Return | Bytes | Triangles | Draws | Programs |
| --- | ---: | ---: | ---: | ---: |
| Low east | 92,950,670 | 1,498,070 | 187 | 82 |
| Low west | 102,610,772 | 1,485,739 | 208 | 83 |
| High east | 181,045,530 | 1,955,484 | 186 | 97 |
| High west | 200,024,148 | 2,521,836 | 218 | 98 |

Low east had 1,930 triangles left at x 2000, z −5320. Both west routes
used every allowed program. No ceiling changed. Type checking and 102
focused tests passed. Rebuild the strip candidate to deploy.

In eight full-size stills at 12:09 and 21:00, the I-85 deck and paint
continue across x 1800. Night contrast is low. The near parapets still
end at the change of detail. The shorter parallel bridge to the right
is separate. In 111 daytime samples per tier from x 1860 to 1590 and
back, each side had either its near or far row. Sampling cannot rule out
a missed frame between captures. No phone or live deployment check.
