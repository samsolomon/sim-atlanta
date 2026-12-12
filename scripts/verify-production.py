"""Check that live trains are up and that the deployed public assets match this build.

Copy to a release's smoke/ directory and run python3 smoke/verify-production.py from the extracted
release directory, or pass the dist directory as the argument. The rail check runs first and needs no
dist. Either check failing exits nonzero.

Right after a deploy, edge locations can serve a mix of old and new files for a minute or so
(stale HTML, 404s on new hashed assets). Mismatches and fetch failures are therefore retried
with backoff for up to RETRY_SECONDS before they count as failures; the summary reports how many
rounds it took and which files only settled late.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import hashlib
import json
import re
import sys
import time
from urllib.parse import quote

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / 'web/dist'
host = 'https://atlanta.solomon.io/'
RETRY_SECONDS = 180
RAIL_RETRY_SECONDS = 60


def fetch(path):
    return subprocess.check_output(['curl', '--fail', '--silent', '--show-error', '--location', '--retry', '2',
                                    '--max-time', '30', '-H', 'Cache-Control: no-cache', host + quote(path)])


def rail_problem():
    """One look at the live rail endpoint: (None, feed) when it is up, else (reason, None)."""
    try:
        out = subprocess.check_output(['curl', '--silent', '--location', '--max-time', '30', '-H', 'Cache-Control: no-cache',
                                       '--write-out', '\n%{http_code}', host + 'api/marta/rail'])
    except subprocess.CalledProcessError as e:
        return f'request failed (curl exit {e.returncode})', None
    body, status = out.decode('utf-8', 'replace').rsplit('\n', 1)
    try:
        feed = json.loads(body)
    except ValueError:
        return f'HTTP {status}, not JSON', None
    if status != '200':
        error = str(feed.get('error', 'no error text') if isinstance(feed, dict) else 'no error text')
        # Outside the f-string: Python before 3.12 cannot parse backslashes inside its braces.
        error = re.sub(r'(?i)apikey=[^&\s"]+', 'apiKey=REDACTED', error)[:200]
        return f'HTTP {status}: {error}', None
    if not (isinstance(feed, dict) and feed.get('source') == 'marta-rail-rt' and isinstance(feed.get('trains'), list)
            and isinstance(feed.get('fetched'), (float, int))):
        return 'HTTP 200, unexpected response shape', None
    return None, feed


def check_rail():
    """True when live rail is up. Retries, so an old edge copy can expire after a deploy."""
    deadline = time.monotonic() + RAIL_RETRY_SECONDS
    while True:
        problem, feed = rail_problem()
        if not problem or time.monotonic() >= deadline:
            break
        time.sleep(10)
    if problem:
        print(f'FAIL LIVE TRAINS ARE DOWN: /api/marta/rail {problem}', flush=True)
        return False
    trains = feed['trains']
    undated = sum(1 for t in trains if t.get('at') is None)
    print(f'MARTA rail is up: {len(trains)} live trains, {undated} without a report time.')
    if not trains:
        print('WARNING no live trains. Expected only when MARTA rail is not running; otherwise check IS_REALTIME upstream.')
    elif undated == len(trains):
        print('WARNING no train has a report time: MARTA may have changed the EVENT_TIME format.')
    return True


def check(file):
    """Return None when the deployed copy matches, else a short reason."""
    name = file.relative_to(root).as_posix()
    try:
        remote = fetch('' if name == 'index.html' else name)
    except subprocess.CalledProcessError as e:
        return f'{name}: fetch failed (curl exit {e.returncode})'
    if hashlib.sha256(remote).digest() != hashlib.sha256(file.read_bytes()).digest():
        return f'{name}: hash mismatch'
    return None


def check_assets():
    files = [p for p in root.rglob('*') if p.is_file() and not any(s.startswith('.') for s in p.relative_to(root).parts)]
    if not (root / "index.html").is_file() or not (root / "assets").is_dir():
        raise SystemExit(f"No release dist at {root}")
    pending, late, rounds = list(files), set(), 0
    deadline = time.monotonic() + RETRY_SECONDS
    delay = 5
    while True:
        rounds += 1
        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(pool.map(check, pending))
        failed = [(f, r) for f, r in zip(pending, results) if r]
        if not failed:
            break
        if time.monotonic() >= deadline:
            for _, reason in failed:
                print('FAIL', reason)
            raise SystemExit(f'{len(failed)} of {len(files)} public assets still differ after {RETRY_SECONDS} s ({rounds} rounds)')
        late.update(f.relative_to(root).as_posix() for f, _ in failed)
        print(f'round {rounds}: {len(failed)} not settled yet ({failed[0][1]}{", ..." if len(failed) > 1 else ""}); retrying in {delay} s')
        pending = [f for f, _ in failed]
        time.sleep(delay)
        delay = min(delay * 2, 40)
    note = f' after {rounds} rounds (settled late: {", ".join(sorted(late))})' if late else ''
    print(f'{len(files)} public assets match{note}.')


if __name__ == '__main__':
    rail_up = check_rail()
    try:
        check_assets()
    finally:
        # Last as well as first, so it isn't lost above the asset rounds.
        if not rail_up:
            print('FAIL LIVE TRAINS ARE DOWN (see the rail line above).')
    if not rail_up:
        raise SystemExit(1)
