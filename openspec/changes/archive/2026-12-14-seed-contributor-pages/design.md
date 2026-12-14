# Design

## Context

`/jois-init:docs` (`toolkit/commands/jois-init/docs.md`) is a nine-step copy command. Its first rule says every file it writes comes from the template folder, its tool list has no `Grep` and no `git ls-files`, a headless run still writes the host-neutral parts, and `toolkit/tests/test_init_docs_command.py` pins its steps by number. The docs standard page (`Writing-The-Docs.md`) already names a "contributor page" kind and the starter Home already has a `## Contributing` section, but nothing fills it.

`scripts/check_docs.py` fails every first-level folder of `wiki/` that has no routing row in the root `CLAUDE.md`, every page not linked from Home and the sidebar, and every backticked path that does not exist. `/jois-code:archive` step 5 already has a rule for finding the routing table by its links and appending a row in its column style.

Observations from a private reference project whose wiki was rated the best of three (anonymised):

- Its contributor pages sit in one topic folder, with a setup page, a testing page and a repository-layout page among them.
- The setup page opens with a purpose sentence and a code block of the everyday commands, then names the prerequisites with what happens when one is missing, then gives the steps by hand, then how the frontend is built and served.
- The testing page gives one section per suite with the exact command, the folder to run it from and why, then the test files grouped by area, then the fixtures that keep tests away from real user state, and what is checked by hand.
- The repository-layout page opens with what the project is, then one bullet per top-level folder, the root files, the wiki and how it is published, the specs folder, the generated and ignored folders, and the config and dependency files.
- These pages were written by hand, and no template carried their shape.

## Goals / Non-Goals

**Goals:**

- A project gets three contributor pages drafted from its own files, in the same shape every time, and each passes the docs check once written.
- Nothing is written that the user did not see and approve, and nothing secret reaches the published wiki.

**Non-Goals:**

- Keeping the pages current later. The opsx docs tasks and `/jois-code:archive` own that.
- Checking that a drafted command works. The command runs nothing from the project.

## Decisions

### A sibling command, not a step of `/jois-init:docs`

The drafting lives in `toolkit/commands/jois-init/contributing.md`, and `/jois-init:docs` names it after its report when `wiki/contributing/` is missing. A step inside `docs.md` would break its "every file comes from a template" rule, widen its tool list for one step, renumber steps 8 and 9 and the tests that pin them, and invert its headless rule, because a draft needs approval while the copy steps do not. A re-run to draft pages later would also walk through nine steps of `unchanged` first. The cost is discoverability, which the line after the report and the wiki pages cover. `check_toolkit.py` and the installer already pick up every file in `commands/jois-init/`.

### A topic folder with a routing row

The pages go in `wiki/contributing/` as `setup.md`, `testing.md` and `repository-layout.md`, because the docs standard says a topic with more than one page gets a lowercase folder, and folder pages in the toolkit's layout are lowercase. Flat root pages would need no routing row, but they would contradict the standard and collide more easily with a project's own page names. The routing row is also useful in itself, because an agent reads the testing page before it runs anything.

The row is appended by this command, by the same rule as archive step 5, on its own question after the pages, once a page of the three exists, because a row that links a missing page fails the link check. `docs.md` keeps its rule that it never changes the table's rows, and that rule now names both commands that do append.

### One question per page, with its two links

Each page is shown with its Home link and its sidebar link as one diff and one question. A page without its links fails the docs check, and the docs pre-push hook, where a clone has it, would then block every push, so asking three times per page would only create broken states in between. This follows `docs.md` step 7, which writes four blocks on one question for the same reason. The answers are write, change (redraft and show again) and skip.

The Home link goes in the `## Contributing` section when Home has one, by the same heading rule as the docs-standard link append. The command never adds that heading, because archive switches to audience placement once Home has both a Using and a Contributing heading, and a new heading would change archive's behaviour behind the user's back.

### Skeletons in the template folder

Three skeletons sit in `jois-init-docs-templates/contributor-pages/`, not in its `wiki/` folder, whose files are copied as they are. Each holds the title, a purpose line, the fixed headings taken from the reference observations and a guidance comment per section that says what evidence fills it. Fixed headings can be pinned by tests, keep the pages alike across projects and runs, and stop the drafter inventing a section with no evidence. A guidance comment names no backticked path with a folder in it, because the checker scans comment lines for paths too.

### Read only, labelled by source

The command runs `git status`, `git ls-files`, `git rev-parse` and `python scripts/check_docs.py`, and nothing else. Running a project's tests can install packages or touch real state, cannot be listed safely in `allowed-tools` for an unknown project, and would hang in a headless run. A pass on this machine would also turn into a false "known". So a command found in a manifest is stated with its source, a command that a README gives in code format keeps that source and is listed as unchecked, other prose is `Assumed:`, and each page ends with `## Checked and unchecked`, which says that no command was run. The question tells the user they can run a command and drop its label.

### Existing pages are left alone

A page that exists is never changed or diffed, because a redraft differs from run to run and a diff against a hand-edited page is noise. "Exists" covers a `Contributing` folder in another letter case and a page Home already links that covers the kind, so a re-run on a project that wrote its own pages shows no diff, which the issue's end-to-end run requires. A re-run still offers a missing link or row, as `docs.md` does for its docs-standard links.

### Answers given in advance are not accepted

An answer counts only when it comes after the page is printed, in reply to that question. An answer given earlier, such as "Write it" in the prompt of a headless run, does not count, and the command then writes nothing and reports `skipped (declined)`.

The reason is that three headless live runs (`claude -p --model sonnet`, with "Write it" given for every page in the prompt) wrote pages and the routing row that were never printed, and the result changed from run to run. In the second run a script wrote the row without printing it. In the third, page 2 was not printed. In the fourth, page 2 and the row were not printed. Three rounds of rewording the rule did not fix it. Only a question asked after the print forces a turn boundary, so only that enforces "shown and approved before it is written". The safe failure is nothing written, which the earlier headless run with no answers already showed. The cost is that the command cannot run unattended.

The write mechanics (pages, links, row, line endings, a passing docs check, no secret in a page) and the re-run that changes nothing were last seen in those earlier runs, before this change of wording. The interactive write path is unchecked.

### The file list includes untracked files

The evidence comes from `git ls-files --cached --others --exclude-standard`, not the tracked list alone. The init commands run back to back, so `wiki/`, `scripts/` and `openspec/` are often still uncommitted when this command runs, and the tracked list alone would hide them.

## Risks / Trade-offs

- [A drafted page states a wrong command] → each command names its source file, and the closing section says nothing was run.
- [A secret reaches the published wiki] → the command never reads `.env` files or key files, writes variable names only, and the question says the page is published.
- [A large repo or a monorepo] → the file list comes from `git ls-files`, only manifests, CI files, the README and `CLAUDE.md` are read, the layout page goes one folder deep, and a monorepo gets one section per package.
- [Adding the row pushes `CLAUDE.md` past the checker's size limit] → the command says so before it asks.
- [The command is missed after `/jois-init:docs`] → the line after the docs report names it, and the Docs Setup and Task Recipes pages list it.

## Migration Plan

Nothing migrates. Existing projects get the command on their next toolkit install and run it once. A project whose wiki already has contributor pages gets `exists` for each.
