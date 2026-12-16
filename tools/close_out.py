#!/usr/bin/env python3
# input: check list (close_out.json), modification times of the files each check watches, warning acknowledgements (close_out_acks.json)
# output: check results; table per check, exit 0 pass / 1 fail or unhandled warning / 2 could not run
"""Close-out: a session that changed files is not done until the checks for those files pass.

Each check names the files it watches and the command that checks them. close_out runs
the checks whose files changed since the last run, plus any check whose last result was
not a pass (so a failure is never skipped just because nothing changed since).

Warnings count. A line starting with 'WARN' or 'WARNING' must be acknowledged - fixed,
or passed on to the person who owns it - or close-out fails. Otherwise the same warning
can scroll past for weeks with nobody telling anyone. Lines that differ only in numbers
share one key. An acknowledgement expires after 30 days.

close_out.json:
    {"checks": [{"name": "unit tests", "paths": ["src", "tests"], "ext": [".py"],
                 "command": "python3 -m pytest -q", "cwd": "."},
                {"name": "lint", "paths": ["src"], "command": "ruff check src",
                 "warnings_ok_reason": "style warnings are reviewed weekly"}]}

Usage:
    python3 close_out.py [--all] [--config close_out.json]
    python3 close_out.py --pending                       # names of checks that would run
    python3 close_out.py --stop-hook                     # as a Claude Code Stop hook: block ending while checks are pending
    python3 close_out.py ack --check NAME --key KEY --action fixed|told-owner --reason TEXT
    python3 close_out.py --selftest

State (last run time and result per check) lives in .close_out/state.json; keep it out of git.
Acknowledgements live in close_out_acks.json; commit them, they are the record of who handled what.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from datetime import date, timedelta

SKIP_DIRS = {".git", "node_modules", "__pycache__", ".venv", "venv", ".close_out"}
WARNING = re.compile(r"^\s*(WARN|WARNING)\b[:\s]")
ACK_DAYS = 30
ACTIONS = ("fixed", "told-owner")


def load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return default


def save(path, value):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(value, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")
    os.replace(tmp, path)


def newest_change(root, check):
    ext = tuple(check.get("ext") or ())
    newest = 0.0
    for rel in check.get("paths", []):
        p = os.path.join(root, rel)
        if os.path.isfile(p):
            newest = max(newest, os.path.getmtime(p))
            continue
        for folder, subdirs, files in os.walk(p):
            subdirs[:] = [d for d in subdirs if d not in SKIP_DIRS]
            for name in files:
                if not ext or name.endswith(ext):
                    newest = max(newest, os.path.getmtime(os.path.join(folder, name)))
    return newest


def due(root, checks, state, run_all):
    out = []
    for c in checks:
        last = state.get(c["name"], {})
        if run_all or last.get("status") != "pass" or newest_change(root, c) > last.get("time", 0):
            out.append(c)
    return out


def warning_key(line):
    return re.sub(r"\d+", "#", line.strip())[:200]


def unhandled(name, lines, acks, today):
    out = []
    for line in lines:
        key = warning_key(line)
        ack = acks.get(f"{name}::{key}")
        if not ack or date.fromisoformat(ack["date"]) + timedelta(days=ACK_DAYS) < today:
            out.append(key)
    return sorted(set(out))


def run(root, config_path, run_all, timeout):
    config = load(config_path, None)
    if not config:
        print(f"No config at {config_path}")
        return 2
    state_path = os.path.join(root, ".close_out", "state.json")
    state = load(state_path, {})
    acks = load(os.path.join(root, "close_out_acks.json"), {})
    checks = due(root, config["checks"], state, run_all)
    rows, worst = [], 0
    for c in checks:
        started = time.time()
        try:
            proc = subprocess.run(c["command"], shell=True, cwd=os.path.join(root, c.get("cwd", ".")),
                                  capture_output=True, text=True, timeout=timeout)
            output = proc.stdout + proc.stderr
            status = "pass" if proc.returncode == 0 else "fail"
            if proc.returncode == 127:
                status = "not run"
        except subprocess.TimeoutExpired:
            output, status = f"timed out after {timeout}s", "not run"
        warnings = [l for l in output.splitlines() if WARNING.match(l)]
        open_keys = [] if c.get("warnings_ok_reason") else unhandled(c["name"], warnings, acks, date.today())
        if status == "pass" and open_keys:
            status = "fail"
        state[c["name"]] = {"time": started, "status": status}
        rows.append((c["name"], status, len(warnings), open_keys, output))
        worst = max(worst, {"pass": 0, "not run": 2, "fail": 3}[status])
    save(state_path, state)
    print("| Check | Result | Warnings |\n|---|---|---|")
    for name, status, n, _, _ in rows:
        print(f"| {name} | {status} | {n} |")
    if not rows:
        print("| (nothing changed since the last pass) | pass | 0 |")
    for name, status, _, open_keys, output in rows:
        if status != "pass":
            print(f"\n--- {name}: {status}")
            print("\n".join(output.strip().splitlines()[-30:]))
        for key in open_keys:
            print(f"UNHANDLED WARNING [{name}] key: {key}")
    if any(r[3] for r in rows):
        print("\nRecord each one: close_out.py ack --check NAME --key KEY --action fixed|told-owner --reason TEXT")
    return {0: 0, 2: 2, 3: 1}[worst]


def ack(root, a):
    if a.action not in ACTIONS:
        print(f"--action must be one of {', '.join(ACTIONS)}")
        return 1
    if len(a.reason.strip()) < 5:
        print("--reason must say what was done or whom you told")
        return 1
    path = os.path.join(root, "close_out_acks.json")
    acks = load(path, {})
    acks[f"{a.check}::{a.key}"] = {"action": a.action, "reason": a.reason.strip(), "date": date.today().isoformat()}
    save(path, acks)
    print(f"recorded: {a.check} :: {a.key}")
    return 0


def selftest():
    failed = []
    with tempfile.TemporaryDirectory() as root:
        os.makedirs(os.path.join(root, "src"))
        open(os.path.join(root, "src", "a.py"), "w").write("x = 1\n")
        config = os.path.join(root, "close_out.json")
        save(config, {"checks": [
            {"name": "ok", "paths": ["src"], "command": "echo fine"},
            {"name": "warns", "paths": ["src"], "command": "echo 'WARN: 3 rows have no owner'"},
            {"name": "broken", "paths": ["src"], "command": "exit 1"}]})
        quiet = open(os.devnull, "w")
        old, sys.stdout = sys.stdout, quiet
        try:
            first = run(root, config, False, 30)
            ns = argparse.Namespace(check="warns", key="WARN: # rows have no owner", action="told-owner",
                                    reason="told the data owner in the team channel")
            ack(root, ns)
            save(config, {"checks": [c for c in load(config, {})["checks"] if c["name"] != "broken"]})
            second = run(root, config, False, 30)
            pending_after = [c["name"] for c in due(root, load(config, {})["checks"],
                                                     load(os.path.join(root, ".close_out", "state.json"), {}), False)]
        finally:
            sys.stdout = old
            quiet.close()
        if first != 1:
            failed.append(f"first run should fail, got {first}")
        if second != 0:
            failed.append(f"second run should pass after ack, got {second}")
        if pending_after:
            failed.append(f"nothing should be pending after a pass, got {pending_after}")
        if warning_key("WARN: 12 rows") != warning_key("WARN: 7 rows"):
            failed.append("numbers should not change the warning key")
    for f in failed:
        print("FAIL:", f)
    print("selftest:", "pass" if not failed else f"{len(failed)} failed")
    return 1 if failed else 0


def main():
    if "--selftest" in sys.argv:
        return selftest()
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("command", nargs="?", choices=["run", "ack"], default="run")
    ap.add_argument("--config", default="close_out.json")
    ap.add_argument("--root", default=".")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--pending", action="store_true")
    ap.add_argument("--stop-hook", action="store_true", help="read a Stop hook event; block the stop while checks are pending")
    ap.add_argument("--timeout", type=int, default=180)
    ap.add_argument("--check")
    ap.add_argument("--key")
    ap.add_argument("--action")
    ap.add_argument("--reason", default="")
    a = ap.parse_args()
    root = os.path.abspath(a.root)
    if a.command == "ack":
        if not (a.check and a.key and a.action):
            ap.error("ack needs --check, --key, --action and --reason")
        return ack(root, a)
    if a.pending or a.stop_hook:
        config = load(os.path.join(root, a.config), {"checks": []})
        names = [c["name"] for c in due(root, config["checks"], load(os.path.join(root, ".close_out", "state.json"), {}), a.all)]
        if a.stop_hook:
            try:
                event = json.load(sys.stdin)
            except ValueError:
                event = {}
            if names and not event.get("stop_hook_active"):
                script = os.path.relpath(os.path.abspath(__file__), root)
                command = f"python3 {script}" + (f" --config {a.config}" if a.config != "close_out.json" else "")
                print(json.dumps({"decision": "block", "reason": f"Files changed since the last close-out. Run exactly `{command}` "
                                  "from the project root and report its result table. Pending: " + ", ".join(names)}))
            return 0
        print("\n".join(names))
        return 0
    return run(root, os.path.join(root, a.config), a.all, a.timeout)


if __name__ == "__main__":
    sys.exit(main())
