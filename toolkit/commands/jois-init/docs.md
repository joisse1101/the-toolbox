---
name: "JOIS: Init Docs"
description: "Set up the docs process in this project, for GitHub or GitLab: nested pages in wiki/, a drift checker, a builder, a one-way wiki publish (workflows on GitHub, a publish script and a pre-push hook on GitLab) and a docs standard page"
allowed-tools: Bash(git status:*), Bash(git remote:*), Bash(git diff:*), Bash(git rev-parse:*), Bash(git config --get:*), Bash(chmod +x:*), Bash(python scripts/build_wiki.py:*), Bash(python scripts/check_docs.py:*), Bash(python .claude/skills/jois-init-docs-templates/scripts/check_docs.py:*), Bash(python ~/.claude/skills/jois-init-docs-templates/scripts/check_docs.py:*), Bash(python .claude/skills/jois-init-docs-templates/migrate/sort_wiki.py:*), Bash(python ~/.claude/skills/jois-init-docs-templates/migrate/sort_wiki.py:*), Bash(python -m pytest scripts/tests:*), Bash(openspec list:*), Bash(openspec status:*), Read, Glob, Edit, Write
disable-model-invocation: true
metadata:
  version: "1.12.0"
  last_updated: "2026-12-18"
---

Set the docs process up in the project this runs in.

The pages live in `wiki/` at the repo root as nested topic folders and are the source of truth.
The project's wiki on its host (GitHub or GitLab) is a one-way copy of them.

## Rules

- Every file this command writes comes from the template folder `jois-init-docs-templates`.
- Read the templates from `<project>/.claude/skills/jois-init-docs-templates/`, else from `~/.claude/skills/jois-init-docs-templates/`.
- If neither folder exists, say so, name `Install-Toolkit.ps1` and stop.
- Write nothing in that case, not even part of the setup.
- Ask about each write on its own yes/no question, in plain words.
- Say why the write is needed and what it changes.
- Never combine two writes in one question.
- Never write after a no. Carry on with the next write.
- The nested pages sit directly in `wiki/`.
- Never create a `docs/wiki/` folder.
- Build the flat output only in a temporary folder, never in the repo.
- Write only inside this project.
- The one exception is the git hooks folder, which the GitLab hook in step 4 uses. It is inside the project's git directory. In a worktree it is the main checkout's shared `.git/hooks`, and it counts as inside the project.
- A re-run never changes an existing starter page. `wiki/Home.md` and `wiki/_Sidebar.md` carry no markers, because the repo owns them from the first write.
- The one change a re-run may make to an existing Home or sidebar is one added link line to `Writing-The-Docs.md`, with a new `## About the docs` heading when Home has none, after its own yes (step 5).
- The `CLAUDE.md` routing table is repo-owned in the same way. It carries no markers, and a re-run never changes its rows. Only the migration in step 7 moves rows, and it keeps every one. The project, `/jois-code:archive` and `/jois-init:contributing` append rows; this command never does.
- The `## This project's conventions` section of `wiki/Writing-The-Docs.md` is repo-owned in the same way. It carries no markers, and a re-run never changes it.

## Host

The host decides which files the command writes. Read it once, in step 1, and use it in every later step.

Run `git remote get-url origin` and take the host name from the URL. Three forms occur:

- `https://<host>/<path>`
- `ssh://git@<host>/<path>`
- `git@<host>:<path>`

Classify the host:

- `github.com` means GitHub.
- A host name containing `gitlab` means GitLab.
- Any other host, or no `origin`, means the host is not known. Ask one question: is the project on GitHub or GitLab? Name the evidence found: `.github/workflows/`, `.gitlab/` and `.gitlab-ci.yml`, each only when it exists.

When the question gets no answer, such as in a headless run, the host stays unknown. Then write only the host-neutral parts: the checker, the builder, their tests, the starter pages, the docs standard page and the OpenSpec guidance. Skip the workflows, the publisher, the hook and the routing block, and say which parts were skipped.

Never call `glab` or `gh` to find the host. A repo with no `origin` still gets the setup, as far as the host allows.

