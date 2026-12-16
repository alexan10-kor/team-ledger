#!/usr/bin/env python3
# input: a JSON store (collections of records with ids), a rules file (auto_* and notify_* functions), acknowledgements
# output: blank-field fixes with an undo log; a recheck list for people, computed fresh each run
"""Recheck: when upstream data changes, fix what has one right answer and flag what needs judgment.

This is the delegation rule in code (docs/delegation-matrix.md in this repository):

  - An auto rule may only fill a field that is blank, and every change goes to an
    append-only undo log, so it can be reversed by a script.
  - Fields listed in HUMAN_ONLY (for example task completion, which build a spec ships in)
    are never changed by a rule. A rule that tries is reported as a notify item instead.
  - Everything else becomes a 'recheck' item: computed from the store on every run and
    never stored, so it disappears as soon as the cause is fixed. If a person decides to
    leave one as it is, they acknowledge it with a reason; it comes back if its value changes.

Rules file (plain Python, see examples/rules.py):

    HUMAN_ONLY = {("tasks", "status"), ("specs", "build")}

    def auto_fill_commit(store):        # yields {"collection", "id", "field", "value", "why"}
        ...
    def notify_open_tasks(store):       # yields {"key", "text", "value"}
        ...

Usage:
    python3 recheck.py --store store.json --rules rules.py            # show planned fixes and recheck list
    python3 recheck.py --store store.json --rules rules.py --apply    # also apply fixes, write the undo log
    python3 recheck.py --store store.json undo undo/2026-03-02_auto.jsonl
    python3 recheck.py --store store.json --rules rules.py ack KEY --reason TEXT
    python3 recheck.py --selftest
"""
import argparse
import hashlib
import importlib.util
import json
import os
import sys
import tempfile
import time
from datetime import date


def load_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        if default is None:
            raise
        return default


def save_json(path, value):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(value, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, path)


