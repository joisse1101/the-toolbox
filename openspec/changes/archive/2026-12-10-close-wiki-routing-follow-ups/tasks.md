# Tasks

## 1. Sample validated stage builds archivable

- [x] 1.1 In `toolkit/sample/story-to-code/build-mock-repo.ps1`, after the `built` stage's patch applies and its files are copied, add the missing `Streaks` link to the mock's `wiki/_Sidebar.md` in the form of the archived stage's sidebar, and commit it by itself. Verify by building `-Stage built -Reset -NoInstall` and running `python scripts/check_docs.py` inside `.scratch/mock-app/`, which must print `docs check passed`.
- [x] 1.2 In the same script, after each stage's files are copied, rewrite a line `Tested commit: <40 hex>` in `validation.md` and `Reviewed commit: <40 hex>` in `review.md` under the mock's `.plans/` to `git rev-parse HEAD`, leave every other line as it was, and add a comment that says why. Verify by building `-Stage validated -Reset -NoInstall` and checking that both lines equal `git rev-parse HEAD` in `.scratch/mock-app/` while the files under `stages/` are unchanged (`git status` in the repo shows nothing under `toolkit/sample/`).
- [x] 1.3 Add a test to `toolkit/tests/story/sample-stages.test.mjs` that builds the mock at `validated` with `-NoInstall` into `.scratch/`, runs `scripts/check_docs.py` there, compares both recorded ids with `HEAD`, and removes the folder afterwards. It skips with a message when neither `pwsh` nor `powershell` exists. Verify the test fails when the fix-up lines of 1.1 and 1.2 are commented out and passes with them.
- [x] 1.4 Update the sample's README (`toolkit/sample/story-to-code/README.md`) to say the script corrects the sidebar and the two recorded commit ids after the patch applies, and why. Verify that `python scripts/check_docs.py` passes at the repo root after the edit.

## 2. Archive pre-approves only the root CLAUDE.md

- [x] 2.1 In `toolkit/commands/jois-code/archive.md`, change `Edit(CLAUDE.md)` in `allowed-tools` to `Edit(/CLAUDE.md)` and move `metadata.version` from `2.2.0` to `2.2.1`. Verify with `grep -n "Edit(/CLAUDE.md)" toolkit/commands/jois-code/archive.md` showing the header line and no `Edit(CLAUDE.md)` left.
- [x] 2.2 In `toolkit/tests/test_archive_command.py`, update the pinned `Write(`/`Edit(` list, the `Edit(CLAUDE.md)` assertions and the version assertion, and add an assertion that the header names neither `Edit(CLAUDE.md)` nor `Edit(./CLAUDE.md)`. Verify that `python -m pytest toolkit/tests/test_archive_command.py` passes from `toolkit/`.
- [x] 2.3 In the archive section of `wiki/toolkit/Command-Details.md`, write down the matching rule: the bare name and `./CLAUDE.md` also match a nested `CLAUDE.md`, `/CLAUDE.md` in a command header matches the root file only, and the result was observed on Claude Code 2.1.337 with a nested file refused in a headless session. Verify that `python scripts/check_docs.py` passes.
- [x] 2.4 Test the edited command live, as `CLAUDE.md` asks for a story-to-code command edit: build the mock at `validated` (`-Reset`), reinstall only archive into it with `Install-Toolkit.ps1 -Scope project -Path .scratch/mock-app -Command jois-code -Force`, add a nested `CLAUDE.md` in the mock, and run archive headless on Sonnet with the answers in the prompt. Ask the user before starting, because it spends model tokens, and never touch the global copy. Verify that archive accepts the slice with no hand fix, edits the root `CLAUDE.md`, and leaves the nested one unchanged.

## 3. Viewer tests leave `.scratch/` clean

- [x] 3.1 In `viewer/test/backend/project-config-projects.test.ts`, remove the whole `project-config-projects` folder in the `after` hook with `{ recursive: true, force: true }`, as `project-folders.test.ts` does. Verify by listing `.scratch/` before and after `node --test --import ./test/setup.ts test/backend/project-config-projects.test.ts` from `viewer/`, which must show no new folder.
- [x] 3.2 In `viewer/test/backend/server-create-backlog.test.ts` and `viewer/test/backend/server-static.test.ts`, register the removal of each temp folder in a `process.on('exit')` handler on the line after `mkdtempSync`, with `{ recursive: true, force: true }`, and keep the existing `after` hook. Verify by making the dynamic `import('#backend/server.ts')` throw in a scratch copy of each file, running it, and listing `.scratch/`, which must show no `server-create-backlog-*` or `server-static-test-*` folder.
- [x] 3.3 Verify the issue's own check: list `.scratch/` before and after a full `npm test` in `viewer/`, and confirm no new folder remains. Remove any scratch copy made in 3.2.

## 4. Reference projects get their routing rows

- [x] 4.1 Ask the user whether to update the opsx reference project's branch, which is behind its remote, and do nothing to that branch until they answer. Verify by the user's answer written in the reply.
- [x] 4.2 In the opsx reference project's hand-written "Where to read" table, add an `Ideas` row linking its one idea page, add each user-guide page link next to the existing row for the matching contributor page (live and all sessions, overview, projects, files, terminals, the MCP server, the widget), and add one row for the user-guide pages with no contributor page (settings, notifications, remote access, getting started). Keep its Windows line endings, leave its managed block alone, and leave everything uncommitted. Verify that `python .scratch/checker/check_docs.py --root <project>` using the `check_docs.py` and `build_wiki.py` from `origin/main` prints `docs check passed`, that the project's own `scripts/check_docs.py` still passes, and that `git diff --stat` there shows only `CLAUDE.md` with no whole-file line-ending change.
- [x] 4.3 In the GitHub story-to-code reference project, migrate the routing table by hand: move the hand-written "Where the code goes" section above the begin marker word for word, leave only the "Where the docs are" heading and bullets between the markers, move the routing table below the end marker with its two rows kept, and add a `hosting` row linking the hosting overview page. Keep its Windows line endings and leave everything uncommitted. Verify with the same two checkers as 4.2 and with `git diff` there showing the moved lines unchanged.
- [x] 4.4 Show the user each project's diff and say which row each added line is. Verify that no file under this repo's tracked paths names either project or its path (search the change folder and the diff with `git grep` for the folder names), and remove the scratch checker folder.

## 5. Whole-change checks

- [x] 5.1 Run the project's own commands for the whole change and fix every failure they report: from the repo root `python scripts/check_docs.py`, from `toolkit/` `python check_toolkit.py` and `python -m pytest`, `node --test toolkit/tests/story/*.test.mjs` and `node --test toolkit/tests/protect/*.test.mjs`, and from `viewer/` `npm run lint`, `npm run typecheck` and `npm test`. Verify that each exits 0, and that `.scratch/` is empty or absent afterwards.

## Workflow follow-up

- Commit by concern, as the commit rule says: group 1 (sample), group 2 (archive), group 3 (viewer tests). Group 4 is outside this repo and is left uncommitted for the user.
- Open the pull request with `/jois-git:write-pr` when the user asks, and close issue #176 with it.
- Archive the change after review.
