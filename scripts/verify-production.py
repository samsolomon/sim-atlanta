"""Check that live trains are up and that the deployed public assets match this build.

Live buses are checked too: it fails when buses are reporting and none of them has a routeId (the
deployed bus-routes.json no longer matches MARTA's feed). No live buses at all is not a failure.

Copy to a release's smoke/ directory and run python3 smoke/verify-production.py from the extracted
release directory, or pass the dist directory as the argument. The rail check runs first and needs no
dist. Any check failing exits nonzero.

Right after a deploy, edge locations can serve a mix of old and new files for a minute or so
(stale HTML, 404s on new hashed assets). Mismatches and fetch failures are therefore retried
with backoff for up to RETRY_SECONDS, and for at least MIN_ROUNDS however long a round takes, before
they count as failures; the summary reports how many rounds it took and which files only settled late.
A transfer that fails, stalls or arrives short is also refetched at once, from nothing: curl's own
--retry writes to stdout, which keeps the first try's bytes and reads as a hash mismatch.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import hashlib
import json
import re
import sys
import tempfile
import time
from urllib.parse import quote

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / 'web/dist'
host = 'https://atlanta.solomon.io/'
RETRY_SECONDS = 180
RAIL_RETRY_SECONDS = 60
MIN_ROUNDS = 3
TRANSFER_TRIES = 3
# A transfer under STALL_BYTES a second for STALL_SECONDS is abandoned and tried again.
STALL_BYTES = 10_000
STALL_SECONDS = 20


class Transfer(Exception):
    """A download that did not complete: nothing is known about the deployed bytes."""


def fetch(path, size):
    """The deployed bytes of `path`, whose local copy is `size` bytes long."""
    problem = ''
    for _ in range(TRANSFER_TRIES):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / 'body'
            code = subprocess.run(['curl', '--fail', '--silent', '--show-error', '--location',
                                   '--connect-timeout', '10', '--speed-limit', str(STALL_BYTES),
                                   '--speed-time', str(STALL_SECONDS), '--max-time', str(60 + size // 50_000),
                                   '-H', 'Cache-Control: no-cache', '--output', str(target), host + quote(path)]).returncode
            if code:
                problem = f'fetch failed (curl exit {code})'
                if code == 22:  # An HTTP error status: the round loop's backoff handles it.
                    break
                continue
            body = target.read_bytes() if target.exists() else b''
        if len(body) >= size:
            return body
        # Short but "successful": either cut off on the way or an older, smaller file.
        problem = None
    if problem is None:
        return body
    raise Transfer(problem)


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


def bus_problem():
    """One look at the live bus endpoint: (None, buses) when it answers, else (reason, None)."""
    try:
        out = subprocess.check_output(['curl', '--fail', '--silent', '--location', '--max-time', '30',
                                       '-H', 'Cache-Control: no-cache', host + 'api/marta/bus'])
        feed = json.loads(out)
    except subprocess.CalledProcessError as e:
        return f'request failed (curl exit {e.returncode})', None
    except ValueError:
        return 'not JSON', None
    if not (isinstance(feed, dict) and feed.get('source') == 'marta-bus-rt' and isinstance(feed.get('buses'), list)):
        return 'unexpected response shape', None
    return None, feed['buses']


def check_buses():
    """False only when buses are reporting and none has a route. Retries, so an old edge copy can expire."""
    deadline = time.monotonic() + RAIL_RETRY_SECONDS
    while True:
        problem, buses = bus_problem()
        routed = sum(1 for b in buses or [] if b.get('routeId'))
        if (not problem and (routed or not buses)) or time.monotonic() >= deadline:
            break
        time.sleep(10)
    if problem:
        print(f'WARNING MARTA bus routes NOT CHECKED: /api/marta/bus {problem}', flush=True)
        return True
    if not buses:
        print('MARTA bus: no live buses, so routes were not checked. This is not a failure.', flush=True)
        return True
    if not routed:
        print(f'FAIL NO BUS HAS A ROUTE: {len(buses)} live buses, none with a routeId (check data/ga/bus-routes.json).', flush=True)
        return False
    print(f'MARTA bus is up: {len(buses)} live buses, {routed} with a route.', flush=True)
    return True


def check(file):
    """Return None when the deployed copy matches, else a short reason."""
    name = file.relative_to(root).as_posix()
    local = file.read_bytes()
    try:
        remote = fetch('' if name == 'index.html' else name, len(local))
    except Transfer as e:
        return f'{name}: {e}'
    if hashlib.sha256(remote).digest() != hashlib.sha256(local).digest():
        short = f' ({len(remote)} of {len(local)} bytes)' if len(remote) < len(local) else ''
        return f'{name}: hash mismatch{short}'
    return None


def check_assets():
    # _headers holds Cloudflare's header rules (share-clip.mjs); it is never served.
    files = [p for p in root.rglob('*') if p.is_file() and p != root / '_headers' and not any(s.startswith('.') for s in p.relative_to(root).parts)]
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
        if time.monotonic() >= deadline and rounds >= MIN_ROUNDS:
            for _, reason in failed:
                print('FAIL', reason)
            raise SystemExit(f'{len(failed)} of {len(files)} public assets still differ after {rounds} rounds')
        late.update(f.relative_to(root).as_posix() for f, _ in failed)
        print(f'round {rounds}: {len(failed)} not settled yet ({failed[0][1]}{", ..." if len(failed) > 1 else ""}); retrying in {delay} s')
        pending = [f for f, _ in failed]
        time.sleep(delay)
        delay = min(delay * 2, 40)
    note = f' after {rounds} rounds (settled late: {", ".join(sorted(late))})' if late else ''
    print(f'{len(files)} public assets match{note}.')


if __name__ == '__main__':
    rail_up = check_rail()
    buses_routed = check_buses()
    try:
        check_assets()
    finally:
        # Last as well as first, so they aren't lost above the asset rounds.
        if not rail_up:
            print('FAIL LIVE TRAINS ARE DOWN (see the rail line above).')
        if not buses_routed:
            print('FAIL NO BUS HAS A ROUTE (see the bus line above).')
    if not (rail_up and buses_routed):
        raise SystemExit(1)
