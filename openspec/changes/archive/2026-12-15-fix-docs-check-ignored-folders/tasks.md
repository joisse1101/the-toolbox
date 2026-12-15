# Tasks

## 1. The checker counts a missing ignored folder as ignored

- [x] 1.1 In `toolkit/skills/jois-init-docs-templates/scripts/check_docs.py`, make `is_git_ignored` send `path.rstrip("/")` and a made-up child of it (`<bare>/docs-check-probe`) to one `git check-ignore -v -z --stdin` call and return True only when a match has a non-empty pattern that does not start with `!`; say why in its docstring (folder rules, CRLF blank line). Copy the file to `scripts/check_docs.py` so the two stay byte-identical. Bump the template `SKILL.md` version to 1.9.2, date 2026-12-14, and its pin in `toolkit/tests/test_init_docs_command.py`. Verify: `cmp` of the two checkers prints nothing.
- [x] 1.2 Tests: in `toolkit/skills/jois-init-docs-templates/scripts/tests/test_check_docs.py` and `scripts/tests/test_check_docs.py`, add tests with two-segment paths (such as `build/dist`): a missing folder ignored by a `dist/` rule passes when the inline path is written with and without a trailing slash; a missing folder no rule ignores still fails; a CRLF `.gitignore` written with `write_bytes` that holds a blank line does not exempt a missing path ending in `/`; a `!` negation does not count; a real rule above a blank CRLF line still counts. Verify: `python -m pytest` over both test files passes.
- [x] 1.3 Docs task: modified `wiki/toolkit/Docs-Setup.md` (the checker paragraph says that a missing folder ignored by a folder rule counts as ignored, that a blank or `!` rule does not count, and why). Keep the marker in `wiki/toolkit/Task-Agent.md`. Verify: `python scripts/check_docs.py` passes, also from a fresh `git worktree add` under `.scratch/` that has no `.claude/skills/`, and fails there for `wiki/toolkit/Task-Agent.md` line 11 with the marker removed in that worktree only.

## 2. The unmarked-file question says what a yes loses

- [x] 2.1 In `toolkit/commands/jois-init/docs.md`, section "Files without markers", extend the whole-file template bullet: the question says the file has no markers, names the repo's own edits by a short summary of the diff, says a yes replaces the file and loses them, and names a line that states the repo owns the file when there is one. Keep the rule. In step 2, point "Ask once per file" at the section "Files without markers". Bump the version to 1.11.1, date 2026-12-14. Verify: the section reads as the `toolkit-init-docs` delta spec.
- [x] 2.2 Tests: in `toolkit/tests/test_init_docs_command.py` update the version pin and pin the new question wording. Verify: `.venv/Scripts/python -m pytest tests/test_init_docs_command.py` from `toolkit/` passes.
- [x] 2.3 Docs task: modified `wiki/toolkit/Docs-Setup.md` (the paragraph on files without markers says what the question names). Verify: `python scripts/check_docs.py` passes.

## 3. Whole-change tests

- [x] 3.1 Run the project's test commands for the whole change and fix any failures. Verify: from `toolkit/` through `.venv`: `python check_toolkit.py` and `python -m pytest`; `node --test` over `toolkit/tests/story/*.test.mjs` and `toolkit/tests/protect/*.test.mjs`; from `viewer/`: `npm run lint`, `npm run typecheck`, `npm test`; at the root: `python -m pytest scripts/tests`, `npx openspec validate --specs` and `python scripts/check_docs.py`.
