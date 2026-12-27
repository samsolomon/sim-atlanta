import contextlib
import io
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer

import fetch_retry

NOW = (0,) * 5
OK = (200, {"Content-Length": "8"}, b"complete")
CUT = (200, {"Content-Length": "8"}, b"comp")
UNAVAILABLE = (503, {"Content-Length": "0"}, b"")


class FetchRetry(unittest.TestCase):
    def serve(self, *replies):
        """Answers each request with the next reply and then the last one for good."""
        self.seen = seen = []

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                status, headers, body = replies[min(len(seen), len(replies) - 1)]
                seen.append(time.monotonic())
                self.send_response(status)
                for name, value in headers.items():
                    self.send_header(name, value)
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *args):
                pass

        server = HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=server.serve_forever, args=(0.01,), daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        return f"http://127.0.0.1:{server.server_port}/file"

    def read(self, url, **options):
        with contextlib.redirect_stderr(io.StringIO()):
            return fetch_retry.read(url, 10, **{"waits": NOW, **options})

    def test_a_503_then_a_200_succeeds(self):
        self.assertEqual(self.read(self.serve(UNAVAILABLE, OK)), b"complete")
        self.assertEqual(len(self.seen), 2)

    def test_a_404_is_tried_once(self):
        url = self.serve((404, {"Content-Length": "0"}, b""), OK)
        with self.assertRaisesRegex(RuntimeError, f"{url}.*404"):
            self.read(url)
        self.assertEqual(len(self.seen), 1)

    def test_an_endless_503_fails_with_the_url_and_status_after_six_attempts(self):
        self.assertEqual(len(fetch_retry.WAITS), len(NOW))
        url = self.serve(UNAVAILABLE)
        with self.assertRaisesRegex(RuntimeError, f"{url}.*503"):
            self.read(url)
        self.assertEqual(len(self.seen), 6)

    def test_a_body_that_breaks_off_is_retried(self):
        self.assertEqual(self.read(self.serve(CUT, OK)), b"complete")
        self.assertEqual(len(self.seen), 2)
        with self.assertRaisesRegex(RuntimeError, "IncompleteRead"):
            self.read(self.serve(CUT))
        self.assertEqual(len(self.seen), 6)

    def test_a_429_waits_for_retry_after_up_to_the_cap(self):
        self.read(self.serve((429, {"Retry-After": "30", "Content-Length": "0"}, b""), OK), cap=0.2)
        waited = self.seen[1] - self.seen[0]
        self.assertTrue(0.2 <= waited < 10, waited)


if __name__ == "__main__":
    unittest.main()
