#!/usr/bin/env python3
"""JMC monthly voting summary. Read-only VoteListener NBT; no private vote fields leave the host."""
import argparse
import ast
import collections
import datetime as dt
import gzip
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import tempfile
import threading
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

WORLD = Path("/home/amp/.ampdata/instances/JMCSurvival01/Minecraft/world")
VOTES = WORLD / "votes.dat"
TZ = ZoneInfo("America/New_York")
MAX_NBT = 32 * 1024 * 1024
# One-time administrator-approved credits for votes lost before the port fix.
# RynoRunner's missing PMC vote is confirmed; the other PMC credits are estimated.
CREDITS = {"2026-12": {
    "spookip": 6, "Chrisable": 4, "Lamplad": 3, "GujuG9": 3,
    "Mr_Whalter": 3, "BaconBro_22": 3, "RynoRunner": 1,
}}
SERVICES = {"mcsl", "minecraftservers.org", "planetminecraft.com"}
VALID_NAME = re.compile(r"[A-Za-z0-9_]{1,16}\Z")
LOCK = threading.Lock()
CACHE = {}
# No IP addresses, UUIDs, or exact per-vote timestamps are serialized to the API.

class NBT:
    def __init__(self, data):
        self.data = memoryview(data)
        self.pos = 0

    def take(self, n):
        if n < 0 or self.pos + n > len(self.data):
            raise ValueError("Invalid NBT length")
        result = self.data[self.pos:self.pos+n]
        self.pos += n
        return result

    def num(self, fmt):
        return struct.unpack(">" + fmt, self.take(struct.calcsize(">" + fmt)))[0]

    def string(self):
        return bytes(self.take(self.num("H"))).decode("utf-8", errors="replace")

    def payload(self, tag, depth=0):
        if depth > 64:
            raise ValueError("NBT nesting limit exceeded")
        if tag in (1, 2, 3, 4, 5, 6):
            return self.num({1:"b",2:"h",3:"i",4:"q",5:"f",6:"d"}[tag])
        if tag in (7, 11, 12):
            self.take(self.num("i") * {7:1,11:4,12:8}[tag])
            return None
        if tag == 8:
            return self.string()
        if tag == 9:
            kind, length = self.num("B"), self.num("i")
            if length < 0 or length > 1_000_000 or (length and kind == 0):
                raise ValueError("Invalid NBT list")
            return [self.payload(kind, depth+1) for _ in range(length)]
        if tag == 10:
            result = {}
            while True:
                kind = self.num("B")
                if kind == 0:
                    return result
                name = self.string()
                result[name] = self.payload(kind, depth+1)
        raise ValueError("Unsupported NBT tag")

    def read(self):
        if self.num("B") != 10:
            raise ValueError("Expected NBT compound")
        self.string()
        root = self.payload(10)
        if self.pos != len(self.data):
            raise ValueError("Unexpected trailing NBT data")
        return root

def read_votes(path):
    with path.open("rb") as file:
        with gzip.GzipFile(fileobj=file) as zipped:
            data = zipped.read(MAX_NBT + 1)
    if len(data) > MAX_NBT:
        raise ValueError("Vote data exceeds size limit")
    root = NBT(data).read()
    if not isinstance(root.get("players"), dict):
        raise ValueError("Unexpected VoteListener data format")
    return root

def vote_time(value):
    try:
        n = int(value)
        if n >= 10**12:
            n /= 1000
        return dt.datetime.fromtimestamp(n, TZ)
    except (ValueError, TypeError, OverflowError, OSError):
        return None

def valid_name(name):
    return isinstance(name, str) and VALID_NAME.fullmatch(name) and name.lower() != "pmc"

def aggregate(root, month):
    counts = collections.Counter()
    names = {}
    recorded = set()
    def add(vote):
        if not isinstance(vote, dict):
            return
        name = vote.get("username")
        timestamp = vote_time(vote.get("timeStamp"))
        service = vote.get("serviceName")
        if not valid_name(name) or not timestamp or timestamp.strftime("%Y-%m") != month:
            return
        if not isinstance(service, str) or service.strip().lower() not in SERVICES:
            return
        key = name.lower()
        identity = (key, service.strip().lower(), timestamp.timestamp())
        if identity in recorded:
            return
        recorded.add(identity)
        names[key] = name
        counts[key] += 1
    for player in root["players"].values():
        if isinstance(player, dict):
            # unprocessedVotes is a reward queue, already represented in votes.
            for vote in player.get("votes", []):
                add(vote)
    for name, credit in CREDITS.get(month, {}).items():
        key = name.lower()
        names.setdefault(key, name)
        counts[key] += credit
    return [{"name": names[key], "votes": count} for key, count in sorted(
        counts.items(), key=lambda item: (-item[1], item[0])) if count > 0]

def snapshot(path=VOTES, now=None):
    now = now or dt.datetime.now(TZ)
    month = now.astimezone(TZ).strftime("%Y-%m")
    with LOCK:
        stat = path.stat()
        key = (str(path), stat.st_ino, stat.st_mtime_ns, stat.st_size, month)
        if CACHE.get("key") != key:
            players = aggregate(read_votes(path), month)
            # Freeze only computed totals; expose no raw NBT.
            CACHE.update(key=key, players=players)
        return {"month": month,
                "updated_at": now.astimezone(dt.timezone.utc).isoformat(),
                "players": CACHE["players"]}

