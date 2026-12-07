# Design

## Context

See proposal.md for the motivation. Five facts about the current code shape the approach:

- The slice folder is the state of the flow. Since `autonomous-slice-run`, archive keeps the working files (`UC-<slice>.md`, `tasks.md`, `review.md`, `validation.md`, `decisions.md`) until its cleanup mode removes them after the PR merges, so a fix after review can still run apply and validate. The list of working files lives in `remove-working-files.mjs` and in the table of files (`viewer/shared/skill-support/plans-files.ts`, shown to people in `viewer/shared/guidelines/plans-files.md`, copied into each skill's `references/`).
- Apply's fix mode reads only the `not met` claims of a current `validation.md`. It stops when none exists.
- The run loop picks its stage from the slice folder by the "Which command is next" table, and ends at write-pr's confirmation word. It never opens or refreshes a PR itself.
- `update-pr` carries `disable-model-invocation: true`, so the Skill tool refuses it. `write-pr` already lost the flag for the run.
- The PR body's Scope subsection (written by write-pr and update-pr) lists, per slice, the stories and acceptance criterion ids in scope and an "Out of scope" list. Each block is headed by the slice name.

This change depends on two changes that are not archived yet. `autonomous-slice-run` adds `code-slice-run`, the run command, apply's fix mode and archive's cleanup mode. `land-pr-stack` adds the requirement that `update-pr` keeps its flag, which this change reverses. Both must be archived before this one, in that order, because the delta specs here replace their requirements whole. The requirements are in the delta specs: `pr-review-triage`, `code-slice-run`, `toolkit-skills`, `plans-file-lifecycle` and `code-archive`.

## Goals / Non-Goals

**Goals:**

- Each review comment is measured against the frozen stories and the project's rules, with evidence a reviewer can read.
- The scope grows only through a story the user accepts.
- A real bug or a rule breach goes back through the existing fix, validate, archive and PR-refresh path with no new stage logic.

**Non-Goals:**

- Fixing code inside the triage command. It edits no code, and the fix stays in apply.
- Resolving threads, merging, or pushing from triage.
- Handling comments of a PR whose slice was already reduced by cleanup.
- Working without the host's API (reading comments from pasted text).

## Decisions

### A new manual command `/jois-code:triage`, not a mode of run or apply

The command is `toolkit/commands/jois-code/triage.md`. It keeps `disable-model-invocation: true` and is not added to `MODEL_STARTABLE_COMMANDS`, because nothing starts it with the Skill tool: the user types it after a review arrives, and the run only reads the file it writes. Its argument is `[<PR number>]`, defaulting to the current branch's PR. It finds the slice from the Scope blocks of the PR body (each headed by the slice name, as write-pr writes them) and falls back to the slice folders whose commits are on the branch, using the same "Sources of a bullet" search the PR commands use. Two matches ask the user.

Rejected: a mode word on `/jois-code:run`. Run drives stages and never talks to a person about content, and the sort needs questions, drafts and a confirmation word, which run is built to avoid. Rejected: putting the sort into `/jois-code:review`. Review checks code before the PR; triage answers people after it, and the two have different inputs and different side effects (posting).

### Comments come from the host's API, and authorship from the user's login

Triage reads review comments and PR conversation comments with `gh api` (GitHub) or `glab api` (GitLab), and the user's login with `gh api user` or `glab api user`. A comment whose author equals the login is the user's own, and every other author, a bot included, is a teammate. It reuses the host section of the other PR commands (read the remote, classify, find `glab`), and calls go through one table as there. Resolved threads are skipped: GitHub carries that flag only on review threads, so the call for them is `gh api graphql`, and GitLab carries it on each discussion.

Replies go through the host's reply endpoint, with the body read from a file under `.scratch/` and never inline. This matters beyond style: the merge-blocking hook matches `api` followed by `merge` anywhere in the command text, so a reply that mentions "merge" in an inline body would be blocked, and a body from a file keeps the command text free of the reviewer's words.

Rejected: matching authors against `git config user.name`. A login is the host's own identity and `validate` already warns that a name can match by accident. Rejected: asking the user which comments are theirs. It adds a question to every run for a fact the host knows.

### Four classes, each with evidence it must show

| Class | The comment disagrees with | Evidence |
| --- | --- | --- |
| bug | an acceptance criterion of a frozen story | the criterion id and its verdict in `validation.md` (a `met` verdict is still cited: it says the check missed the case) |
| quality | `CLAUDE.md`, a rule or a wiki page | the rule or wiki line the code breaks |
| story change | the story itself | the story and the criterion the comment says is wrong |
| new scope | the stories' intent | the PR body's "Out of scope" list, and the stories' text, which do not cover the request |

A comment that is a question or praise is listed apart with a suggested answer and gets no entry, because it asks for no change. When triage cannot tell a bug from new scope, it asks the user with AskUserQuestion and writes nothing for the comment until the answer. It never takes the reading that makes the work larger. A reviewer who insists after a reply keeps the same class; the request moves to a story, so the user decides the scope.

Rejected: sorting a doubtful comment as a bug so it is fixed quickly. That is the scope growth the change exists to stop. Rejected: a fifth class for "disagree": a disagreement over how the code reads is quality when a rule backs it, and a question otherwise.

### `review-comments.md` is a local working file, one entry per comment

The file is `slices/<slice>/review-comments.md`. It starts with a header of the PR number, the slice and the user's login, then one bullet per comment in the same shape as `decisions.md`, fields separated by ` | `:

```
- <comment id> | <own or teammate> | <bug, quality, story change or new scope> | <open, fixed, proposed or replied> | <evidence> | <file:line and a short quote>
```

The last field (not in the original list of fields) lets apply's brief name where the comment points without calling the host again. A rerun adds entries for new comment ids only and never rewrites an entry that exists, so a status set by apply or an earlier triage survives.

Statuses: `open` (waits for a fix or a decision), `fixed` (apply committed the fix, or the superseding story is now in `UC-<slice>.md`), `proposed` (a story was written through `jois-story-propose`), `replied` (the reply is posted and nothing else is owed).

In the table of files the row is `slices/<slice>/review-comments.md`, written by `/jois-code:triage` and `/jois-code:apply` (fix mode marks entries fixed), lifecycle `local` and `removed by archive`. It is not re-included in the printed `.gitignore` block, because only `committed` and `user decides` rows are. Archive's cleanup list in `remove-working-files.mjs` gains it, and the viewer's table, its test and the guideline page change together with the skills' synced copies.

Rejected: keeping the sort only in the conversation. The loop back needs state that survives a compaction or a new session, and the run keeps nothing but the slice folder. Rejected: writing it into `decisions.md`. That file is the run's log of choices the user skipped; mixing comment state into it would put reviewers' words into the PR body, which reads `decisions.md`.

### Bug and quality entries flow into apply's fix mode, whoever wrote them

Triage writes a bug or quality entry `open` for the user's own comment and for a teammate's, and asks no question for the user's own. Only the reply to a teammate waits for the word. A fix is local, committed on the user's feature branch and reversible, and the evidence it carries came from the stories and the rules, not from the author, so the author's identity decides who may be spoken to, not whether a defect is real.

Apply's fix mode takes two inputs: the `not met` claims of a current `validation.md`, as today, and the open bug and quality entries. The currency rule changes accordingly. A stale `validation.md` no longer stops the mode when entries are open: the claims are left out, and only the entries are fixed. When there are no open entries, the old rules stay (no file means validate first, no `not met` row means nothing to fix). After the fix commit, apply sets each fixed entry to `fixed`. It stages nothing of the slice folder, as before.

Rejected: a separate fix path for review comments. The review step, the single test run, the commit conditions and the brief to `task-applier` are the same work, and a second path would drift.

### Story change and new scope go through `jois-story-propose`

Triage drafts the story (for a story change, a story whose Notes carry `Supersedes: <ID> <Title>`; for new scope, a new proposed story) and starts `jois-story-propose` with the Skill tool, which keeps its own complete draft and single yes/no before it writes. Triage writes no story. The entry becomes `proposed` when a story was written and stays `open` when the user declined.

A story change makes the slice's current plan wrong once the superseding story is accepted, so the run stops on a story-change entry that is `open` or `proposed` and says the slice must be redrawn with `jois-story-plan`. Triage run again sets the entry `fixed` when `UC-<slice>.md` lists the superseding story by Title, which releases the run. A new scope does not hold the PR and does not stop the run: it is work for a later slice.

Rejected: letting the run keep fixing bugs while a story change is pending. The fix would be built against stories that are about to be replaced. Rejected: marking the slice with a new file or a field in `source.json` for "plan again". The stale check already does this once the new story is frozen, and an extra marker would be a second source of truth.

### Replies need the confirmation word, once per run of the command

Triage drafts one reply per comment, citing its evidence, shows all of them, names one confirmation word and ends its turn, as the commit rule does. The word typed after that prompt posts exactly the listed replies; a later run names a new word. It never resolves a thread, and never posts for an entry still `open` and waiting for a fix without saying so in the draft ("fix coming", with the entry's evidence). An entry is set to `replied` only when nothing else is owed: a bug or quality entry stays `open` until apply sets it `fixed`.

Rejected: one word per reply. It makes a review with ten comments ten stops for a list the user has already read. Rejected: posting the user's own comments' replies without the word. The user's own comments are rarely replied to, and the word covers the case at no cost.

### Run: a new first row, and update-pr instead of write-pr when a PR exists

The run's table gains a row before every other: `review-comments.md` has an open bug or quality entry, so the stage is apply in fix mode, counted against the two-round cap shared with `not met` fixes. After the fix the folder shows a stale validation, so the existing rows lead to validate, then archive (run mode rewrites the record for the new tested commit, as archive's rerun already does), then the PR stage. The PR stage is update-pr when the slice folder holds `review-comments.md`, because that file exists only after triage read an open PR, and write-pr otherwise. If update-pr reports no open PR, the run starts write-pr. Run needs no host call, no host classification and no `gh` entry in its allowed tools.

When the cap is reached with an entry still open, the run stops and names the entries with their evidence, as it does for a claim. The run also stops on a pending story change, as the previous decision says.

Rejected: the run checking for an open PR with `gh pr list`. It would copy the host section into a command that has none, and it can fail on a machine without `gh`. Rejected: always starting write-pr, which stops with "report it and stop" when a PR exists.

### `update-pr` becomes model-startable

For the run to refresh the PR, `update-pr` loses `disable-model-invocation: true` and joins `MODEL_STARTABLE_COMMANDS`. It keeps everything else: the confirmation word before any restack, push or edit, the merge-blocking hook, and its single-branch restack. This reverses the requirement of `land-pr-stack` that `update-pr` keeps its flag. That requirement was written so a `/loop` watcher would not make a title-editing command startable; here the run starts it on purpose, and the push still waits for the user's word. The description of the command gains the same wording as write-pr's ("start only when the user asks or from `/jois-code:run`") so Claude does not start it unprompted.

Rejected: a new command that only refreshes the body and pushes. It would duplicate the body rules that `check_toolkit.py` keeps identical in the two PR commands. Rejected: keeping the flag and having the run print the command for the user. The point of the loop back is that the run reaches the confirmation word on its own.

### Tests are text checks with mock comments

New `toolkit/tests/test_triage_command.py` checks the front matter, the flag, the hook, the host calls and their `glab` twins, the four classes and their evidence, the ask-on-doubt rule, the file and its statuses, the Skill start of `jois-story-propose`, the confirmation word and the body-from-file rule. The run, apply and PR command tests (`test_run_command.py`, `test_apply_command.py`, `test_pr_commands.py`) gain checks for the new row, the shared cap, the fix-mode inputs, the PR-stage choice and the removed flag. `test_check_toolkit.py` gains a case for `update-pr` in the startable list. The plans-file tests in `viewer/test/shared/plans-files.test.ts`, `toolkit/tests/story/plans-files-writers.test.mjs` and `toolkit/tests/story/remove-working-files.test.mjs` gain the new row and file.

Mock comment JSON for the shape of the host's answers goes under `toolkit/tests/fixtures/review-comments/`, with the authors `alice` and `bob`, and is used to check that the command text names the fields it reads. No test calls a real host.

## Risks / Trade-offs

- [A wrong sort of a comment as a bug fixes work nobody asked for] -> every entry carries evidence the user can read before the fix, the doubtful bug versus new scope case asks, and the fix is a commit on the user's own branch.
- [A reviewer's words in a reply body reach a shell or trip the merge-blocking hook] -> the body is passed from a file and never inline.
- [A model-startable `update-pr` is started by Claude unprompted] -> its description says to start it only when the user asks or from the run, and its confirmation word still gates every push.
- [A pending story change stops the run for a user who dropped the idea] -> triage names how to drop it (set the entry `replied` after a reply that declines it); recorded as an open question below.
- [The run picks update-pr when `review-comments.md` is left from a PR that was closed] -> update-pr reports no open PR and the run starts write-pr instead.
- [Replies for entries that wait for a fix read as promises] -> the draft says a fix is coming and cites the evidence, and the entry stays `open` until apply marks it.

## Migration Plan

The change is additive for a slice with no `review-comments.md`: the run behaves as before except that `update-pr` is now model-startable. After the change is applied, reinstall the new command, `update-pr`, `run`, `apply`, `archive` and the plan skill's script and table copies together with `Install-Toolkit.ps1`, which writes to `~/.claude` and so waits for the user. Rollback is to restore the flag on `update-pr` and remove the command; a leftover `review-comments.md` is a local ignored file.

## Open Questions

- Answered comments are recorded on an `Answered:` header line of `review-comments.md`, so a rerun posts no duplicate reply; a bug or quality entry the user declines becomes `replied` after the declining reply.
- How a user drops a story-change entry they no longer want. The planned answer is to set its status to `replied` by hand or by a triage rerun that asks; it changes no requirement.
- Whether a comment on a PR conversation (not a code line) needs a location field. It is left empty for now.
