# Design

## Context

The motivation is in proposal.md. These facts about the current code shape the approach:

- `jois-story-explore` already opens on three kinds of input: a backlog story, a proposed story or free text. It writes nothing, and its tool list is the reader script plus `Read`, `Grep` and `Glob`.
- Notes already carry machine-read lines (`Supersedes:`, `Changes existing spec:`). The proposals writer allows multi-line Notes, and accepting a story moves every field into the backlog.
- `source.json` is built in `toolkit/skills/jois-story-plan/diagrams/source.js` from full backlog rows, so the writer can see Notes. The story hash covers Title, User Story and criteria, not Notes.
- `/jois-git:write-pr` already globs the slice folders of the branch for `validation.md`, `review.md` and `ARCHIVED.md`, and reads them from the working tree. `update-pr.md` must keep its "PR body template" and "Author Verification" sections identical to write-pr's, and the docs check enforces that.

## Goals / Non-Goals

**Goals:**

- Carry one issue reference from explore to the PR without changing the CSV format or the portal.
- Keep every write to the issue tracker out of the toolkit.

**Non-Goals:**

- No parsing of issue templates into stories. Explore reads the issue as prose, as it reads free text.
- No check that the issue is still open when the PR is written. The tracker ignores `Closes` on an issue that is already closed.

## Decisions

### Extend explore, not a new skill or command

The issue is one more input form, and everything after reading it is explore's existing behaviour: the shape question, the term check, the contradiction rule and the archived-slice overlap. A separate `explore-from-issue` skill would have to copy or load all of that. Merging explore and propose was rejected because explore must stay unable to write. Explore's added text is the input form, the CLI choice, the triage verdict and the Notes line.

### The issue URL, not `#<n>`, is the stored reference

The URL names the host and the repository, so a story moved to another backlog, or a fork, still points at the right issue, and write-pr can tell its own repository's issues from others. write-pr turns a same-repository URL into `#<n>` when it writes the body. The URL is the one the CLI reports (`url` from `gh issue view --json`, `web_url` from `glab issue view -F json`), never one the model builds.

### The CLI is chosen as in write-pr

Explore copies write-pr's host rules: `github.com` uses `gh`, a host containing `gitlab` or one with a `glab auth status` login uses `glab`, and on Windows `glab` falls back to `C:\Program Files\glab\glab.exe`. A shared helper was rejected because the commands are Markdown instructions with no shared code, and the toolkit keeps each item self-contained. The read is one call per issue that includes the comments, because comments often hold the answers to the questions explore would otherwise ask.

### The triage verdict comes before any draft

An issue can be wrong, already done or not worth doing, so explore states one verdict with its evidence and lets the user decide before drafting. The "already in the backlog" check searches story Notes for the issue URL with the reader's `--search`, which covers every field, Notes included. It is unchecked whether `--search` matches a whole URL, because it splits its input into words that must all match. Task 1.1 checks this on mock data first. If it does not match, the reader gets a literal-text form of the search, so explore keeps reading backlog data through the reader.

### The slice writer computes `issues`; the read script keeps them current

The writer derives `issues` from Notes, as it derives hashes, so the model cannot drop or invent one. Because Notes are outside the hash, a line added in the portal after planning would otherwise never reach `source.json`. The read script already repairs shifted IDs in place, so it repairs `issues` the same way. That keeps the rule "a Notes edit never makes a slice stale" and needs no redraw. Plan, apply and validate all run the read script, so the list is refreshed before write-pr runs in the normal flow.

### write-pr decides `Closes` against the whole data folder

To close an issue safely, write-pr must know every story that came from it, including stories not on this branch. It searches `user-stories.csv` and `user-stories/proposals.csv` of every backlog under `.plans` for the exact line `Source issue: <url>`. It counts a story as built when its Title is in a `source.json` of a slice on the branch or of an archived slice (a folder with `ARCHIVED.md`). A missing story gives `Refs`, which is the safe side: the worst outcome is an issue left open, never one closed early.

## Risks / Trade-offs

- [A user edits the URL in Notes by hand and breaks it] → write-pr only matches the exact line text, so a broken URL gives no `Closes` and shows up as an unmatched issue in the presentation.
- [A long-running data folder holds many slices, so the search is slow] → the search is plain text matching over CSV files, which stays fast for the backlogs this toolkit targets.
- [The explore tool list grows, so an injected issue could try to make explore call `gh`] → only `gh issue view` and `glab issue view` are allowed. Neither changes anything, and the skill states that issue text is data.
- [An issue in a private repository the CLI cannot see] → the CLI's refusal is reported as is, and the user can paste the text instead. No Notes line is written then, because the skill has no URL from the CLI.

## Migration Plan

No migration. Existing slices have no `issues` key and stay byte-for-byte the same, so the saved sample stages still pass `sample-stages.test.mjs`. Rollback is a plain revert.

## Open Questions

- Should the generated story list in `UC-<slice>.md` also show each story's issue? It is not needed for closing, and it can be added later without changing the specs above.
