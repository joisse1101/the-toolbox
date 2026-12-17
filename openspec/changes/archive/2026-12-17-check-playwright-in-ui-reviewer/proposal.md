## Why

The `ui-reviewer` agent drives the page with `playwright-cli` through Bash, but it never checks that the command exists. On a machine where `playwright-cli` is not installed, or is installed only globally in a place the agent's shell cannot run, every check fails mid-run with a raw error and the failure is not handled. The agent should find this out first, say so plainly, and never try to fix it with a global install.

## What Changes

- `ui-reviewer` runs a preflight before anything else: `playwright-cli --version`, then a project-local fallback `npx --no -- playwright-cli --version`, which never downloads a package.
- If both fail, the agent reports `could not check, no browser tool` for every artboard and state, with the exact failure text and what the user can install locally (a project-local `npm install --save-dev @playwright/cli`), and ends. It never installs anything globally and uses no system package manager.
- `code-validator` gets the same preflight for user-interface claims only. A failed preflight makes each UI claim `could not test` with the same reason. Backend and end-to-end claims are unaffected.
- The agent versions are bumped (`ui-reviewer` to 1.2.0, `code-validator` to 1.6.0) with `last_updated` 2026-12-17, the agent tests are updated, and the wiki rows for both agents, plus the `code-validator` version mention in `wiki/toolkit/Task-Agent.md`, are updated.
- Order: this change applies first, on its own branch and PR off `main`. It is small and independent. `verify-design-agents-artifact-access` also edits `ui-reviewer.md` and must bump its version on top of 1.2.0.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ui-reviewer-agent`: adds a browser-tool preflight and a `could not check, no browser tool` outcome.
- `code-validation`: adds the same preflight for user-interface claims, with a `could not test` outcome.

## Impact

- `toolkit/agents/ui-reviewer.md`, `toolkit/agents/code-validator.md` (text and metadata only; no model, tool or hook change).
- `toolkit/tests/test_ui_reviewer.py`, `toolkit/tests/test_code_validator.py`.
- `wiki/toolkit/Toolkit-Guide.md` (agent rows) and `wiki/toolkit/Task-Agent.md` (the `code-validator` version mention).
- Files shared with `verify-design-agents-artifact-access`: `toolkit/agents/ui-reviewer.md`, `toolkit/tests/test_ui_reviewer.py`, `wiki/toolkit/Toolkit-Guide.md`.
- `node viewer/scripts/sync-skill-logic.ts` is not needed: agents are not generated copies. Run it only if a skill source is touched, which this change does not do.
- No change to `toolkit/benchmark/model-choices.md`, because no model is touched.
