# Design

## Context

The four items are independent and each is small. The two that touch `toolkit/` share one test command, and the viewer and the two outside projects have their own checks. See `proposal.md` for the reasons and the scope.

Four facts shape the approach, and each was checked in the explore session, not assumed:

- `build-mock-repo.ps1` applies `built.patch` with `git am`. That makes new commits with new ids, so the `Reviewed commit` in the saved `review.md` and the `Tested commit` in the saved `validation.md` name commits that no rebuilt repo contains. Archive's currency check then refuses the slice. The patch adds `wiki/Streaks.md` and a Home link but no `_Sidebar.md` line, and the docs checker fails a page that the sidebar does not list.
- The mock repo git-ignores `.plans/`, so the saved `review.md` and `validation.md` are untracked. The `HEAD` after the last patch commit is therefore the commit the recorded results describe, and the only commit the archive stage adds later is a wiki-only one, which archive's currency rule already allows.
- A bare `Edit(CLAUDE.md)` in a command header matches any `CLAUDE.md` below the working folder. `./CLAUDE.md` behaves the same. `/CLAUDE.md` matched only the root file and refused a nested one. This was tested in a throwaway repo with three one-line commands run headless on Sonnet, one per form, with project settings only so that the user's own allow rules could not mask the result. The permissions docs say a leading `/` anchors at the settings source and do not say what it anchors to in a command header, so the live result is the only evidence for that case.
- Of the three viewer test folders, only `project-config-projects` survived a full `npm test` on this machine (764 tests passed). Its test removes its `t-*` children but never the parent. The other two tests already remove their folder in an `after` hook, so they can leave it behind only when the file fails before the hook is registered or the process is killed. That was not reproduced.

## Goals / Non-Goals

**Goals:**
- A mock repo built at `validated` passes the docs checker and is accepted by archive with no hand fix.
- Archive's header pre-approves an edit of the root `CLAUDE.md` and of no other `CLAUDE.md`.
- `npm test` in `viewer/` leaves `.scratch/` as it found it, including when a test file fails early.
- The two outside projects pass the checker that `origin/main` ships, and the story-to-code one no longer keeps a hand-written section inside the managed markers.

**Non-Goals:**
- Re-recording any stage. It costs model tokens and the saved results are fine once the rebuild is corrected.
- Editing `built.patch` or any file under `stages/`.
- Migrating the managed block of the opsx reference project. Its block table holds a single `Home` row, so nothing is at risk and the next init run migrates it.
- Any of the eight changes of #172, including host-aware init.

## Decisions

### The build script corrects the rebuild, not the recorded stage

After the `built` stage's patch applies and its files are copied, the script lists the missing sidebar link in a small commit of its own, then rewrites the two recorded commit ids to `git rev-parse HEAD`. It does the rewrite after every stage's files are copied, so a later stage's `validation.md` gets the same treatment, and it only touches a line that has the form `Tested commit: <40 hex digits>` or `Reviewed commit: <40 hex digits>`.

The alternative was to edit `built.patch` for the sidebar line. That mixes a hand edit into a file that is meant to be what the model produced, and the commit ids would still need a script step, so one mechanism covers both. Recording the stages again was rejected for its token cost and because it changes nothing the rebuild cannot correct.

Committing the sidebar line, and not leaving it as a working-tree change, keeps `git status` clean when the archive command starts and means the recorded commit is the one after the fix. The rewritten ids are in git-ignored files, so they need no commit.

### The root-only pattern is `/CLAUDE.md`

The header changes from `Edit(CLAUDE.md)` to `Edit(/CLAUDE.md)`. `./CLAUDE.md` was rejected because the live test showed it also matches nested files. A spelled-out absolute path was rejected because a header cannot name a machine-specific path. The command's own text already tells it to edit only the root file, so the header now matches what the step says.

The wiki records the rule in the archive section of `wiki/toolkit/Command-Details.md`, with the three forms and what each matched, so the next person who writes a header does not repeat the test. The archive version moves from `2.2.0` to `2.2.1`, and `test_command_is_model_startable_and_versioned` and the pinned `Write(`/`Edit(` list move with it.

### Viewer tests clean up in a way that survives an early failure

`project-config-projects.test.ts` removes the whole `project-config-projects` folder in its `after` hook, as `project-folders.test.ts` already does, with `{ recursive: true, force: true }`. The two server tests keep their folders under `.scratch/`, and their cleanup moves to a `process.on('exit')` handler registered on the line after `mkdtempSync`, so it runs when the file throws during import or a top-level `await`. `force: true` stops a missing folder from raising inside the hook.

The alternative was to move all of these folders to the system temp folder, which would also stop the litter. The server tests keep `.scratch/` on purpose so the project's rule that scratch files stay in the repo holds, and the viewer's other tests already use the same folder.

Verification is by listing `.scratch/` before and after `npm test`, as the issue asks. Because the two server leftovers were not reproduced, a second check runs each of those two test files with a forced early failure (an import that throws) and lists `.scratch/` again.

### The outside projects are edited by hand, uncommitted

Neither project is under this repo, so this change cannot commit to them. Each edit is left in the working tree for the user to review. Both files use Windows line endings, and the edits keep them, because a mixed file shows every line as changed in a diff.

The opsx project gets an `Ideas` row for the one idea page and user-guide links in the existing hand-written table next to the rows for the matching contributor pages (live and all sessions, overview, projects, files, terminals, the MCP server and the widget). The user-guide pages with no contributor page (settings, notifications, remote access and getting started) share one new row. The project is five commits behind its remote, so its branch is updated only after the user says so.

The story-to-code project gets the hand migration in three moves, following the migration described on the Docs Setup page: its hand-written "Where the code goes" section moves above the begin marker word for word, only the "Where the docs are" heading and bullets stay between the markers, and the routing table moves below the end marker with both rows kept and a new `hosting` row linking the hosting overview. The migration is done by hand because installing the edited init into the project would mean reinstalling the global toolkit, which needs the user's say-so.

Each project is checked with the `check_docs.py` from `origin/main` run with `--root`, and with its own `scripts/check_docs.py`. The first is the one that asks for the rows.

## Risks / Trade-offs

- [The rewritten commit ids make a saved validation look current when it is not] → The mock repo is a test fixture, and its `review.md` already says the validation is out of date. The script comment says why the ids are rewritten, and the sample README says the mock's results are a recorded walk, not a fresh run.
- [`/CLAUDE.md` in a header is undocumented] → The behaviour was observed on Claude Code 2.1.337. The pinned test fails if the form changes, and the wiki note names the version it was tested on, so a later change in matching shows up as a failing live check, not as a silent over-approval.
- [The sidebar fix-up drifts from what the checker or archive expects] → `sample-stages.test.mjs` today only applies `built.patch` to the baseline app and never builds the mock repo or runs the docs checker, so nothing would catch the drift. This change adds a test that builds the mock at `validated` with the script's no-install option, runs `scripts/check_docs.py` in it and compares the two recorded commit ids with `HEAD`. The test skips, with a message, when PowerShell is not available, because the build script is PowerShell.
- [The two server tests' leftovers were not reproduced, so the fix may not be the cause] → The early-failure check in the task list reproduces the only path that skips the `after` hook, and the before/after listing covers the normal path.
- [Hand edits to two projects outside the repo can break their line endings or their rows] → Each is checked with both checkers and its diff is shown to the user before anything else happens, and nothing is committed or pushed.

## Open Questions

- None that change the specs or the task order. Whether to update the opsx project's branch before editing is asked of the user when that task starts, because it touches their repo's state.
