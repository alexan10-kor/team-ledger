#!/usr/bin/env python3
# input: a claim (task name, branch, files, device) and the shared claim ledger (.close_out/claims.json)
# output: claim or refusal; names the session already holding the branch, file or device
"""Session lock: two AI sessions must not edit the same branch, file or test device at once.

Run `claim` when a session starts work that changes code, `release` when it ends,
and `show` before opening another session. A claim older than --stale-hours (default 12)
is treated as abandoned and shown as stale instead of blocking.

Usage:
    python3 session_lock.py claim --name "login copy" --branch feat/login --files app/Login.swift --device "iPhone 16"
    python3 session_lock.py release --name "login copy"
    python3 session_lock.py show
    python3 session_lock.py --selftest
"""
import argparse
import json
import os
import sys
import tempfile
import time

DEFAULT_LEDGER = os.path.join(".close_out", "claims.json")


def load(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return []


def save(path, claims):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(claims, f, ensure_ascii=False, indent=1)
    os.replace(tmp, path)


def overlaps(new, other):
    found = []
    if new.get("branch") and new["branch"] == other.get("branch"):
        found.append(f"branch {new['branch']}")
    shared = set(new.get("files", [])) & set(other.get("files", []))
    if shared:
        found.append("files " + ", ".join(sorted(shared)))
    if new.get("device") and new["device"] == other.get("device"):
        found.append(f"device {new['device']}")
    return found


def claim(path, new, stale_hours, now=None):
    now = now or time.time()
    claims = load(path)
    for other in claims:
        if other["name"] == new["name"]:
            continue
        if now - other["time"] > stale_hours * 3600:
            continue
        hit = overlaps(new, other)
        if hit:
            return f"refused: '{other['name']}' holds {'; '.join(hit)} (since {time.strftime('%m-%d %H:%M', time.localtime(other['time']))})"
    claims = [c for c in claims if c["name"] != new["name"]] + [dict(new, time=now)]
    save(path, claims)
    return f"claimed: {new['name']}"


def release(path, name):
    claims = load(path)
    left = [c for c in claims if c["name"] != name]
    save(path, left)
    return f"released: {name}" if len(left) < len(claims) else f"no claim named {name}"


def show(path, stale_hours, now=None):
    now = now or time.time()
    lines = []
    for c in load(path):
        tag = " (stale)" if now - c["time"] > stale_hours * 3600 else ""
        lines.append(f"{c['name']}{tag}: branch={c.get('branch') or '-'} device={c.get('device') or '-'} files={', '.join(c.get('files', [])) or '-'}")
    return "\n".join(lines) or "no claims"


def selftest():
    failed = []
    with tempfile.TemporaryDirectory() as d:
        path = os.path.join(d, "claims.json")
        t0 = 1_000_000.0
        if not claim(path, {"name": "a", "branch": "feat/x", "files": ["f1"], "device": "phone"}, 12, t0).startswith("claimed"):
            failed.append("first claim")
        if not claim(path, {"name": "b", "branch": "feat/y", "files": ["f1"], "device": ""}, 12, t0 + 60).startswith("refused"):
            failed.append("shared file should be refused")
        if not claim(path, {"name": "c", "branch": "feat/z", "files": ["f2"], "device": "tablet"}, 12, t0 + 60).startswith("claimed"):
            failed.append("disjoint claim should pass")
        if not claim(path, {"name": "d", "branch": "feat/x", "files": [], "device": ""}, 12, t0 + 13 * 3600).startswith("claimed"):
            failed.append("stale claim should not block")
        release(path, "a")
        if "a:" in show(path, 12, t0):
            failed.append("release")
    for f in failed:
        print("FAIL:", f)
    print("selftest:", "pass" if not failed else f"{len(failed)} failed")
    return 1 if failed else 0


def main():
    if "--selftest" in sys.argv:
        return selftest()
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("command", choices=["claim", "release", "show"])
    ap.add_argument("--name")
    ap.add_argument("--branch", default="")
    ap.add_argument("--files", nargs="*", default=[])
    ap.add_argument("--device", default="")
    ap.add_argument("--ledger", default=DEFAULT_LEDGER)
    ap.add_argument("--stale-hours", type=float, default=12)
    a = ap.parse_args()
    if a.command == "show":
        print(show(a.ledger, a.stale_hours))
        return 0
    if not a.name:
        ap.error("--name is required")
    if a.command == "release":
        print(release(a.ledger, a.name))
        return 0
    msg = claim(a.ledger, {"name": a.name, "branch": a.branch, "files": a.files, "device": a.device}, a.stale_hours)
    print(msg)
    return 1 if msg.startswith("refused") else 0


if __name__ == "__main__":
    sys.exit(main())