## Markers

- A managed block sits between `jois-init:docs begin` and `jois-init:docs end` comment lines.
- The comment syntax is the file's own: `# ...` in Python and YAML, `<!-- ... -->` in markdown.
- A marker is a whole line that starts, after any indent, with the comment opener and the marker text.
- Text inside a line, such as a string in a script that names the marker, is not a marker.
- Every template already carries its markers, so copy it as it is.
- If the target already holds the markers, compare the lines between them with the template, ignoring line endings (a CRLF and an LF copy of the same text are the same).
- If they are the same, report the block as unchanged.
- If they differ, show the diff and ask before replacing the block.
- A yes replaces the lines from the begin marker to the end marker in place.
- A no leaves the block as it is and the report shows the part as `skipped (declined)`.
- Keep every line outside the markers as it is. The one exception is a hand-written `wiki/` entry in `operations.archive.guidance`, removed only after its own yes (step 8).
- Never add a second copy of a block.
- The four OpenSpec blocks in `openspec/config.yaml` share one marker text. Tell them apart by the list that holds each, never by the marker alone, and compare and replace each against its own template (step 8).
- A hand edit between the markers is never overwritten without a yes.
- The `CLAUDE.md` routing table is the exception. It is repo-owned, so it carries no markers and sits directly below the routing block's end marker. A re-run never compares it with the template and never changes its rows.
- The `## This project's conventions` section of `wiki/Writing-The-Docs.md` is the second exception. The page's title and standard text sit between the markers. The section is repo-owned, so it carries no markers and sits directly below the end marker. A re-run never compares it with the template and never changes it.

## Files without markers

- This covers an existing `CLAUDE.md`, workflow file, script or `openspec/config.yaml` that holds no `jois-init:docs` markers.
- If it is the same as the template, ignoring line endings, report it as unchanged.
- Otherwise show the diff and ask before changing it.
- A whole-file template (script, test, workflow): a yes replaces the file. The question says that the file has no markers, names the repo's own edits by a short summary of the diff, and says that a yes replaces the file and loses those edits. When a line in the file states that the repo owns it, the question names that line, because the person can then see the file was kept on purpose.
- A section template (`CLAUDE.md` routing, OpenSpec guidance): a yes adds the block and keeps the rest of the file. The OpenSpec section template is four blocks, one per list, written as step 8 says. The `CLAUDE.md` routing section also brings its starter table, unless the file already has a routing table (step 7).
- Add a section after one blank line, except that a `CLAUDE.md` routing block takes the place of an existing `## Where the docs are` heading line (step 7), and write it in the target file's line ending (LF or CRLF), so the file never mixes the two.
- A YAML block is the exception to the blank line: it goes at the end of its list with no blank line.
- On a no, leave the file untouched and report `skipped`.
- A `pre-push` hook without markers is never replaced and never appended to. Step 4 says what to do.

## Steps

1. **Check the project (read-only).**
   - Run `git status`. If this is not a git repository, say so and stop. Write nothing.
   - Read the host, as the Host section says. Run `git remote get-url origin`, classify the URL and report the host. If the host is not known, ask the one host question now, before any question about a write.
   - A missing `origin` does not stop the setup. Say the wiki cannot be published until one exists.
   - Look for `wiki/`, a root `CLAUDE.md`, `openspec/config.yaml` and the host's PR template: `.github/pull_request_template.md` on GitHub, `.gitlab/merge_request_templates/Default.md` on GitLab.
   - Look for managed files of the other host, which means files that hold `jois-init:docs` markers. On GitLab these are `.github/workflows/docs-check.yml`, `.github/workflows/wiki-publish.yml` and `.github/pull_request_template.md`. On GitHub these are `scripts/publish_wiki.py`, a `pre-push` hook in the hooks folder and `.gitlab/merge_request_templates/Default.md`. Name each one found, say it does not run on this host and delete none of them.
   - Look for the template folder, as in the Rules.
   - Report all findings in plain words before the first question about a write.
