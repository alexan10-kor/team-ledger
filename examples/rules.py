# input: the store recheck.py loads
# output: auto fixes and recheck items for the example store
"""Example rules for recheck.py. Copy this file and write rules for your own store.

auto_*   one right answer, cheap to undo: may only fill a blank field; every change is logged.
notify_* needs judgment or is costly to undo: listed for a person, computed fresh each run.
"""
from datetime import date

# A rule never sets these, even when it is sure. They change what the team committed to.
HUMAN_ONLY = {("tasks", "status"), ("specs", "build"), ("specs", "stage")}


def auto_build_commit(store):
    """A release tag in the code repo fixes which commit a build is. Fill it if blank."""
    tags = set(store.get("tags", []))
    for b in store["builds"]:
        if f"{b['id']}-submitted" in tags:
            yield {"collection": "builds", "id": b["id"], "field": "commit",
                   "value": f"tag:{b['id']}-submitted", "why": "release tag exists"}


def auto_ready_specs(store):
    """When every task of a spec is done, the spec looks ready. Whether it ships is a person's call."""
    for s in store["specs"]:
        tasks = [t for t in store["tasks"] if t["spec"] == s["id"]]
        if tasks and all(t["status"] == "done" for t in tasks) and s["stage"] != "shipped":
            yield {"collection": "specs", "id": s["id"], "field": "stage", "value": "ready to ship",
                   "why": "all tasks done"}


def notify_shipped_with_open_tasks(store):
    shipped = {s["id"] for s in store["specs"] if s["stage"] == "shipped"}
    for t in store["tasks"]:
        if t["spec"] in shipped and t["status"] != "done":
            yield {"key": t["id"], "value": t["status"],
                   "text": f"{t['id']} '{t['title']}' is still {t['status']} but {t['spec']} has shipped: close it or move it"}


def notify_conclusion_on_replaced_decision(store):
    status = {d["id"]: d for d in store["decisions"]}
    for i in store["issues"]:
        d = status.get(i.get("based_on"))
        if d and d["status"] == "superseded":
            yield {"key": i["id"], "value": d["superseded_by"],
                   "text": f"{i['id']} concludes '{i['conclusion']}' from {d['id']}, which {d['superseded_by']} replaced"}


def notify_overdue(store):
    today = date.today().isoformat()
    for t in store["tasks"]:
        if t["status"] != "done" and t.get("due", "9999") < today:
            yield {"key": t["id"], "value": t["due"], "text": f"{t['id']} '{t['title']}' was due {t['due']}"}
