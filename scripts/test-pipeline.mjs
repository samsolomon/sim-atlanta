// Python checks for the building-part extraction and terrain transport baking, run by `pnpm test`.
// They need the repository .venv (see README). Without it they are skipped loudly.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const python = new URL('../.venv/bin/python', import.meta.url).pathname;
if (!existsSync(python)) {
  // Releases run with PIPELINE_TESTS=strict (`pnpm test:release`) and must never skip.
  if (process.env.PIPELINE_TESTS === 'strict') {
    console.error('\n✖ PIPELINE_TESTS=strict: no .venv, so the pipeline checks cannot run. Create it per README.\n');
    process.exit(1);
  }
  console.warn('\n⚠️  SKIPPED pipeline checks: no .venv. Create it per README to test building-part extraction.\n');
  process.exit(0);
}
const run = (args, dir = '../pipeline/scripts/') => {
  const r = spawnSync(python, args, { stdio: 'inherit', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, cwd: new URL(dir, import.meta.url).pathname });
  if (r.error) throw r.error;
  if (r.status !== 0) process.exit(r.status ?? 1);
};
run(['-m', 'unittest', 'test_building_parts']);
// Freight centreline smoothing and surface-way baking (terrain_transport.py).
run(['-m', 'unittest', 'test_terrain_transport']);
run(['-m', 'unittest', 'test_tile_world']);
// The weekly feed watcher (.github/workflows/feeds.yml).
run(['-m', 'unittest', 'test_feed_watch']);
// The pinned aerial fetch (aerial.py).
run(['-m', 'unittest', 'test_aerial']);
// Retried downloads (fetch_retry.py). The Rust copy of the rule has its own tests.
run(['-m', 'unittest', 'test_fetch_retry']);
// The Capitol Gateway lid re-baselines only the gate's Capitol site (docs/connector-interchanges.md).
run(['-m', 'unittest', 'test_gate_sites']);
// The height join of the rows south of today's board.
run(['-m', 'unittest', 'test_south_rows']);
// The strip's atlas-pool and tile checks (web/scripts/tiles).
run(['-m', 'unittest', 'test_tile_strip', 'test_tile_ns_paint']);
run(['-m', 'unittest', 'test_strip_street_spots', 'test_strip_pools']);
// Strip shells that modelled landmarks replace (tile_strip_skip.json).
run(['-m', 'unittest', 'test_tile_skip']);
run(['-m', 'unittest', 'test_tile_lid']);
// The strip ground seated under GA 400 and the open MARTA track.
run(['-m', 'unittest', 'test_tile_ground']);
run(['-m', 'unittest', 'test_ga400_mainline']);
run(['-m', 'unittest', 'test_ga400_decks']);
run(['-m', 'unittest', 'test_ga400_arms']);
run(['-m', 'unittest', 'test_strip_road', 'test_strip_junctions', 'test_lenox_west']);
run(['-m', 'unittest', 'test_ga400_i85', 'test_i85_feet', 'test_i85_plain']);
run(['-m', 'unittest', 'test_ga400_ramps']);
run(['-m', 'unittest', 'test_ga13', 'test_ramp_links'], '../pipeline/prototypes/ga400/');
run(['-m', 'unittest', 'test_ga400_lanes']);
run(['-m', 'unittest', 'test_tile_drawn']);
// The release check: retried transfers, real mismatches and unrouted live buses.
run(['-m', 'unittest', 'test_verify_production'], './');
// Every committed OSM board context must match what the extractor produces now.
run(['rebake_buildings.py', '--check']);
