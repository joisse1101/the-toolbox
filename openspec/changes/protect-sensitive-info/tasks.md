# Tasks

## 1. Shared matching function and placeholders

- [x] 1.1 Create `toolkit/protect/Protect-Common.ps1` with the shared matching function: built-in patterns (artifact and canvas links, home-folder paths, credential shapes), the approved placeholder set, whole-word case-insensitive term matching, `re:` entries, and results as file, line and kind with no matched text. Verify with `node --test toolkit/tests/protect/match.test.mjs`, which feeds each scenario of `sensitive-info-guard` to the function on a fake list under `.scratch/`.
- [x] 1.2 Rename the fake artifact IDs in `toolkit/tests/story/` tests and fixtures (and the samples under `toolkit/sample/story-to-code/` that hold links) to IDs that start with `mock`. Verify with `node --test toolkit/tests/story/*.test.mjs` passing and with `check` over the tracked files, with an empty list, reporting no match.

## 2. The `jois-protect` command and launcher

- [x] 2.1 Create `toolkit/protect/jois-protect.ps1` with `list` (and `--mask`), `add` (with `--kind`, duplicate-safe), `remove` (with `--yes` for a regular expression or the last entry), `check <path>` and `doctor`, using strict mode and clear usage errors. Refuse to write the list when its path is inside a git repository. Verify with `node --test toolkit/tests/protect/cli.test.mjs`, which points the command at a fake list under `.scratch/` and covers the scenarios of `protect-term-list`.
- [x] 2.2 Create `bin/jois-protect.cmd`, a launcher that finds the script from `%~dp0` and runs it with `-NoProfile -ExecutionPolicy Bypass`, and holds no absolute path. Verify with `node --test toolkit/tests/protect/launcher.test.mjs`, which runs the launcher from an unrelated folder and checks the file for absolute paths.
- [x] 2.3 Make `doctor` report PATH (including the worktree case), the term list, and the two hook wirings, printing one fix command per problem and changing nothing. Verify with the doctor cases in `cli.test.mjs`, including a PATH entry under a `.trees` folder.

## 3. The hooks

- [ ] 3.1 Create `toolkit/protect/hook-write.ps1`, the Claude `PreToolUse` hook for Write, Edit and MultiEdit: read the call JSON from standard input, allow git-ignored target paths, exit 2 with file, line and kind on a match, and add no output when clean. Verify with `node --test toolkit/tests/protect/hook-write.test.mjs` using made-up call JSON and a temporary git repo under `.scratch/`.
- [ ] 3.2 Create the `pre-commit` and `commit-msg` hook files that call the shared function on the added lines of the staged diff and on the message file, and ignore matches in removed lines. Verify with `node --test toolkit/tests/protect/git-hooks.test.mjs` in a temporary repo under `.scratch/`.
- [ ] 3.3 Add a test that gives the same texts to the Claude hook, the pre-commit hook and `check` and compares their verdicts. Verify by running `node --test toolkit/tests/protect/parity.test.mjs`.

## 4. The rule and the docs check

- [ ] 4.1 Write `toolkit/rules/jois-env-protect-sensitive.md`: no `paths:` frontmatter, the metadata header, the four kinds of sensitive information, the approved placeholders and fake names, the rewrite instruction and the pointer to the hook and the list, with no term from any list. Add it to the unscoped rules in `toolkit/check_toolkit.py`. Verify with `cd toolkit; python check_toolkit.py`, and by running `check` over the rule file.
- [ ] 4.2 Update the docs: the Rules page (the rule and its count), the Toolkit Guide catalogue, the Install page (the PATH message, the hook snippets and the `jois-protect` commands), and `CLAUDE.md` (the new `bin/` folder, its small-and-trusted rule, and the PowerShell wording for toolkit scripts). Verify with `python scripts/check_docs.py`.

## 5. Installer message

- [ ] 5.1 Change `Install-Toolkit.ps1` so a full global install ends with the PATH message: the `bin/` path from `$PSScriptRoot`, the add-to-PATH command printed and not run, the `jois-protect doctor` hint, a worktree warning, quiet when `bin/` is already on PATH, and quiet for `-List`, `-Uninstall`, a named item and project scope. Update the header comment that says nothing else is touched. Verify with `node --test` on a new installer test in `toolkit/tests/` that runs the installer against a temporary home under `.scratch/` and checks each scenario of the `toolkit-skills` delta, including that PATH is unchanged.

## 6. Whole-change check

- [ ] 6.1 Run the project's own test commands for the whole change and complete any fixes the failures need. Verify with `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test toolkit/tests/story/*.test.mjs toolkit/tests/protect/*.test.mjs`, `cd viewer; npm test; npm run lint; npm run typecheck`, and `python scripts/check_docs.py`.