2. **Sort the wiki.**
   - Why: the checker, the docs standard and the routing block assume the pages sit in the tree of audience, component and layer folders that the Sorting section of the template's `wiki/Writing-The-Docs.md` describes. A wiki that does not follow it is migrated once, on one question, before anything is written.
   - **The read-only check.** Run `python <templates>/scripts/check_docs.py --root . --only sorting`, where `<templates>` is the template folder found in the Rules. It writes nothing and prints only sorting problems. It prints `sorting check passed` and exits zero when there are none.
     - A wiki with no sorting problem, a project with no `wiki/` and a project with no page outside the root pages all count as sorted.
     - When the wiki is sorted, report `wiki sort: unchanged`, ask nothing about sorting and go on to step 3.
   - **The move map.** When the check names problems, draft a move map: read the template's Sorting section, the pages and the code layout, and give each page that is not in a sorted place a new path under `wiki/`.
     - Every target must be a sorted place, no two pages may share a target and every unsorted page must be mapped.
     - Also draft a routing row, in the routing table's column style, for each folder the routing rule needs and the table lacks.
   - **The dry run.** Run `python <templates>/migrate/sort_wiki.py --root . <<'EOF'` with the map as a quoted heredoc on the same command line, as `{"moves": {"<old path>": "<new path>"}, "routing_rows": ["<row>"]}` and a closing `EOF` line. A heredoc writes no file and keeps the command matching the `allowed-tools` patterns. The paths are relative to `wiki/`, and `routing_rows` is optional.
     - The script warns on standard error about each inline-code `wiki/<folder>/` path in other markdown that names a folder that will not exist after the moves. It never rewrites one, because a folder can split across audiences.
     - Without `--apply` the script writes nothing. It prints the moves and a unified diff of every file it would change.
     - When it refuses the map, fix the map from its message and run it again.
   - **The one question.** Show the map as a table of old path and new path, and the script's whole diff. Ask one yes/no question for the whole migration: it moves the pages with `git mv`, rewrites the links to them, rebuilds `wiki/_Sidebar.md` and `wiki/Home.md` and appends the routing rows shown. Fix each stale folder path the script warned about in the same question: name the edit in the diff you show, make it by hand after a yes, and make none after a no.
   - **A yes.** Run the same command again with `--apply` and the same map. The files written equal the diff shown. Then run the read-only check again and report what it prints. Report `wiki sort: replaced`, and state the setup note of a migration before the report (see Setup notes).
   - **A no.** Change nothing. Report `wiki sort: skipped (declined)`. The wiki is then not sorted, and the parts that wait for a sorted wiki are skipped in steps 3, 5 and 7, each with the reason "wiki not sorted".
3. **Add the checker, builder and tests.**
   - Files: `scripts/check_docs.py`, `scripts/build_wiki.py`, `scripts/tests/test_check_docs.py`, `scripts/tests/test_build_wiki.py`, all from the template's `scripts/` folder.
   - Why: the checker fails the build when a page drifts from the repo, and the builder makes the flat wiki pages.
   - Ask once per file, as the Rules say in the section "Files without markers". A file that matches its template is reported as unchanged and not asked about.
   - The scripts need only Python.
   - **Waits for a sorted wiki.** When the wiki is not sorted after step 2, do not offer `scripts/check_docs.py` or its test. Report the checker as `skipped`, say the wiki is not sorted, and keep the project's own checker as it is. Why: the new checker rejects a layout the wiki still has, so it would block pushes the old checker allows.
     - The builder and its test are not affected by sorting. Ask about them as above.
     - The later steps that say "step 3 was refused" mean that the project has no checker, so a kept checker counts as present.
