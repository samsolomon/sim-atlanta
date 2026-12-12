"""verify-production.py against a local server: transfers that are cut off or stall, real mismatches, bus routes."""
import contextlib
import importlib.util
import io
import json
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

spec = importlib.util.spec_from_file_location('verify_production', Path(__file__).with_name('verify-production.py'))
verify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verify)

BODY = bytes(range(256)) * 800  # 204,800 bytes
HELD_SECONDS = 30


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        answers = self.server.answers[self.path]
        kind, body = answers.pop(0) if len(answers) > 1 else answers[0]
        self.send_response(200)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        try:
            if kind == 'ok':
                self.wfile.write(body)
            elif kind == 'cut':  # The connection closes before Content-Length is met.
                self.wfile.write(body[:len(body) // 3])
                self.close_connection = True
            elif kind == 'stall':  # A few bytes, then nothing, with the connection held open.
                self.wfile.write(body[:100])
                self.wfile.flush()
                self.server.release.wait(HELD_SECONDS)
                self.close_connection = True
        except (BrokenPipeError, ConnectionResetError):
            pass


class VerifyTest(unittest.TestCase):
    def setUp(self):
        self.server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        self.server.daemon_threads = True
        self.server.answers, self.server.release = {}, threading.Event()
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        self.addCleanup(self.server.release.set)
        root = Path(directory.name)
        (root / 'assets').mkdir()
        (root / 'music').mkdir()
        (root / 'index.html').write_bytes(b'<html></html>')
        (root / 'music/a.mp3').write_bytes(BODY)
        self.server.answers = {'/': [('ok', b'<html></html>')]}
        saved = {k: getattr(verify, k) for k in ('root', 'host', 'RETRY_SECONDS', 'RAIL_RETRY_SECONDS', 'STALL_SECONDS')}
        self.addCleanup(lambda: [setattr(verify, k, v) for k, v in saved.items()])
        self.sleep = verify.time.sleep
        verify.time.sleep = lambda s: None if s >= 5 else self.sleep(s)
        self.addCleanup(lambda: setattr(verify.time, 'sleep', self.sleep))
        verify.root, verify.host = root, f'http://127.0.0.1:{self.server.server_address[1]}/'
        verify.RETRY_SECONDS, verify.RAIL_RETRY_SECONDS, verify.STALL_SECONDS = 0, 0, 1

    def run_quietly(self, function):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
            try:
                result = function()
            except SystemExit as e:
                result = e
        return result, out.getvalue()

    def assets(self, *answers):
        self.server.answers['/music/a.mp3'] = list(answers)
        return self.run_quietly(verify.check_assets)

    def test_cut_off_transfer_is_retried(self):
        result, out = self.assets(('cut', BODY), ('ok', BODY))
        self.assertIsNone(result, out)
        self.assertIn('2 public assets match.', out)

    def test_stalled_transfer_is_retried_from_nothing(self):
        started = time.monotonic()
        result, out = self.assets(('stall', BODY), ('ok', BODY))
        self.assertIsNone(result, out)
        # In the first round: a try appended to the last one would mismatch and settle late.
        self.assertIn('2 public assets match.', out)
        # curl gave up on the stall itself, long before the server did.
        self.assertLess(time.monotonic() - started, HELD_SECONDS / 2)

    def test_a_round_past_the_deadline_is_still_retried(self):
        # Three short transfers fill round 1; RETRY_SECONDS is already spent when it ends.
        result, out = self.assets(('cut', BODY), ('cut', BODY), ('cut', BODY), ('ok', BODY))
        self.assertIsNone(result, out)
        self.assertIn('settled late: music/a.mp3', out)

    def test_real_mismatch_fails(self):
        for wrong in (BODY[::-1], BODY[:-1], BODY + b'x'):
            result, out = self.assets(('ok', wrong))
            self.assertIsInstance(result, SystemExit, out)
            self.assertIn('FAIL music/a.mp3: hash mismatch', out)
            self.assertIn('after 3 rounds', str(result))

    def test_transfer_that_never_completes_fails(self):
        result, out = self.assets(('cut', BODY))
        self.assertIsInstance(result, SystemExit, out)
        self.assertIn('FAIL music/a.mp3: fetch failed', out)

    def buses(self, body):
        self.server.answers['/api/marta/bus'] = [('ok', body if isinstance(body, bytes) else json.dumps(body).encode())]
        return self.run_quietly(verify.check_buses)

    def test_buses_without_any_route_fail(self):
        ok, out = self.buses({'source': 'marta-bus-rt', 'fetched': 1, 'buses': [{'id': 'a'}, {'id': 'b'}]})
        self.assertFalse(ok)
        self.assertIn('FAIL NO BUS HAS A ROUTE: 2 live buses', out)

    def test_one_routed_bus_passes(self):
        ok, out = self.buses({'source': 'marta-bus-rt', 'fetched': 1, 'buses': [{'id': 'a'}, {'id': 'b', 'routeId': 'marta:route:1'}]})
        self.assertTrue(ok)
        self.assertIn('2 live buses, 1 with a route', out)

    def test_no_buses_is_not_a_failure_and_says_so(self):
        ok, out = self.buses({'source': 'marta-bus-rt', 'fetched': 1, 'buses': []})
        self.assertTrue(ok)
        self.assertIn('no live buses', out)
        self.assertIn('not a failure', out)

    def test_unreadable_bus_feed_warns(self):
        ok, out = self.buses(b'nope')
        self.assertTrue(ok)
        self.assertIn('WARNING MARTA bus routes NOT CHECKED', out)


if __name__ == '__main__':
    unittest.main()
