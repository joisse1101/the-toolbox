# Tasks

## 1. Checker: the sidebar may link Home once

- [x] 1.1 In `toolkit/skills/jois-init-docs-templates/scripts/check_docs.py`, make `check_sidebar` fail only on a second link to `Home.md`. Name the sidebar and the line of that second link, and update the module and function docstrings. Verify: the file's docstring states "at most once".
- [x] 1.2 In the template's `scripts/tests/test_check_docs.py`, replace `test_sidebar_linking_home_fails_naming_the_sidebar` with two tests: one link to Home passes, and two links fail naming the second line. Verify: both tests exist and assert those outcomes.
- [x] 1.3 Copy both files over `scripts/check_docs.py` and `scripts/tests/test_check_docs.py`. Verify: `diff -q` reports each pair identical.
- [x] 1.4 Change the comment in the template's `wiki/_Sidebar.md` and in this repo's `wiki/_Sidebar.md` to say Home may be linked once, at the top. Verify: neither comment says "Do not link Home.md".
- [x] 1.5 In `toolkit/commands/jois-init/docs.md` step 4, remove the "sidebar links Home.md" advice, and change the step's `no routing row` advice to point at the table below the block. Verify: the step no longer says to delete a Home line.
- [x] 1.6 Update the sidebar sentence in `wiki/toolkit/Docs-Setup.md` and the check list in `wiki/toolkit/Task-Recipes.md`. Verify: both say a second Home link fails, and neither says any Home link fails.

## 2. Init: routing table outside the block, and the migration

- [x] 2.1 Rewrite `toolkit/skills/jois-init-docs-templates/claude-md-routing.md`: the heading and bullets go between the markers, with "Add one row per topic folder" as a bullet, and the starter table with its Home row goes directly below the end marker. Verify: the existing template test that runs the checker on the starter still finds the Home row, and the table lines sit after the end marker.
- [x] 2.2 In `toolkit/commands/jois-init/docs.md`, add the routing table to the repo-owned exceptions in the starter-pages note and the Markers section. Verify: the Markers section says the table carries no markers and a re-run never changes its rows.
- [x] 2.3 Rewrite step 6 of `docs.md` to cover three cases, as the spec says:
  - a fresh section is added as heading and bullets plus the starter table;
  - a `CLAUDE.md` with its own routing table gets only the heading and bullets;
  - a block that still holds a table is migrated in one diff.

  The migration moves hand lines above the heading, moves or merges the table, and reports `replaced` or `skipped (declined)`. When the heading cannot be found, it says that hand lines would be lost. Verify: the step names each case and the report values.
- [x] 2.4 Add `toolkit/tests/test_init_docs_command.py` in the style of `test_archive_command.py`. It pins that step 6 names the migration: hand lines above the heading, the table below the end marker, the merge into an outside table, and `skipped (declined)`. It also pins that the Markers section lists the routing table as repo-owned. Verify: the new tests read `docs.md` and assert each phrase.
- [x] 2.5 Bump `metadata.version` and `metadata.last_updated` of `docs.md` and of the template skill's `SKILL.md`. Verify: `python check_toolkit.py` reports no version or date problem for either file.
- [x] 2.6 Test the migration live on mock data. Build three mock repos under `.scratch/init-migration/`, one for each starting point in design.md, with made-up rows and pages. Install the edited command and template at project scope into each, and run `/jois-init:docs` there. Give the answers in the prompt: yes to the routing question for two repos, no for the third. Verify:
  - each accepted diff keeps every row and hand line;
  - the declined repo is unchanged and reports `skipped (declined)`;
  - `python scripts/check_docs.py` passes in all three.
- [x] 2.7 Update `wiki/toolkit/Docs-Setup.md`: the routing table sits outside the block and belongs to the repo, a re-run migrates an old block, and the reasons are kept. Verify: the page names the three migration moves and the declined report.

## 3. OpenSpec archive guidance

- [x] 3.1 Rewrite the line in `toolkit/skills/jois-init-docs-templates/openspec-archive-guidance.yml` so that it names updating the affected page, listing each new page in `wiki/_Sidebar.md`, linking a new topic folder from `wiki/Home.md` and adding its routing row in `CLAUDE.md`, then running `python scripts/check_docs.py` and fixing every problem it reports. Verify: the line names all four.
- [x] 3.2 Copy the new line into the `jois-init:docs` block of this repo's `openspec/config.yaml`, leaving the `jois-init:opsx` block unchanged. Verify: `git diff openspec/config.yaml` shows only that line changed.
- [x] 3.3 Mention the extended guidance where `wiki/toolkit/Docs-Setup.md` describes the OpenSpec guidance. Verify: the page names the navigation edits.