4. **Add the docs check.**
   - On GitHub, ask about `.github/workflows/docs-check.yml` (from `workflows/docs-check.yml`).
   - The workflow runs the checker on every pull request.
   - On GitLab, write no workflow. Ask about the `pre-push` hook.
   - On an unknown host, skip both and say so.
   - Sorting does not gate this step. Offer the workflow or the hook on an unsorted wiki too, because they run whichever checker the project has.
   - **The old PR line.** Earlier versions of this command added one checklist line to the host's PR template. It is no longer written, because it predates `/jois-git:write-pr`, which builds the PR body from its own template, and the wiki duty it reminded of is enforced by the OpenSpec docs rules and by `scripts/check_docs.py`. A re-run offers to remove an old one.
     - Look in the host's PR template: `.github/pull_request_template.md` on GitHub, `.gitlab/merge_request_templates/Default.md` on GitLab. When the file is missing or holds no `jois-init:docs` block, ask nothing and add no `PR line` field to the report.
     - When it holds a block, show its removal as a diff and ask on its own question.
     - A yes removes the begin marker line, the end marker line and the lines between them. Every other line stays, in the file's own line ending. When only blank lines remain, delete the file. Report `PR line: removed`.
     - A no leaves the file as it is. Report `PR line: kept (legacy)`.
     - On an unknown host, ask nothing. Name the block in the findings when a PR template of either host holds one.
     - A PR template of the other host is never touched. Step 1 names it with the other host's managed files.
   - **The GitLab hook.** The template is `hooks/pre-push`. It runs `scripts/check_docs.py` before each push, because the project has no CI runner.
     - The target is the file `pre-push` in the folder that `git rev-parse --git-path hooks` names.
     - Write it with LF line endings, exactly as the template has them, even when the installed template copy has CRLF. Then run `chmod +x` on it.
     - First run `git config --get core.hooksPath`. If it prints a value, write nothing, show the line to add to the hook in that folder, and report `skipped`.
     - If a `pre-push` hook exists and holds no markers, never replace it and never append to it. Show the line to add, `python scripts/check_docs.py || exit 1`, and say to put it before any `exec` line of that hook and to use `python3` where `python` is not Python 3. Report `skipped`.
     - If it holds the markers, follow the Markers section.
     - Skip the hook when step 3 was refused, because the checker is not there. Say why.
     - The hook blocks every push while the check fails. So when the check in step 5 or step 10 still fails, for example on a missing routing row, say that pushes stay blocked until it passes.
5. **Add the `wiki/` skeleton.**
   - Why: the checker and the publish step need a `Home.md` and a `_Sidebar.md`, and the repo then edits both by hand.
   - Ask first. Then copy the template's `wiki/Home.md` and `wiki/_Sidebar.md` into `wiki/`, each only when it is missing.
   - When the wiki is not sorted after step 2, write neither starter page, because a wiki exists and the starter pages describe the sorted layout.
   - Never change an existing `Home.md` or `_Sidebar.md`, except for the link append below. Ask about no other change. Say that the repo edits them by hand.
   - Skip this step if step 3 was refused, because the checker is not there. Say so. That covers the docs standard page and its link questions too.
   - **The docs standard page.** Ask on its own question, after the starter pages.
     - Say that the two link questions for Home and the sidebar follow.
     - Why: the page holds the docs standard that every page follows, and the checker wants each page linked from Home and the sidebar.
     - The template is `wiki/Writing-The-Docs.md`. Copy it into `wiki/` when it is missing.
     - When it exists, follow the Markers section.
     - It does not depend on the host, so write it on an unknown host too.
     - **Waits for a sorted wiki.** When the wiki is not sorted after step 2, do not offer the page or its managed block. Report `docs standard: skipped`, say the wiki is not sorted, and ask no link question. Why: the block would state a rule that the wiki breaks.
   - **The link appends.** Ask one question per file, for an existing `Home.md` or `_Sidebar.md` that does not link the page.
     - A link counts as present when any line links `Writing-The-Docs.md`. Then ask nothing about that file.
     - A Home or sidebar that this command just wrote from the template already holds the link, so it gets no question.
     - If the page was declined and does not exist, ask no link question.
     - Add the link line, with the new section heading when Home has no `## About the docs` section, and change no other line. Show the addition as a diff. Write it in the file's own line ending.
     - The Home line is `- [Writing the docs](Writing-The-Docs.md): page kinds, audience, readability rules, glossary and certainty labels`.
     - Put it after the last link line of the `## About the docs` section, when Home has a `##` heading whose text is `About the docs`, in any letter case. When that section holds no link line, put it directly under the heading, after one blank line.
     - Without that heading, add a new `## About the docs` section at the end of the file: one blank line, the heading, one blank line and the link line. Do this even when Home has a `## Contributing` section, which stays unchanged, because the standard page is about the docs and not a contributor page.
     - The sidebar line is a top-level link, `- [Writing the docs](Writing-The-Docs.md)`, with no indent. Give it a purpose only when the sidebar's top-level links have one.
     - The root block is the links before the first group line, a group line being a bold line such as `**User guide**`. Put the sidebar line after the last link line of the root block. When the root block holds no link, put it directly before the first group line. When the sidebar has neither a link nor a group, such as a starter page from an older version that holds only a comment, put it before the closing comment, or at the end of the file when there is none.
     - After a no, say that the check keeps failing until the link is added by hand, and on GitLab that pushes stay blocked.
   - Then, after all these writes, run `python scripts/check_docs.py` and report what it prints. When the checker was skipped for an unsorted wiki, this runs the project's own checker, if it has one.
   - If it fails on pages the project already had, show the failures and change nothing.
   - If it says `no routing row`, a topic folder of `wiki/` has no table row in the root `CLAUDE.md`. Tell the user to add one table row by hand that links a page under `wiki/<topic>/`. The row goes in the routing table, which the repo owns. Step 7 offers the routing section, with its starter table, when there is none. Outside step 7, the command never edits an existing `CLAUDE.md`, and it never changes the rows of a routing table.
