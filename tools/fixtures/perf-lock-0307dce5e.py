#!/usr/bin/env python3
"""Run a Studio benchmark through the FIFO queue for the legacy mkdir lock."""

import argparse
from contextlib import contextmanager
import ctypes
from datetime import datetime
import errno
import fcntl
import os
from pathlib import Path
import select
import shutil
import signal
import subprocess
import sys
import time


def rename_exclusive(source, target):
    # Ordinary rename can replace an empty legacy lock before it writes owner.
    libc = ctypes.CDLL(None, use_errno=True)
    if sys.platform == "darwin":
        status = libc.renamex_np(os.fsencode(source), os.fsencode(target), 0x4)
    elif sys.platform == "linux":
        status = libc.renameat2(-100, os.fsencode(source), -100, os.fsencode(target), 1)
    else:
        raise RuntimeError("perf-lock supports macOS and Linux")
    if status == 0:
        return True
    error = ctypes.get_errno()
    if error in (errno.EEXIST, errno.ENOTEMPTY):
        return False
    raise OSError(error, os.strerror(error), target)


def dead(entry):
    try:
        with (entry / "lease").open("rb") as lease:
            fcntl.flock(lease, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return True
    except (FileNotFoundError, BlockingIOError):
        # Missing lease means legacy or unknown ownership. Leave it alone.
        return False


class Queue:
    def __init__(self, lock):
        self.lock = lock
        self.state = lock.with_name(lock.name + ".queue")
        self.state.mkdir(parents=True, exist_ok=True)
        self.staging = self.state / "staging"

    @contextmanager
    def transaction(self):
        with (self.state / "mutex").open("ab") as mutex:
            fcntl.flock(mutex, fcntl.LOCK_EX)
            # Only a process that died in a transaction can leave these behind.
            for name in ("staging", "retired"):
                old = self.state / name
                if old.exists():
                    shutil.rmtree(old)
            if dead(self.lock):
                self.retire_holder()
            for ticket in self.tickets():
                if dead(ticket):
                    shutil.rmtree(ticket)
            yield

    def tickets(self):
        return sorted(self.state.glob("ticket-*"))

    def retire_holder(self):
        retired = self.state / "retired"
        self.lock.rename(retired)
        shutil.rmtree(retired)

    def enqueue(self, name):
        with self.transaction():
            tickets = self.tickets()
            number = int(tickets[-1].name.split("-")[1]) + 1 if tickets else 1
            ticket = self.state / f"ticket-{number:020d}"
            self.staging.mkdir()
            # The descriptor, not a PID or timestamp, proves the same process
            # is still alive. A paused process keeps its kernel lease.
            lease = (self.staging / "lease").open("xb")
            try:
                fcntl.flock(lease, fcntl.LOCK_EX)
                since = datetime.now().astimezone().isoformat(timespec="seconds")
                (self.staging / "owner").write_text(f"{name} since {since}\n")
                self.staging.rename(ticket)
            except BaseException:
                lease.close()
                raise
            return ticket, lease

    def list(self):
        with self.transaction():
            try:
                holder = (self.lock / "owner").read_text().strip()
            except FileNotFoundError:
                holder = "unknown legacy holder" if self.lock.exists() else "none"
            print(f"Holding: {holder}")
            for ticket in self.tickets():
                print(f"Waiting: {(ticket / 'owner').read_text().strip()}")


def guard(command, cancelled):
    """Keep the lease until the command stops, even if its wrapper is killed."""
    if cancelled():
        return 1
    reader, writer = os.pipe()
    guardian = os.fork()
    if guardian == 0:
        os.close(writer)
        status = 1
        try:
            # This process inherits the lease from run(). Keep the guardian
            # outside the wrapper's terminal group and the lease out of exec.
            os.setsid()
            # EOF before launch means the wrapper died between fork and exec.
            if not select.select([reader], [], [], 0)[0]:
                child = subprocess.Popen(command, start_new_session=True)
                while child.poll() is None:
                    if select.select([reader], [], [], 0.2)[0]:
                        try:
                            os.killpg(child.pid, signal.SIGTERM)
                            child.wait(timeout=2)
                        except subprocess.TimeoutExpired:
                            os.killpg(child.pid, signal.SIGKILL)
                        except ProcessLookupError:
                            pass
                        break
                code = child.wait()
                status = code if code >= 0 else 128 - code
        except OSError as error:
            print(error, file=sys.stderr, flush=True)
        finally:
            os._exit(status)

    os.close(reader)
    try:
        while not cancelled():
            pid, status = os.waitpid(guardian, os.WNOHANG)
            if pid:
                return os.waitstatus_to_exitcode(status)
            time.sleep(0.1)
    finally:
        os.close(writer)
    os.waitpid(guardian, 0)
    return 1


def run(queue, name, command):
    interrupted = 0

    def interrupt(sig, _frame):
        nonlocal interrupted
        interrupted = sig

    signal.signal(signal.SIGINT, interrupt)
    signal.signal(signal.SIGTERM, interrupt)
    ticket, lease = queue.enqueue(name)
    acquired = False
    try:
        while not interrupted:
            with queue.transaction():
                acquired = queue.tickets()[0] == ticket and rename_exclusive(ticket, queue.lock)
            if acquired:
                result = guard(command, lambda: interrupted)
                return 128 + interrupted if interrupted else result
            time.sleep(0.25)
        return 128 + interrupted
    finally:
        with lease, queue.transaction():
            if acquired:
                queue.retire_holder()
            else:
                shutil.rmtree(ticket)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--path", type=Path, default=os.environ.get("PERF_LOCK_PATH", "~/Developer/perf.lock"))
    actions = parser.add_subparsers(dest="action", required=True)
    actions.add_parser("list")
    run_parser = actions.add_parser("run")
    run_parser.add_argument("--name", required=True)
    run_parser.add_argument("command", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    queue = Queue(args.path.expanduser().resolve())
    if args.action == "list":
        queue.list()
        return 0
    command = args.command[1:] if args.command[:1] == ["--"] else args.command
    if not command or not args.name.strip() or "\n" in args.name or "\r" in args.name:
        run_parser.error("supply a one-line --name and a command")
    return run(queue, args.name, command)


if __name__ == "__main__":
    sys.exit(main())
