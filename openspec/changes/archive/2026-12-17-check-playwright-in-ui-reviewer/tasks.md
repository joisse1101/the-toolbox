## 1. ui-reviewer agent

- [x] 1.1 In `toolkit/agents/ui-reviewer.md`, add a "Browser tool" step before the Scope section: run `playwright-cli --version`, then `npx --no -- playwright-cli --version` (never plain `npx`, which can download); on double failure report `could not check, no browser tool` for every item with both failure texts and a project-local install hint (`npm install --save-dev @playwright/cli`), never a global install. Verify: `python -m pytest toolkit/tests/test_ui_reviewer.py` passes with the new assertions.
- [x] 1.2 Bump `metadata.version` to `1.2.0` and `last_updated` to `2026-12-17`. This change applies first; the artifact-access change bumps on top of 1.2.0. Verify: `python toolkit/check_toolkit.py` passes.

## 2. code-validator agent

- [x] 2.1 In `toolkit/agents/code-validator.md`, add the same preflight (with `npx --no`) for user-interface claims only, saying which check failed, with verdict `could not test` and reason `no browser tool`; backend and end-to-end claims stay tested. Verify: `python -m pytest toolkit/tests/test_code_validator.py` passes with the new assertions.
- [x] 2.2 Bump `metadata.version` to `1.6.0` and `last_updated` to `2026-12-17`. Leave `model: haiku` and `toolkit/benchmark/model-choices.md` untouched. Verify: `python toolkit/check_toolkit.py` passes.

## 3. Tests and docs

- [x] 3.1 Update `toolkit/tests/test_ui_reviewer.py` and `toolkit/tests/test_code_validator.py`: keep the existing "no playwright-cli skill", "`playwright-cli` through Bash" and serve-over-http assertions; add assertions for the preflight commands, the `could not check, no browser tool` wording and the no-global-install rule. Verify: `cd toolkit; python -m pytest` passes.
- [x] 3.2 Update the `ui-reviewer` and `code-validator` rows in `wiki/toolkit/Toolkit-Guide.md` to mention the preflight and its outcome. Verify: `python scripts/check_docs.py` passes.
- [x] 3.2b Update `wiki/toolkit/Task-Agent.md` (about line 117), where it says `code-validator` (version 1.5.0 ...), to version 1.6.0. Verify: `python scripts/check_docs.py` passes.
- [x] 3.3 Run `cd toolkit; python check_toolkit.py; python -m pytest` and `python scripts/check_docs.py` from the repo root. Verify: all exit 0.
- [x] 3.4 Confirm the package name that provides `playwright-cli` WITHOUT downloading anything (read the repo's own `playwright-cli` skill or docs, or `npm view` metadata only, if allowed; otherwise leave it as a documented assumption). Fix the hint text if it differs. Do not run `npx` without `--no`. Verify: the source of the name is noted in the task report.

Results: the full suite gave 1189 passed, and `check_toolkit.py` and `check_docs.py` passed. `npm view @playwright/cli name bin version` confirmed the package name, with no download. With `playwright-cli` hidden from the path, both preflight commands exited nonzero.