6. **Add the publisher.**
   - This comes after the checks, so a repo never publishes pages that nothing guards.
   - On GitHub, ask first. Then write `.github/workflows/wiki-publish.yml` from `workflows/wiki-publish.yml`.
   - If the file already holds the markers, follow Markers instead: show the diff and ask before replacing.
   - On GitLab, write no workflow. Ask once per file about `scripts/publish_wiki.py` and `scripts/tests/test_publish_wiki.py`, both from the template's `scripts/` folder.
   - The GitLab publisher runs the checker before it publishes, so skip it when step 3 was refused, and say why.
   - Never run a real publish from this command.
   - On an unknown host, skip this step and say so.
   - Sorting does not gate this step. Offer the workflow or the publisher on an unsorted wiki too, because they run whichever checker the project has.
   - After the workflow, the script or the test is added or replaced, state the setup notes for the host.
   - After a no, or when everything is unchanged, do not state them.
7. **Offer `CLAUDE.md` routing.**
   - Ask separately, as one diff with one question. The section comes from `claude-md-routing.md` on GitHub and from `claude-md-routing-gitlab.md` on GitLab. The heading and bullets sit between the markers, and the starter table with its Home row sits directly below the end marker.
   - On an unknown host, skip the routing block and say so.
   - **Waits for a sorted wiki.** When the wiki is not sorted after step 2, do not offer the routing block. Report `CLAUDE.md routing: skipped` and say the wiki is not sorted. Why: its bullet names the row rule of the sorted layout. The table and its rows stay as they are.
   - The table carries no markers. The repo owns it from the first write, so a re-run never compares it with the template and never changes its rows.
   - **Finding a routing table outside the markers.** It is the first markdown table, outside fenced code and outside the markers, that has a row linking a page under `wiki/<folder>/`. A link into a nested page counts. This is the rule `check_docs.py` and the archive command use for a routing row.
   - **No root `CLAUDE.md`.** Create it with the routing section: the block and the starter table.
   - **An existing heading.** Look in a `CLAUDE.md` with no markers for the first line that is exactly `## Where the docs are`, ignoring trailing spaces, outside fenced code. When there is one, the block replaces that line instead of going to the end of the file, so the file keeps one such heading. When there is none, the block goes to the end of the file.
   - **A fresh section.** The file has no markers and no routing table outside them. Without an existing heading, add the block and the starter table at the end of the file, and do not rewrite the rest. With an existing heading, the block replaces the heading line, the starter table sits directly below the end marker with one blank line between, and the section's own lines follow the table unchanged.
   - **A `CLAUDE.md` with its own routing table.** The file has no markers and already holds a routing table. Without an existing heading, offer only the heading and bullets between the markers, at the end of the file. Add no second table and leave the existing table as it is. With an existing heading, the block replaces the heading line instead, and the existing table and every other line stay as they are.
   - **One diff, one question.** The question says that the existing heading is replaced by the block, when one is.
   - **No repair of an older file.** A re-run never removes a heading that sits outside the markers, because the repo owns every line there. "Block already matches" stays `unchanged`. The report may mention a second `## Where the docs are` heading outside the markers, to remove by hand, and writes nothing for it.
   - **Block already matches.** The file holds the markers and the lines between them match the template, ignoring line endings. Report `unchanged`, and do not compare the table.
   - **Block differs and holds no table.** Follow the Markers section: show the diff and ask before replacing the block.
   - **A block that still holds a table.** The file holds the markers and a table sits between them. Migrate it as one diff with one question. The new file keeps every row and every hand-written line, and it is built from three parts:
     - Hand lines above the heading: the lines between the begin marker and the line `## Where the docs are` move, word for word, to directly above the begin marker.
     - The heading and bullets stay between the markers, as the template has them. A line between the markers that the template already holds, or the old line `Add one row per topic folder as `wiki/` grows.`, is replaced by the template's text. Any other hand-written line between the markers is kept: move it to directly above the begin marker, after the hand lines above the heading, and name it in the question.
     - The table moves, word for word, to directly below the end marker, with one blank line between. This applies when no routing table sits outside the markers.
     - The merge into an outside table: when a routing table already sits outside the markers, append to it each row of the inside table whose links the outside table lacks. A row is lacking when no row of the outside table links the same pages. Put the new rows after the outside table's last row, in the outside table's column style (the same leading and trailing pipes, the same cell spacing, and the same number of columns, with empty cells for a column the row has no text for). Then remove the inside table, header and separator included. Never drop a row because it looks redundant.
     - When the heading `## Where the docs are` cannot be found, do not guess where the hand lines end. Still carry the table out, show the diff, and say that every other line between the markers would be lost, so the user can decline.
     - A yes writes the file and reports `replaced`. A no leaves the file as it is and reports `skipped (declined)`.