def load_rules(path):
    spec = importlib.util.spec_from_file_location("recheck_rules", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def record(store, collection, rid):
    for r in store.get(collection, []):
        if r.get("id") == rid:
            return r
    return None


def fingerprint(value):
    return hashlib.sha1(json.dumps(value, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:12]


def evaluate(store, rules):
    """(fixes, items). Fixes that would overwrite a value or touch a HUMAN_ONLY field become items."""
    human_only = set(getattr(rules, "HUMAN_ONLY", set()))
    fixes, items = [], []
    for name in sorted(dir(rules)):
        fn = getattr(rules, name)
        if not callable(fn):
            continue
        if name.startswith("auto_"):
            for fix in fn(store) or []:
                target = record(store, fix["collection"], fix["id"])
                where = f"{fix['collection']}/{fix['id']}.{fix['field']}"
                if (fix["collection"], fix["field"]) in human_only:
                    items.append({"key": f"{name}:{where}", "value": fix["value"],
                                  "text": f"{where} is for a person to set; suggested {fix['value']!r} ({fix['why']})"})
                elif target is None:
                    items.append({"key": f"{name}:{where}", "value": None, "text": f"{where}: record not found"})
                elif target.get(fix["field"]) not in (None, "", []):
                    if target.get(fix["field"]) != fix["value"]:
                        items.append({"key": f"{name}:{where}", "value": [target.get(fix["field"]), fix["value"]],
                                      "text": f"{where} is {target.get(fix['field'])!r}, rule expects {fix['value']!r} ({fix['why']})"})
                else:
                    fixes.append(dict(fix, rule=name))
        elif name.startswith("notify_"):
            for item in fn(store) or []:
                items.append(dict(item, key=f"{name}:{item['key']}"))
    return fixes, items


def apply(store_path, store, fixes, undo_dir):
    if not fixes:
        return None
    os.makedirs(undo_dir, exist_ok=True)
    log = os.path.join(undo_dir, f"{date.today().isoformat()}_auto.jsonl")
    rows = []
    for fix in fixes:
        target = record(store, fix["collection"], fix["id"])
        rows.append({"time": time.strftime("%Y-%m-%dT%H:%M:%S"), "rule": fix["rule"], "collection": fix["collection"],
                     "id": fix["id"], "field": fix["field"], "before": target.get(fix["field"]), "after": fix["value"]})
        target[fix["field"]] = fix["value"]
    save_json(store_path, store)
    with open(log, "a", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    return log


def undo(store_path, log):
    store = load_json(store_path)
    with open(log, encoding="utf-8") as f:
        rows = [json.loads(l) for l in f.read().split("\n") if l.strip()]
    done = 0
    for row in reversed(rows):
        target = record(store, row["collection"], row["id"])
        where = f"{row['collection']}/{row['id']}.{row['field']}"
        if target is None or target.get(row["field"]) != row["after"]:
            print(f"WARN: skipped {where}: changed since the fix, left for a person")
            continue
        target[row["field"]] = row["before"]
        done += 1
    save_json(store_path, store)
    print(f"undone {done} of {len(rows)}")
    return 0


def open_items(items, acks):
    return [i for i in items if acks.get(i["key"], {}).get("value") != fingerprint(i.get("value"))]


def selftest():
    rules_src = '''
HUMAN_ONLY = {("tasks", "status")}
def auto_commit(store):
    tags = set(store.get("tags", []))
    for b in store["builds"]:
        if b["id"] + "-submitted" in tags:
            yield {"collection": "builds", "id": b["id"], "field": "commit", "value": "c-" + b["id"], "why": "tag"}
def auto_close_tasks(store):
    for t in store["tasks"]:
        yield {"collection": "tasks", "id": t["id"], "field": "status", "value": "done", "why": "spec shipped"}
def notify_open(store):
    for t in store["tasks"]:
        if t["status"] != "done":
            yield {"key": t["id"], "text": t["id"] + " still open", "value": t["status"]}
'''
    failed = []
    with tempfile.TemporaryDirectory() as d:
        store_path, rules_path = os.path.join(d, "store.json"), os.path.join(d, "rules.py")
        open(rules_path, "w").write(rules_src)
        save_json(store_path, {"tags": ["B1-submitted", "B2-submitted"],
                               "builds": [{"id": "B1", "commit": ""}, {"id": "B2", "commit": "manual"}],
                               "tasks": [{"id": "T1", "status": "open"}]})
        rules, store = load_rules(rules_path), load_json(store_path)
        fixes, items = evaluate(store, rules)
        keys = sorted(i["key"] for i in items)
        if [f["id"] for f in fixes] != ["B1"]:
            failed.append(f"only the blank field should be fixed, got {fixes}")
        if keys != ["auto_close_tasks:tasks/T1.status", "auto_commit:builds/B2.commit", "notify_open:T1"]:
            failed.append(f"items: {keys}")
        log = apply(store_path, store, fixes, os.path.join(d, "undo"))
        if load_json(store_path)["builds"][0]["commit"] != "c-B1":
            failed.append("fix not applied")
        quiet = open(os.devnull, "w")
        old, sys.stdout = sys.stdout, quiet
        try:
            undo(store_path, log)
        finally:
            sys.stdout = old
            quiet.close()
        if load_json(store_path)["builds"][0]["commit"] != "":
            failed.append("undo did not restore the blank")
        acks = {"notify_open:T1": {"value": fingerprint("open")}}
        if [i["key"] for i in open_items(items, acks)] != ["auto_close_tasks:tasks/T1.status", "auto_commit:builds/B2.commit"]:
            failed.append("ack should hide the acknowledged item")
        if open_items([{"key": "notify_open:T1", "value": "blocked"}], acks) == []:
            failed.append("a changed value should bring the item back")
    for f in failed:
        print("FAIL:", f)
    print("selftest:", "pass" if not failed else f"{len(failed)} failed")
    return 1 if failed else 0


def main():
    if "--selftest" in sys.argv:
        return selftest()
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("command", nargs="?", choices=["show", "undo", "ack"], default="show")
    ap.add_argument("target", nargs="?", help="undo: log file; ack: item key")
    ap.add_argument("--store", required=True)
    ap.add_argument("--rules")
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--reason", default="")
    a = ap.parse_args()
    base = os.path.dirname(os.path.abspath(a.store))
    acks_path = os.path.join(base, "recheck_acks.json")
    if a.command == "undo":
        return undo(a.store, a.target)
    if not a.rules:
        ap.error("--rules is required")
    store, rules = load_json(a.store), load_rules(a.rules)
    fixes, items = evaluate(store, rules)
    acks = load_json(acks_path, {})
    if a.command == "ack":
        match = [i for i in items if i["key"] == a.target]
        if not match or len(a.reason.strip()) < 5:
            print("ack needs a current item key and --reason saying why it stays as it is")
            return 1
        acks[a.target] = {"value": fingerprint(match[0].get("value")), "reason": a.reason.strip(), "date": date.today().isoformat()}
        save_json(acks_path, acks)
        print("acknowledged:", a.target)
        return 0
    for fix in fixes:
        print(f"{'FIXED' if a.apply else 'WILL FIX'}: {fix['collection']}/{fix['id']}.{fix['field']} = {fix['value']!r} ({fix['why']})")
    if a.apply:
        log = apply(a.store, store, fixes, os.path.join(base, "undo"))
        if log:
            print("undo log:", log)
    pending = open_items(items, acks)
    for i in pending:
        print(f"RECHECK [{i['key']}] {i['text']}")
    print(f"{len(fixes)} fix(es), {len(pending)} item(s) for a person")
    return 0


if __name__ == "__main__":
    sys.exit(main())
