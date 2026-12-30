"""Rebuild and test the inferred lane table, High paths and seated plain I-85 packet.

Run on the integrated roads tree with the road owner's kit export and both
approved pack digests. The default only compares. See docs/handoffs/opening-lane-table.md.
"""
import argparse
import csv
import gzip
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[2]
ROAD = Path('pipeline/prototypes/ga400')
SCRIPTS = Path('pipeline/scripts')
TILES = Path('web/src/city/tiles')
OUTPUTS = (ROAD/'lane-table.json', TILES/'freeway-paths.json', ROAD/'i85-plain.json.gz')


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check_packs(root, expected):
    for name, sha in expected.items():
        actual = digest(root/ROAD/f'{name}.json.gz')
        if actual != sha:
            raise ValueError(f'{name} pack changed: expected {sha}, found {actual}')


def seat_plain(path, overlay):
    # The initial plain export samples one height per post. Fit its corners
    # to the actual drawn triangles without rewriting the owner's sharp pack.
    sys.path.insert(0, str(ROOT/ROAD))
    from i85_feet import Surface, audit
    surface = Surface(overlay)
    pack = json.loads(gzip.decompress(path.read_bytes()))
    audit(surface, pack, {}, 'plain', csv.writer(sys.stdout), True)
    # Python 3.15 lowered the gzip default. Keep the road packet byte-stable.
    raw = json.dumps(pack, separators=(',', ':')).encode()
    path.write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
    audit(surface, json.loads(gzip.decompress(path.read_bytes())), {}, 'plain', csv.writer(sys.stdout), False)


def rebuild(args, stage):
    expected = {'mainline': args.mainline, 'i85': args.i85}
    check_packs(ROOT, expected)
    if args.before.resolve() == (ROOT/OUTPUTS[0]).resolve():
        raise ValueError('Keep the comparison table separate from the output')
    # The existing exporters write beside their inputs. Isolate them so a
    # failed study, stale digest or failed test cannot leave partial updates.
    for folder in (ROAD, SCRIPTS):
        shutil.copytree(ROOT/folder, stage/folder, ignore=shutil.ignore_patterns('__pycache__'))
    (stage/TILES).mkdir(parents=True)
    for folder in ('pipeline/prototypes/highway-four', 'web/src/terrain', 'web/scripts'):
        (stage/folder).symlink_to(ROOT/folder, target_is_directory=True)
    for name in ('traffic-paths.json', 'traffic-limits.json'):
        shutil.copyfile(ROOT/TILES/name, stage/TILES/name)
    for output in OUTPUTS:
        (stage/output).unlink(missing_ok=True)

    def run(*command):
        subprocess.run([sys.executable, *command], cwd=stage, check=True, timeout=120)

    print('kit', digest(args.kit), flush=True)
    run(ROAD/'lane_table.py', args.kit.resolve(), args.before.resolve())
    table = json.loads((stage/OUTPUTS[0]).read_bytes())
    if table['packs'] != expected:
        raise ValueError('Lane table does not identify both approved road packs')
    print('since', table['since'], flush=True)
    run(SCRIPTS/'freeway_paths.py')
    run(SCRIPTS/'freeway_paths.py', '--check')
    run(SCRIPTS/'traffic_limits.py', '--check')
    run(ROAD/'i85_plain.py', args.world.resolve())
    seat_plain(stage/OUTPUTS[2], args.overlay)
    subprocess.run([sys.executable, '-m', 'unittest', 'test_ga400_lanes', 'test_i85_plain', 'test_i85_feet'],
                   cwd=stage/SCRIPTS, check=True, timeout=120)
    check_packs(ROOT, expected)
    changed = []
    for output in OUTPUTS:
        print(output, digest(stage/output))
        if not (ROOT/output).exists() or digest(stage/output) != digest(ROOT/output):
            changed.append(output)
    if changed and not args.write:
        raise SystemExit('Regenerate: ' + ', '.join(map(str, changed)))
    for output in changed:
        shutil.copyfile(stage/output, ROOT/output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('kit', 'before', 'world', 'overlay'):
        parser.add_argument('--'+name, type=Path, required=True)
    for name in ('mainline', 'i85'):
        parser.add_argument('--'+name, required=True, metavar='SHA256')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--write', action='store_true', help='install changed outputs after validation')
    mode.add_argument('--check', action='store_true', help='compare without writing (default)')
    args = parser.parse_args()
    with TemporaryDirectory() as folder:
        rebuild(args, Path(folder))