## 4. Archive: navigation for new pages and folders

- [x] 4.1 In `toolkit/commands/jois-code/archive.md` step 5, replace "Map a link to its `overview.md` from `wiki/Home.md`" with navigation targets for each created page, as the spec says:
  - a Home link and a sidebar link, after the last sibling and in its form;
  - a new group at the end for a new folder;
  - a routing row for a new folder, with the user guide page in the same cell when the slice adds one.

  Verify: step 5 lists Home, `_Sidebar.md` and `CLAUDE.md` as targets.
- [x] 4.2 Add the rule for finding the routing table to `archive.md`: the first table linking under `wiki/<folder>/`, then the table linking `wiki/Home.md`, then a starter table. Archive appends after the last row in that table's column style, and writes no row and says so when there is no root `CLAUDE.md`. Verify: the three-step order appears once, in that order.
- [x] 4.3 In `archive.md`, extend step 7 and the run-mode bullets: show each navigation diff when started by the user, and in run mode write it and log one `decisions.md` bullet per edit. Verify: the run-mode text shows a decisions bullet shape for a navigation edit.
- [x] 4.4 Widen the write scope in `archive.md`:
  - add `Edit(CLAUDE.md)` and `Bash(git add CLAUDE.md)` to `allowed-tools`, but no `Write(CLAUDE.md)`;
  - change the Rules bullets and the description to "wiki/, plus appending to the root CLAUDE.md";
  - add `CLAUDE.md` to the paths that step 9's staging check accepts and stages.

  Keep the refusal of a spec-change row for `../CLAUDE.md`. Verify: the frontmatter holds both new tools, and the refusal sentence is unchanged.
- [x] 4.5 Update `toolkit/tests/test_archive_command.py`:
  - the pinned write-tool list includes `Edit(CLAUDE.md)` and still excludes `Write(CLAUDE.md)`;
  - the staging test accepts `Bash(git add CLAUDE.md)`;
  - new tests pin the table-finding order and the sidebar target.

  Verify: the tests assert each of these.
- [x] 4.6 Bump `metadata.version` and `metadata.last_updated` of `archive.md`. Verify: `python check_toolkit.py` reports no version or date problem for it.
- [x] 4.7 Test archive live in the sample's mock repo, as `CLAUDE.md` describes:
  - build the stage before archive with `build-mock-repo.ps1 -Stage <stage before archive> -Reset`;
  - reinstall `jois-code` at project scope into `.scratch/mock-app`;
  - check which copy the session loads;
  - archive a slice that adds a new folder, once started by the user and once in run mode.

  Verify:
  - Home, the sidebar and the routing row are written with no hand fix;
  - `decisions.md` holds one bullet per navigation edit in run mode;
  - `python scripts/check_docs.py` passes in the mock repo.
- [x] 4.8 Update the archive section of `wiki/toolkit/Command-Details.md`: archive now adds the Home and sidebar links per page and the routing row per folder, finds the table by its links, and may append to the root `CLAUDE.md`. Verify: the page names each of these, and the old "Home link from overview.md only" text is gone.

## 5. This repo's own CLAUDE.md

- [x] 5.1 Migrate this repo's root `CLAUDE.md` by following the new step 6 of `docs.md`. The heading and bullets stay between the markers, and the table with all its rows moves directly below the end marker, word for word. Verify: `git diff CLAUDE.md` shows only the move and the bullet change, with no row added or removed.

## 6. Whole-change checks

- [x] 6.1 Run the project's test commands for the whole change and fix any failures. If `sample-stages.test.mjs` fails because archive's output format changed, stop and ask the user before recording the sample again, because recording costs model tokens. Verify:
  - from `viewer/`: `npm test`, `npm run lint` and `npm run typecheck`;
  - from `toolkit/`: `python check_toolkit.py` and `python -m pytest`;
  - `node --test toolkit/tests/story/*.test.mjs`;
  - `python scripts/check_docs.py`;
  - `python -m pytest scripts/tests`.

## Workflow follow-up

- Archive the change with `/opsx:archive`, following the extended guidance line, then open the PR with `/jois-git:write-pr`.
- Tick change 2 in issue 172's Definition of Done once the PR merges.
