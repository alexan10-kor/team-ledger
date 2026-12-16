#!/usr/bin/env python3
# input: scripts tracked by git (.py .sh) and the close-out check list (close_out.json)
# output: contract violations; FAIL for changed scripts, WARN counts for older ones
"""Script contract: every script can be found, tested and trusted not to fail silently.

Contract (checked for scripts changed since HEAD, plus new untracked ones):
  1. The first 40 lines declare 'input:' and 'output:' (the tool registry is built from them).
  2. The script has a '--selftest' and close_out.json runs it - unless its header says
     'kind: check', because then the script is itself a check.
  3. No 'except ...:' followed only by 'pass'. A failure that leaves a wrong result behind
     is the worst outcome; stopping with a reason is not a failure. Allow a deliberate case
     with a '# contract-exception: <reason>' comment on either line.

Scripts that did not change are only counted (WARN), so adopting the contract does not
block every session on day one.

Usage:
    python3 script_contract.py [--config close_out.json] [--list] [--exclude DIR ...]
    python3 script_contract.py --selftest
"""
import argparse
import json
import os
import re
import subprocess
import sys

EXT = (".py", ".sh")
HEAD_LINES = 40
FIELD = re.compile(r"^[\s#\"']*(input|output|kind)\s*:\s*(\S.*)$", re.I)
EXCEPT = re.compile(r"^\s*except\b.*:\s*(#.*)?$")


def git_files(root, args):
    try:
        out = subprocess.run(["git", *args], cwd=root, capture_output=True, text=True, check=True).stdout
    except (OSError, subprocess.CalledProcessError) as e:
        print(f"WARN: git {' '.join(args)} failed: {e}")
        return set()
    return {l.strip() for l in out.split("\n") if l.strip().endswith(EXT)}


def header(text):
    found = {}
    for line in text.split("\n")[:HEAD_LINES]:
        m = FIELD.match(line)
        if m:
            found.setdefault(m.group(1).lower(), m.group(2).strip())
    return found


def violations(path, text, close_out_commands):
    out, head = [], header(text)
    if "input" not in head or "output" not in head:
        out.append("1: no 'input:' / 'output:' in the first 40 lines")
    if head.get("kind", "").lower() != "check":
        name = os.path.basename(path)
        if "--selftest" not in text:
            out.append("2: no --selftest")
        elif not any(name in c and "--selftest" in c for c in close_out_commands):
            out.append("2: --selftest is not run by close_out.json")
    lines = text.split("\n")
    for i, line in enumerate(lines[:-1]):
        nxt = lines[i + 1]
        if EXCEPT.match(line) and nxt.strip() == "pass" and "contract-exception:" not in line + nxt:
            out.append(f"3: line {i + 1} swallows an exception with a bare pass")
    return out


def selftest():
    good = "#!/usr/bin/env python3\n# input: a\n# output: b\nimport sys\nif '--selftest' in sys.argv: pass\n"
    no_head = "import sys\n'--selftest'\n"
    swallow = good + "try:\n    x()\nexcept Exception:\n    pass\n"
    allowed = good + "try:\n    x()\nexcept OSError:  # contract-exception: optional cache\n    pass\n"
    check_kind = "# input: a\n# output: b\n# kind: check\n"
    cmds = ["python3 tools/good.py --selftest", "python3 tools/swallow.py --selftest", "python3 tools/allowed.py --selftest"]
    cases = [("good.py", good, 0), ("no_head.py", no_head, 2), ("swallow.py", swallow, 1),
             ("allowed.py", allowed, 0), ("check.py", check_kind, 0)]
    failed = []
    for name, text, expected in cases:
        got = violations(name, text, cmds)
        if len(got) != expected:
            failed.append(f"{name}: expected {expected} violations, got {got}")
    for f in failed:
        print("FAIL:", f)
    print("selftest:", "pass" if not failed else f"{len(failed)} failed")
    return 1 if failed else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--config", default="close_out.json")
    ap.add_argument("--root", default=".")
    ap.add_argument("--list", action="store_true", help="print violations of unchanged scripts too")
    ap.add_argument("--exclude", nargs="*", default=["vendor/", "third_party/", "node_modules/"])
    ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    if a.selftest:
        return selftest()
    root = os.path.abspath(a.root)
    try:
        with open(os.path.join(root, a.config), encoding="utf-8") as f:
            commands = [c.get("command", "") for c in json.load(f).get("checks", [])]
    except (OSError, ValueError) as e:
        print(f"FAIL: cannot read {a.config}: {e}")
        return 1
    in_git = subprocess.run(["git", "rev-parse", "--is-inside-work-tree"], cwd=root, capture_output=True).returncode == 0
    if in_git:
        has_head = subprocess.run(["git", "rev-parse", "--verify", "-q", "HEAD"], cwd=root, capture_output=True).returncode == 0
        tracked = git_files(root, ["ls-files"])
        changed = git_files(root, ["ls-files", "--others", "--exclude-standard"])
        changed |= git_files(root, ["diff", "--name-only", "HEAD"]) if has_head else tracked   # no commit yet: everything is new
    else:   # downloaded without git: every script counts as changed
        tracked, changed = set(), set()
        for folder, subdirs, files in os.walk(root):
            subdirs[:] = [s for s in subdirs if s not in (".git", "__pycache__", "node_modules")]
            changed |= {os.path.relpath(os.path.join(folder, f), root) for f in files if f.endswith(EXT)}
    every = tracked | changed
    fails, counts = 0, {}
    for rel in sorted(every):
        if any(rel.startswith(x) for x in a.exclude) or not os.path.isfile(os.path.join(root, rel)):
            continue
        with open(os.path.join(root, rel), encoding="utf-8", errors="replace") as f:
            found = violations(rel, f.read(), commands)
        for v in found:
            if rel in changed:
                print(f"FAIL: {rel}: contract {v}")
                fails += 1
            else:
                counts[v.split(":")[0]] = counts.get(v.split(":")[0], 0) + 1
                if a.list:
                    print(f"WARN: {rel}: contract {v}")
    for rule, n in sorted(counts.items()):
        print(f"WARN: contract {rule} broken in {n} unchanged script(s); run with --list to see them")
    print(f"{fails} failure(s) in changed scripts")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
