# Delegation matrix: what the AI does, what a person decides

Two questions decide who handles a piece of work.

1. **Is there one right answer?** Can the result be derived from data already recorded (a tag exists, every task is done, a date has passed), or does it need someone to weigh options?
2. **How costly is it to undo if it is wrong?** Can a script reverse it, or does a wrong result spread — to a teammate who acted on it, a customer who saw it, a release that shipped?

|  | Cheap to undo | Costly to undo |
|---|---|---|
| **One right answer** | **AI does it and logs it.** Fill blank fields only; write every change to an append-only undo log that a script can reverse. | **AI does it only into a blank, never over a value.** If a value is already there and disagrees, flag it. |
| **Needs judgment** | **AI proposes, kept apart.** Suggestions live in a separate layer (a cache file, a draft), not in the shared record. Delete the layer and everything is back. Ask twice; keep a suggestion only if both answers agree. | **A person decides.** The AI computes what needs a look and says why. It never changes these fields, even when it is confident. |

## In this repository

| Cell | Where |
|---|---|
| One answer, cheap to undo | `tools/recheck.py` `auto_*` rules: blank fields only, undo log, `recheck.py undo <log>` |
| One answer, costly to undo | same rules: an existing value that disagrees becomes a recheck item, not an overwrite |
| Judgment, cheap to undo | keep suggestions outside the store (principle; the kit ships no model calls) |
| Judgment, costly to undo | `HUMAN_ONLY` fields in the rules file; `notify_*` rules; the `decision-request` skill (assistant-workflow repository) for asking |

The demo (`demo/`) shows all four on one screen: **Needs a look** fills the blank build commit and keeps an undo log, flags a build whose recorded commit disagrees with its tag instead of overwriting it, and lists specs whose tasks are all done without changing their stage, because only Product sets that.

The recheck list is **computed, not stored**. It is rebuilt from the record on every run, so an item disappears the moment its cause is fixed and nobody has to close it by hand. A person can leave an item as it is by acknowledging it with a reason; the item returns if its value changes.

## Fields that stay with people

Typical `HUMAN_ONLY` fields: task completion, which release a spec ships in, a spec's stage, anything a customer sees, anything another person has already acted on. These are not hard to compute. They are commitments, and the cost of a wrong one lands on someone else.

## Why not automate everything

The usual picture of AI transformation is an agent that does a whole job end to end. Where the work depends on judgment that people cannot fully write down, a long autonomous run produces many small errors at once, and finding them costs more than the work saved. Short steps with an easy way to correct each one keep the cost of a wrong step low. The matrix is a way to decide, per field and per action, how much to hand over.
