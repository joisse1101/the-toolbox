# Tasks

## 1. Confirm the host CLI contract

- [x] 1.1 Read `gh release create --help` and the `glab release create` docs, and write the exact flags for the tag target, the title, the notes file and the existing-tag check into the Calls table of the command file before it is written; verify the flags are copied from those sources and none is invented

## 2. The command and its test

- [x] 2.1 Create `toolkit/commands/jois-git/write-release.md` with frontmatter (`name`, `description`, `disable-model-invocation: true`, `allowed-tools` limited to the remote read, `git fetch`, `git log`, `git describe`, `git ls-remote`, `git rev-parse`, `gh`/`glab` repo view, PR view, release create and auth status, `metadata.version` and `last_updated`) and the `PreToolUse` hook that refuses release delete, release edit, tag delete and forced or deleting pushes; verify `python check_toolkit.py` from `toolkit/` passes
- [x] 2.2 Write the Never list, the Host section (reading and classifying the host, the call table for `gh` and `glab`) and the steps: check, baseline, range, version suggestion, draft, scan, present and stop, publish, report; verify each requirement of `toolkit-write-release` maps to a step by reading the file against the spec
- [x] 2.3 Embed the notes layout: the header block, the eight sections in order, the "None in this release" and "None required" wording, the entry style with audience tags, the bold name and wiki link rule, and the first-release `Previous: none` line; verify the section names and order match the spec's list exactly
- [x] 2.4 Write the unverified-statement rules: the `[unchecked: <reason>]` mark, the presentation list, the strip pass, and the gate on Breaking changes and Migration steps with how the user confirms or tests a statement; verify the file says the gate blocks the confirmation word for those two sections only
- [x] 2.5 Add `toolkit/tests/test_write_release_command.py` in the style of `test_land_command.py`: the frontmatter flag, the required allowed calls, each blocked call refused and each allowed call passed by the hook's regex, and the eight section names in order; verify the file passes with `python -m pytest toolkit/tests/test_write_release_command.py` from the project's own `.venv`
- [x] 2.6 Dry-run the command in a mock git repo under `.scratch/` with merged-PR-style commits, a stub `gh` first on the PATH that records its calls and answers `pr view` from fixtures, once with no tag and once with a tag, stopping at the confirmation prompt; verify the stub never saw `release create`, the draft has the eight sections, an unchecked Breaking changes claim blocks the word, and `git status` in the real repo shows no change

## 3. Documentation

- [x] 3.1 Add a `/jois-git:write-release` section to `wiki/toolkit/Command-Details.md`: the baseline and no-tag question, the version suggestion, the layout, the unchecked marks and the gate, the confirmation word, and what the hook blocks; verify the section's claims match the command file line by line
- [x] 3.2 Add the `/jois-git:write-release` row to the `jois-git` table in `wiki/toolkit/Toolkit-Guide.md` beside `write-issue`; verify the row's command name and the manual-only wording match the command file
- [x] 3.3 Run `python scripts/check_docs.py` from the repo root; verify it exits 0

## 4. Check the whole change

- [x] 4.1 Run the project's own test commands for the whole change and complete any fixes the failures need; Verify: `cd toolkit; python check_toolkit.py; python -m pytest` and `python scripts/check_docs.py` and `openspec validate add-write-release-command --strict` all exit 0

## Workflow follow-up

- Archive the change after review so `toolkit-write-release` becomes a main spec.
- Cut the first real release with `/jois-git:write-release` once the change has merged. That run asks for a start point and a version because the repo has no tag, and it is the only place live publishing is exercised.
