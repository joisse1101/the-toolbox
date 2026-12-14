# Design

## Context

See proposal.md for the motivation. Three facts of the current code shape the approach.

`toolkit/skills/jois-init-docs-templates/` holds 15 files with `jois-init:docs` markers. Four kinds occur: whole-file templates whose markers wrap the file (`scripts/*.py`, `scripts/tests/*.py`, `workflows/*.yml`, and `hooks/pre-push`, whose begin marker is on line 2 under the shebang), section templates for `CLAUDE.md` (two host variants), the docs standard page `wiki/Writing-The-Docs.md`, and four YAML blocks for the lists of `openspec/config.yaml`. The skill's `scripts/` folder is copied into projects, so nothing else may live there.

The two opsx blocks live only as fenced YAML inside `toolkit/commands/jois-init/opsx.md`. `toolkit/tests/test_apply_guidance.py` and `toolkit/tests/test_commit_rule.py` read them from there, and the apply-guidance test also checks that this repo's own `openspec/config.yaml` holds the same text.

`/jois-init:docs` is prose a model follows. Its rules for markers (a whole line, the file's comment opener, any indent), for comparing blocks (ignoring line endings) and for the host (`github.com`, a host name containing `gitlab`, else unknown) are written in `docs.md`, and the check has to follow the same rules in code.

## Goals / Non-Goals

**Goals:**
- One script that answers in well under a second per project, so a dashboard can run it on every known project.
- The same template files feed the commands and the check, so a template edit changes both at once.
- A new template added to the skill without telling the check fails a toolkit test, instead of going unchecked.

**Non-Goals:**
- Fixing anything. The check never writes; re-running the init command stays the way to update a project.
- Checking the `/opsx:*` commands, the global `workflows` setting or the commit rule. Those are machine-wide, not per project.
- Checking `wiki/Home.md`, `wiki/_Sidebar.md`, the routing table or the conventions section, which the repo owns.
- A per-project record of declined parts.

## Decisions

### The check carries a table of expected blocks; the text comes from the template files

The script holds one table: for each template, its path in the skill, its command, its target file in the project, its YAML list (or none), its host (`github`, `gitlab` or both) and its kind (whole file or shared). The text it compares always comes from the template file next to the script, found relative to the script's own location, so an installed copy checks against the templates installed with it.

Alternatives: a JSON manifest in the skill, read by the script and by the commands. The commands are prose for a model and already name their targets in their steps, so a manifest would be a third description of the same mapping. A table in the script is one place, and a toolkit test closes the gap: it lists every file in the skill that holds a `jois-init:` begin marker and fails when one is not in the table, or when the table names a file that does not exist.

### Markers and blocks are found by scanning lines

A marker line is a line whose text, after its indent, starts with `#` or `<!--` followed by optional space and `jois-init:<command> begin` or `end`. The block is the lines strictly between a begin line and the next end line of the same command. The template's block is found the same way in the template file, so the markers' own trailing text (such as `(managed by ...)`) is not compared. A begin with no end counts as no block found.

Before comparing, both blocks get their line endings normalised to LF, trailing whitespace at the end of the block dropped, and the indent common to their non-blank lines removed. The rest is compared exactly.

### The YAML list of a block comes from its ancestors' keys

For a block in `openspec/config.yaml`, the script walks up from the begin marker and collects each nearest earlier line whose indent is smaller than the last one seen and that is a mapping key (`name:` with nothing after the colon, ignoring comments). The keys joined with dots give the list, such as `operations.apply.guidance`. No YAML library is used: PyYAML is not in the standard library, and every YAML parser drops comments, which is where the markers are. Flow-style lists cannot hold a marker line, so they need no handling; such a list simply holds no block and its entry is `missing`.

Alternative: parse the YAML for structure and the raw text for markers, then match them by line number. It costs a dependency and two passes for the same answer.

### The host follows the rules of `docs.md`

The script runs `git -C <project> remote get-url origin` and applies the three URL forms and the two host rules `docs.md` names. A failing command, no `origin` or any other host means unknown, and only the host-neutral templates are expected; the check never asks. The hook path comes from `git -C <project> rev-parse --git-path hooks`, resolved against the project folder. In a worktree that path lies in the main checkout's git folder, which `docs.md` already counts as part of the project, and the report gives it as git printed it.

A project folder that is not a git repository gets an unknown host, and the rest of the check still runs.

### Status and states

The rules are in the spec (`init-block-check`). One detail is a design choice: a whole-file template that exists but holds no begin marker is reported `stale` and still counts as present, while `not-set-up` is decided only by whether any checked file holds a begin marker of the command. So a project whose wiki exists but which never ran `/jois-init:docs` reports `not-set-up` even when it has a hand-written `scripts/check_docs.py`.

### The opsx templates move without changing their text

The two blocks become `opsx/openspec-opsx-apply-guidance.yml` and `opsx/openspec-opsx-archive-guidance.yml`, each holding its begin marker, its entries and its end marker, at the six-space indent of a guidance list, as the docs templates do. `opsx.md` gets a template-lookup rule worded like `docs.md`'s (project skills folder first, then `~/.claude/skills/`, else name `Install-Toolkit.ps1` and write no guidance) and keeps its indentation and placement rules. The two tests that read the blocks switch to the template files, and a new assertion checks that `opsx.md` no longer holds a fenced block with a marker line.

Alternative: a new skill or a renamed one. Decided against in exploration: a rename leaves the old copy in every `~/.claude/skills/`, and a second skill splits one tool's templates across two folders.

### The PR line removal is a re-run step of its own

Step 3 of `docs.md` loses the PR line, and a new re-run step looks for a `jois-init:docs` block in the host's PR template and offers its removal as described in the spec. It runs after step 1's findings and asks its own question, as every write does. The report gains `PR line: removed` or `PR line: kept (legacy)` only when such a block was found, so a fresh project's report has no `PR line` field. On an unknown host the step is skipped, like every host-dependent part, and the block is named in the findings.

## Risks / Trade-offs

- [The host rules exist twice, as prose in `docs.md` and as code in the script] → The script's tests use the three URL examples of the `toolkit-init-docs` spec, and the design names `docs.md` as the source to follow when they disagree.
- [A new whole-file template is never flagged in an old project, because an absent file is not counted] → Accepted in exploration as the price of not flagging declined parts. A template added to a shared file (such as a new OpenSpec list) is still reported `missing`.
- [Line scanning for the YAML list can be fooled by unusual YAML, such as keys in quotes or anchors] → The init commands write plain block-style keys. A key the scanner cannot read leaves the block in no known list, so it is reported `missing` rather than wrongly `current`.
- [An installed check runs against an older or newer project layout] → It compares only text between markers, and the old routing layout is meant to read `stale`.
- [Removing the PR line changes the report line that tests and docs quote] → The tests and wiki pages that quote it are updated in the same group.

## Migration Plan

Each group lands as its own commit: the opsx template move, then the PR line removal, then the check. Machines get the change when `Install-Toolkit.ps1` runs again; until then the old `opsx.md` keeps working, because it still holds its own text. A project needs nothing: its blocks keep their text, and the check reports it from the next install on. Rollback is a revert of the commits and a reinstall.
