# Design

## Context

See proposal.md, Why. Five facts shape the approach.

OpenSpec 1.16 renders each `rules.<artifact>` list as a `<rules>` bullet list in `openspec instructions <artifact>`, in file order. A YAML comment inside the list, such as a `jois-init:docs` marker, is ignored, so a hand entry and a marked block in one list both reach the writer. The same holds for `operations.apply.guidance`, which `openspec instructions apply` prints as "Operation Guidance (advisory)". Both were checked in a mock config under `.scratch/`.

The spec-driven schema's own tasks instruction says that each group lands the tests and docs its own work needs, and that a final group holds integration checks only, never collected docs.

This repo's `rules.tasks` entry (one final test task in the last group) was written by hand in change #108. No init command writes it, and the reference opsx project has no `rules` at all.

The reference opsx project already plans docs by hand. Its proposals end Impact with a line such as "Docs: wiki pages A, B" (pages named, but not marked as added, modified or removed), and its `tasks.md` puts a docs task at the end of each group, verified by the docs check, then a final integration group. Its archive guidance holds a hand-written line "update the affected page in wiki/ before archiving" directly above an older managed block that says nearly the same.

The generated `/opsx:*` commands are out of scope, so everything goes through `openspec/config.yaml`.

## Goals / Non-Goals

**Goals:**

- The proposal names every wiki page the change adds, modifies or removes.
- The tasks carry the docs work, so it is done and checked during apply.
- Archive only checks that the work was done, and names what is missing.
- Existing projects and changes planned before the rules keep working.

**Non-Goals:**

- Editing the generated `/opsx:*` commands or `/jois-init:opsx`.
- Owning the final test task rule. It stays a project's own entry.
- The story-to-code flow, which already plans pages in the slice.
- Proving that a `modified` page really changed. Git gives no reliable base after a squash or on a shared branch.

## Decisions

### D1: Four managed blocks, one template file each

The blocks sit in `rules.proposal`, `rules.tasks`, `operations.apply.guidance` and `operations.archive.guidance`, each between `jois-init:docs` markers. The templates are `openspec-proposal-rules.yml`, `openspec-tasks-rules.yml`, `openspec-apply-guidance.yml` and the existing `openspec-archive-guidance.yml`, which keeps its name so no reference breaks. Each template carries the indent of its list: four spaces for a rules list, six for a guidance list.

### D2: One write, one question

The four blocks are one write, shown as one diff with one question. The archive check needs the planning rules, so accepting one without the others would leave archive checking work nobody planned. The init rule "never combine two writes in one question" holds, because this is one file and one coherent setting, and `/jois-init:opsx` step 4 already writes two blocks to one file on one question. A no leaves the old archive block, which still works on its own. The `OpenSpec guidance` report field is `replaced` when any block was replaced, otherwise `added` or `unchanged`.

### D3: Placement and safety

All four blocks share the marker text, so a block is identified by the list that holds it. Init creates `rules:` before `operations:` when no uncommented top-level `rules:` key exists (the stock config has a commented example, which does not count), and creates each list when missing. It appends each block at the end of its list, after the project's own entries, so this repo's final test entry stays first. A list written in flow style or as a scalar is skipped and reported, not rewritten. After the write, init checks that the YAML still parses (`openspec list` or `openspec status`) and restores the file if it does not, as `/jois-init:opsx` step 4 does. The read-back checks the markers once per list.

### D4: The proposal rule

The Impact section ends with a "Wiki pages" list. Each line is `added`, `modified` or `removed` and a path under `wiki/`, and `wiki/_Sidebar.md`, `wiki/Home.md` and `CLAUDE.md` are listed when navigation changes. The writer finds pages through the `CLAUDE.md` routing table and `wiki/Home.md`. When no page changes, it writes `Wiki pages: none` with a short reason, so a missing list and an empty one read differently (see D6).

### D5: The tasks rule: a docs task per group, before the final test task

The issue says "a docs task before the final test task". That is read as an ordering rule, not as "one docs task in the last group", because the schema forbids collecting docs into a final group and the reference project already puts a docs task in each group. So every listed page is covered by a docs task in the group whose work changes it, and every docs task therefore comes before any final test or integration-check task. The rule says "any final test or integration-check task" because only this repo has a final test entry.

The docs task starts with `Docs task:`, so archive can tell it apart from other tasks. It names each page with its kind, makes the navigation edits (sidebar, Home, routing row for a new topic folder) and has a Verify line that runs `python scripts/check_docs.py`. The rule calls that "the docs check", not a test, because this repo's final test entry and the opsx apply guidance both say to run no test between groups. The apply block repeats that sentence, because `rules.tasks` is not read at apply time.

### D6: Archive checks, and keeps a path for older changes

The archive block becomes a check. It passes when each `added` page exists, each `removed` page is gone, every docs task is ticked and the docs check passes. A `modified` page is best effort: the archiver looks for a change since the commit that added the change's `proposal.md` or in the working tree, and reports "could not confirm" as a warning. On a failure it names the missing line, archives nothing and says to add or finish a docs task and run apply again. It does not fix even a small navigation gap, because that needs a judgement that advisory guidance makes inconsistently, and the fix would land in the archive commit and mix two concerns. `Wiki pages: none` gets the docs check only.