8. **Offer OpenSpec guidance.**
   - This applies only when `openspec/config.yaml` exists. Otherwise report it as `skipped` with "no OpenSpec".
   - Sorting does not gate this step. Offer the four blocks on an unsorted wiki too, because their wording applies only when `wiki/Writing-The-Docs.md` has a Sorting section.
   - **The four blocks are one write.** Ask once. The templates and their lists are:
     - `openspec-proposal-rules.yml` into the list `rules.proposal`
     - `openspec-tasks-rules.yml` into the list `rules.tasks`
     - `openspec-apply-guidance.yml` into the `guidance:` list of `operations.apply`
     - `openspec-archive-guidance.yml` into the `guidance:` list of `operations.archive`
   - Why one write: the archive check needs the planning rules, so a yes to the archive block alone would check work that nobody planned. It is one file and one setting, like step 4 of `/jois-init:opsx`, which writes two blocks on one question.
   - **Placement.**
     - All four blocks share the marker text, so identify a block by the list that holds it.
     - Create `rules:` before `operations:` when the file has no uncommented top-level `rules:` key. The stock config has a commented example, and it does not count.
     - Create each missing key and list.
     - Append each block at the end of its list, after the project's own entries. Never move or change those entries.
     - Indent each block to match its list. The templates carry four spaces for a rules list and six for a guidance list.
     - Skip a list that is not a block list, such as one written in flow style (`[a, b]`) or as a scalar, and report it. Never rewrite it. The other blocks are still offered.
     - Never touch the `jois-init:opsx` blocks.
   - **The write.**
     - Follow the Markers section for each block: compare it with its template, report a match as unchanged, and replace the block in place when it differs.
     - Show one diff (`git diff openspec/config.yaml`) for all four and ask once before keeping it.
     - A no restores the file as it was before the blocks were written, and reports `skipped (declined)`. The old archive block then stays, because it works on its own.
     - Do not ask when all four blocks already match their templates. Report `unchanged`.
   - **Hand-written docs lines come after a yes.** After the user keeps the four blocks, look for entries outside every marker block that name `wiki/`. Blocks that already match their templates count as kept.
     - In `operations.archive.guidance`, show each such entry and ask on its own question whether to remove it. Why: a line such as "update the page before archiving" contradicts the archive check of the new block.
     - A yes removes the whole entry. A no keeps it, and say that it may repeat or contradict the managed lines.
     - In `rules.proposal` and `rules.tasks`, only name each such entry in the findings and change nothing. Why: a project rule that names `wiki/` is not always a duplicate or a contradiction.
     - Never look inside a `jois-init:opsx` block.
     - After a no to the four blocks, ask no removal question, because the hand line is then the project's only docs guidance besides the old block.
   - **The parse check.**
     - After each write to the file in this step, run `openspec list`, or `openspec status` when that is not available.
     - If it fails, the YAML no longer parses. Restore the file, report `skipped` and say it was restored.
