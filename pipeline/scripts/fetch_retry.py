"""Reads one public URL, trying again when the server or the connection fails.

The same rule as pipeline/src/download.rs: six attempts. HTTP 429 and 5xx, a failed connection, a
timeout and a body that breaks off are tried again. Any other HTTP error fails at once.
"""
import http.client
import sys
import time
import urllib.error
import urllib.request

WAITS = (5, 10, 20, 40, 60)  # seconds before each further attempt
CAP = 60  # longest Retry-After honoured, in seconds


def read(url, timeout, waits=WAITS, cap=CAP):
    request = urllib.request.Request(url, headers={"User-Agent": "sim-atlanta-pipeline"})
    for attempt in range(len(waits) + 1):
        after = ""
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            again, problem = error.code == 429 or error.code >= 500, f"HTTP {error.code} {error.reason}"
            after = (error.headers.get("Retry-After") or "").strip()
            error.close()
        except (OSError, http.client.IncompleteRead) as error:  # URLError and timeouts are OSErrors
            again, problem = True, repr(error)
        if not again or attempt == len(waits):
            raise RuntimeError(f"GET {url} failed (attempts: {attempt + 1}): {problem}")
        wait = max(waits[attempt], min(int(after), cap) if after.isdecimal() else 0)
        print(f"  retrying {url.split('?')[0]} in {wait} s: {problem}", file=sys.stderr)
        time.sleep(wait)
