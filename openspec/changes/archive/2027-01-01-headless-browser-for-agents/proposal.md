# Proposal
Depends on: none

## Why

`playwright-cli` starts the installed Chrome by default, and on Windows each start of full Chrome or Edge with a new profile can cause a failed sign-in of the user. Enough of them lock the account, which happened 20 times on 2026-12-31 (issue #273). Playwright's own small browser, `chromium-headless-shell` (called the headless shell below), caused none in 8 starts.

## What Changes

- The toolkit ships one `playwright-cli` settings file that names the headless shell. It installs with the `jois-code` commands.
- The `code-validator` and `ui-reviewer` agents open every page with that file, in both the `playwright-cli` form and the `npx --no -- playwright-cli` form.
- The Bash hook of both agents refuses a `playwright-cli open` without that file, and any option that picks another browser, so the choice does not rest on written advice alone.
- When the headless shell or the settings file is missing, each agent reports its browser checks as not done, with the reason and an install hint. It starts no other browser.
- A new global rule, `jois-test-headless-browser`, covers one-off scripts: use the headless shell by default, and when a check needs full Chrome, start it once and reuse it.

Out of scope: the design-export check in `canvas-export/browser.mjs`, the Windows lockout policy, and installing anything into `~/.claude`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-validation`: the `code-validator` agent opens pages only in the headless shell, and a missing headless shell or settings file gives `could not test`.
- `ui-reviewer-agent`: the same for `ui-reviewer`, with `could not check`.
- `toolkit-coding-standards`: a new rule on browsers for one-off scripts loads in every session.

## Impact

- Agents: `toolkit/agents/code-validator.md`, `toolkit/agents/ui-reviewer.md`.
- New files: `toolkit/commands/jois-code/headless-shell.json`, `toolkit/rules/jois-test-headless-browser.md`.
- Checker: `toolkit/check_toolkit.py` lists the new rule among the unscoped rules.
- Tests: `test_code_validator.py`, `test_ui_reviewer.py`, `test_hooks_in_bash.py`, `test_check_toolkit.py`.
- Dependency: `ui-reviewer` installed on its own now also needs the `jois-code` commands installed, because they carry the settings file.
- The installer does not change: it already copies every file of a command folder.
- The branch `feat/figcraft-connect-and-convert` also edits `Rules.md` and `Command-Details.md`, so a small merge conflict in `Rules.md` is likely.

Wiki pages:

- modified wiki/user-guide/toolkit/Rules.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/contributing/toolkit/Task-Agent.md
