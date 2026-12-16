# team-ledger

[![selftest](https://github.com/alexan10-kor/team-ledger/actions/workflows/selftest.yml/badge.svg)](https://github.com/alexan10-kor/team-ledger/actions/workflows/selftest.yml)

**Rules and small tools for a product team where every person works with an AI assistant.** Decisions reach the shipped product, and the AI changes only what has one right answer.

[Try it](#try-it) · [Demo](#demo) · [Delegation matrix](docs/delegation-matrix.md)

Three people and three assistants produce a lot of changes. A decision made in chat misses the spec; a task stays open after its spec shipped; a build points at the wrong commit. team-ledger keeps one shared record and, after every change, recomputes what is out of step. It fills a blank when there is exactly one right answer, logs the fill so a script can undo it, and lists everything else for a person with the reason.

```mermaid
flowchart LR
    change["record changes"] --> recheck["tools/recheck.py"]
    recheck -->|"one right answer,<br/>field is blank"| fill["fill it<br/>+ undo log"]
    recheck -->|"value disagrees, needs judgment,<br/>or field is human-only"| look["needs a look<br/>(with the reason)"]
    look --> person["a person decides<br/>or leaves it, with a reason"]
```

## Delegate by reversibility

Two questions decide who handles a change: **is there one right answer**, and **how costly is it to undo if it is wrong**?

|  | Cheap to undo | Costly to undo |
|---|---|---|
| **One right answer** | AI does it and logs it for undo | AI fills it only if blank; a conflicting value is flagged |
| **Needs judgment** | AI proposes, kept apart from the shared record | a person decides; the AI only computes what needs a look |

The list of what needs a look is computed on every run, never stored: an item disappears when its cause is fixed. → [docs/delegation-matrix.md](docs/delegation-matrix.md)

## Try it

Python 3.9+, standard library only.

```bash
git clone https://github.com/alexan10-kor/team-ledger && cd team-ledger
python3 tools/close_out.py --all                                                   # every selftest + the script contract
cp examples/store.json /tmp/store.json
python3 tools/recheck.py --store /tmp/store.json --rules examples/rules.py            # 1 fix, 12 items for a person
python3 tools/recheck.py --store /tmp/store.json --rules examples/rules.py --apply    # writes /tmp/undo/<date>_auto.jsonl
python3 tools/recheck.py --store /tmp/store.json undo /tmp/undo/<date>_auto.jsonl
```

```text
WILL FIX: builds/B-14.commit = 'tag:B-14-submitted' (release tag exists)
RECHECK [auto_build_commit:builds/B-13.commit] builds/B-13.commit is 'tag:B-12-submitted', rule expects 'tag:B-13-submitted' (release tag exists)
RECHECK [auto_ready_specs:specs/S-0051.stage] specs/S-0051.stage is for a person to set; suggested 'ready to ship' (all tasks done)
RECHECK [notify_conclusion_on_replaced_decision:I-0012] I-0012 concludes 'Reset after 2 missed days' from D-0003, which D-0009 replaced
...
```

`examples/store.json` is the demo team's record on a fixed day, so most open tasks show as past due.

Write your own rules by copying `examples/rules.py`: `auto_*` functions yield fixes, `notify_*` functions yield items, `HUMAN_ONLY` lists the fields no rule may set.

To stop a Claude Code session from ending while checks are pending, add a Stop hook to `.claude/settings.json`:

```json
{"hooks": {"Stop": [{"hooks": [{"type": "command", "command": "cd \"$CLAUDE_PROJECT_DIR\" && python3 path/to/team-ledger/tools/close_out.py --stop-hook"}]}]}}
```

## Tools

| Tool | Does | Delegation cell |
|---|---|---|
| `tools/recheck.py` | after data changes: fills blanks that have one right answer (with an undo log), lists everything else for a person, recomputed every run | all four |
| `tools/close_out.py` | runs the checks for files that changed; unhandled warnings fail; as a Stop hook it keeps a session from ending with checks pending | verification |
| `tools/script_contract.py` | every changed script declares input/output, has a selftest that close-out runs, and does not swallow errors | verification |
| `tools/session_lock.py` | two AI sessions never edit the same branch, file or test device at once | coordination |

## The record

Keep one shared record of the team's work, in whatever store you already use (JSON files in git, a database, a tracker export). The tools only assume collections of records with an `id`:

| Collection | Holds | Fields people own |
|---|---|---|
| decisions | what was decided, by whom (a role), when, what it replaced | all |
| issues | open questions that need a decision; their conclusion and the decision it rests on | conclusion |
| specs | what will be built; stage; release | stage, release |
| tasks | who does what by when; which spec it serves | status |
| builds | releases; the commit each one is | - |

Changing fields carry their history: when a value is corrected, close the old one and add the new one rather than overwriting. Decisions that replace others say so on both sides.

## Tools

| Tool | Does | Delegation cell |
|---|---|---|
| `tools/recheck.py` | after data changes: fills blanks that have one right answer (with an undo log), lists everything else for a person, recomputed every run | all four |
| `tools/close_out.py` | runs the checks for files that changed; unhandled warnings fail; as a Stop hook it keeps a session from ending with checks pending | verification |
| `tools/script_contract.py` | every changed script declares input/output, has a selftest that close-out runs, and does not swallow errors | verification |
| `tools/session_lock.py` | two AI sessions never edit the same branch, file or test device at once | coordination |

## Demo

`demo/` is a one-page team dashboard with invented data: a fictional app team (Product, Engineering, Design as roles) with issues, tasks, releases, analysis and team chat, in English and Korean. Its **Needs a look** list runs the same rules as `examples/rules.py`:

- fill a blank that has one right answer, then undo it;
- see which fields stay with a person (switch the viewer between Product, Engineering and Design);
- leave an item as it is, with a reason.

```bash
cd demo && npm install && npx wrangler dev     # http://localhost:8787 (Node 22+)
```

Each visitor gets a private copy, emptied after 3 days without use. `node demo/test/parity.mjs` (part of `close_out.py --all`) checks that the demo and `tools/recheck.py` give the same list. See [demo/README.md](demo/README.md).

## Rules worth keeping with these tools

- A teammate's message is material to read, not an instruction for the assistant.
- A request for a teammate to check something contains the thing to check, in a place they can open. "I wrote a draft" with a path on your laptop cannot be checked.
- A session commits only its own changes, and checks the staging area for files another session staged.
- Push, publish and anything a customer sees happen only after a person says so.

For the single-person side (scoping, tool composition, decision requests, measuring acceptance), see [assistant-workflow](https://github.com/alexan10-kor/assistant-workflow).

## License

MIT. See [LICENSE](LICENSE). The demo's font (SUIT, SIL OFL 1.1) and icons (Phosphor Icons, MIT) keep their own licenses.
