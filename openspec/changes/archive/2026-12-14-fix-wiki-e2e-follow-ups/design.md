# Design

## Context

The three bugs come from the end-to-end run of issue #172 (see proposal.md, Why). Each fix is a few lines of command or workflow text that a model or a shell follows, so the design is about wording a model can follow reliably.

## Goals / Non-Goals

**Goals:**
- Each fix is the narrowest rule that removes the bug.
- Rules shared by several commands stay word-for-word alike.

**Non-Goals:**
- Repairing mock or real projects that already carry a duplicate `## Where the docs are` heading.
- Changing how archive writes the routing row.

## Decisions

**Accept the root `CLAUDE.md` path outright.** The currency rule asks whether the code changed since it was tested or reviewed. A routing row cannot change the code. Two narrower options were rejected. Checking that the `CLAUDE.md` diff holds only added table rows needs a new `git diff` permission and a judgement on line shapes that a starter table (header, separator) already breaks. Trusting the slice's `ARCHIVED.md` fails because that file may be git-ignored and is rewritten on each rerun. Only the root file counts, so a `CLAUDE.md` in a subfolder, which may sit next to code, is still a change. The residual risk is a hand edit to the root `CLAUDE.md` between review and archive. That is accepted, because the review record is advisory and a stale one only means archive asks again.

**Same rule in the PR commands.** `/jois-git:write-pr` and `/jois-git:update-pr` read the same result files for the PR body. Leaving them on the old rule would drop the validation and review bullets of every PR whose archive added a routing row, the same bug one stage later.

**`--fixed-strings` for the bot lookup.** `git log --fixed-strings` makes `--author` match its text literally, and it has existed in git for many years, so the Actions runner's git supports it. The second `git log` in the workflow uses `--perl-regexp` with escaped brackets and is already correct. Escaping the brackets in the shell variable was rejected because a fixed-string flag reads more plainly.

**Block in place of the existing heading.** Moving the hand-written paragraph above the begin marker, as the migration rule does for lines that were inside the block, would place it under whatever section comes before and change its meaning. Replacing the heading line keeps the paragraph in its own section. The match is the first line that is exactly `## Where the docs are` (trailing spaces ignored), outside fenced code and outside the markers.

**No rerun repair.** A rerun on a file whose block already matches reports `unchanged`. Removing a heading outside the markers would break the rule that the repo owns everything outside them.

## Risks / Trade-offs

- [A hand edit to the root `CLAUDE.md` passes the currency rule] → accepted; the review record is advisory and the code is unchanged.
- [A project already set up keeps its duplicate heading] → the change says so in the docs; the user removes it by hand.
- [Projects that ran `/jois-init:docs` keep the old workflow until a rerun] → the rerun shows the block diff and offers the replacement.