def serve_votes(handler):
    """Return True only for our endpoint, otherwise let the original API handle it."""
    if urlsplit(handler.path).path != "/api/votes":
        return False
    try:
        body = json.dumps(snapshot(), separators=(",", ":")).encode()
        status = 200
    except (OSError, ValueError, EOFError, TypeError, struct.error):
        body = b'{"error":"Vote totals temporarily unavailable"}'
        status = 503
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.send_header("Cache-Control", "public, max-age=30" if status == 200 else "no-store")
    handler.send_header("X-Content-Type-Options", "nosniff")
    handler.send_header("Content-Length", str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)
    return True

def patch_api(source):
    tree = ast.parse(source)
    candidates = [method for cls in tree.body if isinstance(cls, ast.ClassDef)
                  for method in cls.body if isinstance(method, ast.FunctionDef) and method.name == "do_GET"]
    if len(candidates) != 1:
        raise RuntimeError("Expected exactly one existing HTTP do_GET handler; no changes made.")
    method = candidates[0]
    if "from jmc_votes import serve_votes" in ast.get_source_segment(source, method):
        return source
    if not method.args.args or method.args.args[0].arg != "self":
        raise RuntimeError("Unsupported handler signature; no changes made.")
    statements = method.body
    if isinstance(statements[0], ast.Expr) and isinstance(statements[0].value, ast.Constant) and isinstance(statements[0].value.value, str):
        statements = statements[1:]
    if not statements:
        raise RuntimeError("Empty handler; no changes made.")
    lines = source.splitlines(keepends=True)
    i = statements[0].lineno - 1
    if i == method.lineno - 1:
        raise RuntimeError("Single-line handler unsupported; no changes made.")
    indent = re.match(r"[ \t]*", lines[i]).group(0)
    unit = "\t" if "\t" in indent else "    "
    lines[i:i] = [indent + "from jmc_votes import serve_votes\n",
                  indent + "if serve_votes(self):\n",
                  indent + unit + "return\n"]
    updated = "".join(lines)
    compile(updated, "api.py", "exec")
    return updated

def atomic_write(path, data, mode):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as out:
        tmp = Path(out.name)
        try:
            out.write(data)
            out.flush()
            os.fsync(out.fileno())
            os.chmod(tmp, mode)
            if path.exists():
                stat = path.stat()
                os.chown(tmp, stat.st_uid, stat.st_gid)
            os.replace(tmp, path)
        finally:
            if tmp.exists():
                tmp.unlink()

def install():
    if os.geteuid() != 0:
        raise RuntimeError("Run installer with sudo/root.")
    api = Path("/opt/jmc-stats/api.py")
    module = api.with_name("jmc_votes.py")
    service = "jmc-stats-api.service"
    # Validate real NBT and existing API before modifying anything.
    data = snapshot()
    previous_api = api.read_bytes()
    updated_api = patch_api(previous_api.decode())
    module_bytes = Path(__file__).read_bytes()
    compile(module_bytes, str(module), "exec")
    subprocess.run(["systemctl", "is-active", "--quiet", service], check=True)
    backup = api.with_name("api.py.before-votes." + dt.datetime.now().strftime("%Y%m%d-%H%M%S-%f"))
    shutil.copy2(api, backup)
    old_module = module.read_bytes() if module.exists() else None
    print("Validated monthly vote file:", data["month"], sum(p["votes"] for p in data["players"]), "votes")
    try:
        atomic_write(module, module_bytes, 0o644)
        atomic_write(api, updated_api.encode(), backup.stat().st_mode & 0o777)
        subprocess.run(["systemctl", "restart", service], check=True)
        # Check both the old and new endpoints; restore the original files if either fails.
        from urllib.request import urlopen
        import time
        for _ in range(15):
            try:
                with urlopen("http://127.0.0.1:8101/api/votes", timeout=5) as response:
                    result = json.load(response)
                    if result.get("month") != data["month"]:
                        raise RuntimeError("Vote endpoint returned invalid month")
                with urlopen("http://127.0.0.1:8101/api/stats", timeout=5) as response:
                    if response.status != 200:
                        raise RuntimeError("Original stats endpoint unavailable")
                break
            except Exception:
                time.sleep(1)
        else:
            raise RuntimeError("API verification failed")
    except Exception:
        atomic_write(api, previous_api, backup.stat().st_mode & 0o777)
        if old_module is not None:
            atomic_write(module, old_module, 0o644)
        elif module.exists():
            module.unlink()
        subprocess.run(["systemctl", "restart", service], check=False)
        raise
    print("Live vote endpoint ready: https://stats.justminecraft.org/api/votes")
    print("Backup:", backup)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--install", action="store_true", help="Add endpoint to existing JMC stats API")
    parser.add_argument("--file", type=Path, default=VOTES, help="Inspect a local vote file without installing")
    parser.add_argument("--month", help="Inspect a specific YYYY-MM month")
    args = parser.parse_args()
    if args.install:
        install()
    else:
        now = dt.datetime.strptime(args.month, "%Y-%m").replace(tzinfo=TZ) if args.month else None
        print(json.dumps(snapshot(args.file, now), indent=2))