A proposal with no "Wiki pages" heading or line was planned before these rules. For it, archive updates the pages as before (sidebar, Home, routing row, docs check, fix every problem), so changes in flight are not blocked.

### D7: The "how" moves to apply guidance

The `## Current design` rule and the `wiki/Writing-The-Docs.md` pointer leave the archive block, because pages are now written at apply time. They go into a `jois-init:docs` block in `operations.apply.guidance` and not into `rules.tasks`, because `rules.tasks` is read only while `tasks.md` is written, and the apply guidance briefs the task-applier with the verbatim task texts only. The archive fallback of D6 points to the apply guidance for the same rules.

### D8: Hand-written docs lines

In `operations.archive.guidance`, an entry outside every marker block that names `wiki/` is shown and offered for removal on its own question, asked only after a yes to the four blocks. Asked earlier, a removal followed by a no to the blocks could leave a project with no docs guidance at all. A line such as "update the page before archiving" contradicts the check, which is the reference project's case. A no keeps it, and init says it may repeat or contradict the managed lines. In `rules.proposal` and `rules.tasks`, "names `wiki/`" is too broad a detector (a project rule such as "wiki changes need a second reviewer" is neither a duplicate nor a contradiction), so those entries are only reported. Init never looks inside a `jois-init:opsx` block. This keeps the new exception to "keep every line outside the markers" to one list.

### D9: This repo gets the blocks

This repo was set up by `/jois-init:docs`, and changes 2 to 5 each copied their guidance into its `openspec/config.yaml`, so it gets all four blocks. A test pins this repo's blocks to the templates, as `test_apply_guidance.py` does for the opsx block. This change's own proposal and tasks follow the new rules: the proposal ends with a "Wiki pages" list and each group that changes documented behavior carries its own docs task.

### D10: Versions

`toolkit/commands/jois-init/docs.md` goes to 1.8.0 and the template folder's `SKILL.md` to 1.6.0.

## Advisor verdicts

The advisor (a read-only review on the Fable model) reviewed the scope after explore.

- Q1, per-group docs tasks: agreed. It recommended moving the "how" to apply guidance, wording the order as "any final test or integration-check task", and calling the check "the docs check". All three followed (D5, D7).
- Q2, one question for all blocks: agreed. It recommended defining the mixed report value, a parse check, and the placement edges (commented `rules:`, non-block lists, blocks identified by their list). All followed (D2, D3).
- Q3, check only at archive: agreed. It recommended a literal trigger for the older-change path and a meaning for `Wiki pages: none`. Followed (D6).
- Q4, hand-written lines: it recommended offering removal only in the archive guidance and only reporting in the rules lists. Followed (D8).
- Q5, scope: it recommended dropping the git comparison as a hard gate (only `added` and `removed` are checked hard, `modified` is a warning), short entries with one idea each, moving the spec scenarios with the text, and listing the new templates in `SKILL.md`. All followed (D6, D7, tasks).

The advisor reviewed the finished diff against the issue's Definition of Done for change 6 and found three must-fix items, all followed:

- This change's own proposal put a paragraph after the Wiki pages list. It was moved above the list.
- The hand-line removal contradicted "keep every line outside the markers" in `docs.md` and the main spec's "Re-run replaces in place". Both now name the one exception.
- The apply session never heard that the docs check is allowed between groups. The apply block now says so.

Its nice-to-haves were followed too: the removal question moved after the yes to the blocks (D8), docs tasks start with `Docs task:` (D5), the docs standard page says pages are written by an OpenSpec docs task instead of an archive, `wiki/Workflow.md` lost an overclaim, and the one-write requirement says why four blocks count as one write.

## Live runs

Headless sessions on the Sonnet model, in mock repos under `.scratch/`, showed the behavior end to end. Init in a fresh repo added the four blocks once each. In a repo with a hand-written archive line, an older managed block and hand `rules.tasks` entries, it removed the hand archive line after a yes, only named the `rules.tasks` entry that names `wiki/`, kept the hand entries first and reported `replaced`. A re-run reported every part `unchanged`. A propose session wrote a Wiki pages list and a docs task group before the final test task. An archive session with the docs task undone stopped and named the missing page and task, and after the docs task it checked and archived without writing a wiki page.

One run also showed a risk: a mock config whose hand edit broke the YAML made `openspec instructions` drop every rule without an error, so a session saw no rules at all. Init's parse check guards its own writes, but not a later hand edit. This is noted, not fixed, because it is the CLI's behavior.

## Risks / Trade-offs

- [Guidance is advisory, so a session can skip a rule] → The archive check is the backstop: a missing page or an unticked docs task stops the archive.
- [A writer lists too few pages] → The docs check still catches navigation gaps, and a reviewer sees the list in the proposal. Unlisted content drift is not caught, which is no worse than today.
- [A `modified` page that was not changed passes with a warning] → Accepted, because no reliable git base exists for every branch shape.
- [Existing projects keep the old archive behaviour until init re-runs] → The old block still works, and the re-run replaces it after a diff.