9. **Read back.**
   - Read each file written from disk and check its marker lines appear exactly once each, as the Markers section defines them.
   - In `openspec/config.yaml`, check the markers once per list: each of the four lists holds one begin and one end marker line of its docs block, and the `jois-init:opsx` blocks are as before.
   - Read a written hook back too, and check it has no CRLF line endings.
   - Read `wiki/Writing-The-Docs.md` back too, and check its begin and end marker lines appear once each.
   - Read a Home or sidebar that got a link append back, and check it holds that one line and the rest is as before.
   - Read a PR template that had its old block removed back too. Check that no `jois-init:docs` marker line remains and the other lines are as before, or that the file is gone when the block was its only content.
   - The routing table carries no markers, so the read-back does not look for any around it. After a migration, read `CLAUDE.md` again and check that every row and every hand-written line of the old file is still there.
   - After a migration, read `wiki/` again and check that each page of the move map sits at its new path and that the sorting run of step 2 printed `sorting check passed`.
   - List a part as added only after this read-back matched.
10. **Report in one line**, in the form below.
   - Then state the setup notes of the host if the publish workflow, the publisher or the hook was added or replaced.
   - Then, when step 2 was applied, state the setup note of a migration (see Setup notes), before the report.
   - Then, when the wiki is not sorted, name each part that waited for it as `skipped` with the reason "wiki not sorted": the checker and its test, the docs standard page and the `CLAUDE.md` routing block, and say the project's own checker was kept. Say that the builder, the workflows, the publisher, the hook and the OpenSpec guidance were still offered.
   - Then, when `wiki/` holds no folder named `contributing` in any letter case, name `/jois-init:contributing` in one line: it drafts the setup, testing and repository-layout pages, each after its own yes. This command does not draft them.
   - Then, if the other host's managed files were found in step 1, name them again in one line, say they do not run on this host and say none was deleted.
   - Then, if step 8 skipped a list because it is not a block list, name the list and say its block was not written.
   - Then, if the user declined a replacement and `python scripts/check_docs.py` still fails, name the file and say the check keeps failing until the block is replaced or fixed by hand.
   - Then say the first real publish is unchecked. On GitHub, say the first real publish is unchecked: it runs only on GitHub. On GitLab, say the first real publish to the GitLab wiki is unchecked until someone runs the publisher.

   On GitHub:

   ```
   host: github | wiki sort: unchanged | checker: added | builder: added | workflows: added | CLAUDE.md routing: skipped | OpenSpec guidance: skipped | docs standard: added
   ```

   On GitLab:

   ```
   host: gitlab | wiki sort: unchanged | checker: added | builder: added | publisher: added | pre-push hook: added | CLAUDE.md routing: skipped | OpenSpec guidance: skipped | docs standard: added
   ```

   When the host is not known, the line starts with `host: unknown`, and each host-dependent field (`workflows`, `publisher`, `pre-push hook`, `CLAUDE.md routing`) shows `skipped`. The last field, `docs standard`, does not depend on the host, so it still shows `added` when the page was written:

   ```
   host: unknown | wiki sort: unchanged | checker: added | builder: added | workflows: skipped | CLAUDE.md routing: skipped | OpenSpec guidance: skipped | docs standard: added
   ```

   Each field takes one value: `added`, `replaced`, `unchanged`, `skipped` or `skipped (declined)`.
   - `host`: `github`, `gitlab` or `unknown`. It is a name, not one of the values.
   - `wiki sort` (right after the host fields): `unchanged` when the wiki was already sorted or held no pages, `replaced` when the migration of step 2 was applied, `skipped (declined)` when the user answered no. It takes only these three values.
   - `checker`: `scripts/check_docs.py` and its test.
   - `builder`: `scripts/build_wiki.py`, its test and the skeleton.
   - `workflows` (GitHub only): `docs-check.yml` and `wiki-publish.yml`. If the two differ, write `docs-check=added, wiki-publish=skipped (declined)` when a replacement was declined.
   - `publisher` (GitLab only): `scripts/publish_wiki.py` and its test.
   - `pre-push hook` (GitLab only): the hook in the hooks folder. A foreign hook, or a set `core.hooksPath`, gives `skipped`.
   - `PR line` (only when step 4 found an old block in the host's PR template): `removed` or `kept (legacy)`. It is the one field with these values, and it sits right after the host fields. When no old block was found, the line holds no `PR line` field.
   - `CLAUDE.md routing` and `OpenSpec guidance`: the block in its file. For `CLAUDE.md routing`, `replaced` also covers a migration the user accepted and `skipped (declined)` a migration the user refused.
     - `OpenSpec guidance` covers all four blocks of step 8. It is `replaced` when any block was replaced, otherwise `added` when any block was added, otherwise `unchanged`. A removed hand-written line does not change it.
   - `docs standard`: `wiki/Writing-The-Docs.md` and its two link appends. It is separate from `builder`, which keeps covering the starter Home and sidebar.
     - Start from the value of the page itself: `added`, `replaced`, `unchanged`, `skipped` (step 3 was refused) or `skipped (declined)`.
     - When the page is `unchanged` and a link append was added, report `added`.
     - When a link append was declined, write the page and the links apart, for example `page=added, links=skipped (declined)`, because the check keeps failing until the link is added.

## Setup notes

State the notes of the host once the publish workflow, the publisher or the hook is added or replaced, before the report. None of these can be set by this command.

### After a migration

When step 2 was applied, state this once, before the report: every moved page gets a new published wiki name at the next publish, so links to the old published pages from outside the repo break. The links inside the repo were all rewritten, so only outside bookmarks are affected.

### GitHub

State these four facts:

- The repo's wiki must be enabled (Settings, Features, Wikis).
- One first wiki page must be created once in the web interface. Git cannot clone an empty wiki.
- Actions workflow permission must be set to read and write (Settings, Actions, General, Workflow permissions).
- Publishing deletes every wiki page that is not in `wiki/`. Wiki edits are warned about and then overwritten.

### GitLab

State these facts:

- The project's wiki must be turned on (Settings, General, Visibility, Wiki).
- Publishing needs a token in `WIKI_PUSH_TOKEN`, or a saved git login, that can push to the wiki: a fine-grained token with the wiki create, read, update and delete permissions, or a token with the `write_repository` scope from an account with a role such as Developer.
- Publish by hand from the default branch after a merge, with `python scripts/publish_wiki.py`. The option `--out DIR` builds the pages without pushing.
- Install the hook once in each clone, by running this command there. Or copy the template hook into the folder that `git rev-parse --git-path hooks` names.
- The hook checks the working tree, so an uncommitted fix passes it.
- Publishing deletes every wiki page that is not in `wiki/`. Wiki edits are warned about and then overwritten.
