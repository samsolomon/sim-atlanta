# South band survey tools

The scripts behind [`docs/south-band-plan.md`](../../../south-band-plan.md). They measure only:
nothing here writes under `pipeline/` or `web/`. Results are in [`../data/`](../data/),
[`../cameras.md`](../cameras.md), [`../tiles.json`](../tiles.json), [`../extent.png`](../extent.png),
[`../survey.png`](../survey.png) and [`../beltline-extent.png`](../beltline-extent.png).

## Setup

A checkout with `pnpm data` already run (`web/public/data`), and a venv:

```sh
python3 -m venv .venv
.venv/bin/pip install numpy duckdb rasterio pyproj scipy pillow laspy lazrs shapely matplotlib
```

Run Python that reads downloads with `-I`, as below. Keep every download and output in scratch
folders outside the repo (`$S`). Lidar tiles cache under `data/raw/ept` (gitignored).

Inputs: the pinned USGS tile `USGS_1M_16_x74y374_...tif` (`$TIF`, URL in any `ground.json`) and
[`UTCMosaic2023.tif`](https://cura.design.gatech.edu/UTC/UTCMosaic2023.zip) (`$UTC`).

## Order

Run from the repo root. `$S` is a scratch folder outside the repo.

```sh
R=$PWD
D=$R/docs/log/south-band
T=$D/tools
py() { "$R/.venv/bin/python" -I -B "$@"; }   # a function: zsh does not split a variable
py $T/fetch_osm.py $R $S/osm-rows                                # one OSM snapshot per row
mkdir -p $S/osm-seam && cp $S/osm-rows/*.gz pipeline/prototypes/square-board/source/south-band.json.gz $S/osm-seam/
py $T/overture.py $R $S/overture
py $T/inventory.py $R $S/osm-rows $S/overture $TIF $S/inv $D/data/inventory.json
py $T/bus_routes.py $R $S/marta_gtfs.zip 20261203 $D/data/bus.json   # the feed pipeline/feeds.json pins
py $T/hpms.py $R $D/data/hpms.json
py $T/probe_rows.py $R $S/osm-rows $S/inv $UTC $S/staged         # terrain, context, canopy
py $T/scan_ground.py $R $TIF $S/scan
py $T/lost_deck_scan.py $R $S/scan $S/surface.npz
py $T/lost_deck_sites.py $R $S/surface.npz $S/osm-seam $S/overture/rings.json $D/data/lost-deck-sites.json
py $T/lost_deck_check.py $R $S/surface.npz $D/data/lost-deck-sites.json $D/data/lost-deck-checks.json
py $T/lost_deck_flat.py $R $S/surface.npz $S/osm-seam $S/overture/rings.json $D/data/lost-deck-flat.json
py $T/stadium.py $R $S/osm-rows $S/surface.npz $D/data/stadium.json
py $T/landmark_heights.py $R $S/osm-rows $S/surface.npz
py $T/structures.py $R $S/osm-seam $S/scan $D/data/lost-deck-sites.json $D/data/structures.json
py $T/stacked.py $R $S/osm-seam $S/surface.npz $D/data/structures.json $D/data/stacked.json $D/cameras.md
py $T/maps.py $R $S/osm-seam $S/scan $D/data/structures.json $D/data/lost-deck-sites.json $D/data/lost-deck-checks.json $D
py $T/edges.py $R $S/osm-edge                                    # needs OSM reaching z 3135
py $T/beltline.py $R $S/beltline $D/data/beltline.json $D/beltline-extent.png
```

For the committed results, `$S/osm-seam` also held an OSM snapshot of z 2700…3135, so that
structures just past the south edge (the NS rail bridge) are listed; `osm-edge` is the same idea
for `edges.py`. Fetch it with the same API 0.6 map call over that box. OSM is live: a re-run may
differ from the 2026-11-29 results.

`rows.py` holds the proposed rows. `sites.py` holds the named risk sites, banks and landmarks.

## Row cost probe

`rows_probe.bake.ts` builds the staged rows with City's own area builder in Node. It imports City
sources, so run it from a temporary copy, and time it only while holding `~/Developer/perf.lock`:

```sh
cp docs/log/south-band/tools/rows_probe.bake.ts web/scripts/zz-rows-probe.bake.ts
SOUTH_STAGED=$S/staged SOUTH_OUT=$S/row-cost.json \
  pnpm --filter web exec vitest run --config vite.bake.config.ts zz-rows-probe
rm web/scripts/zz-rows-probe.bake.ts
```

The committed `row-cost.json` has the second of three runs' counts, each new row's build time as
the median of the three, and the material lists replaced by `_materialSignaturesOnlyInNewRows`.
