# Tasks

Never start full Chrome or Edge for any task. Run `playwright-cli` only with the settings file of task 1.1.

## 1. Settings file

- [x] 1.1 Add `toolkit/commands/jois-code/headless-shell.json` with `{"browser":{"browserName":"chromium","isolated":true,"launchOptions":{"channel":"chromium-headless-shell"}}}`. Add a test to `toolkit/tests/test_code_validator.py` that parses it and checks the browser name, `isolated` and the channel. Verify: the file parses as JSON and the test names those three values.
- [x] 1.2 Add a test that installs `-Command jois-code` at project scope into a temp folder and finds the settings file there, following the existing installer tests. Verify: the test looks at `.claude/commands/jois-code/headless-shell.json` in the temp folder.

## 2. Agents

- [x] 2.1 In `toolkit/agents/code-validator.md`, extend "Browser tool" as the design says: the `open --config` form with both paths, the `npx` form, the two new reasons with their hints, no other browser, and backend claims still tested. Make the places that open a packed or bundled screen use the same form. Bump the version to 1.11.0 and the date. Verify: every mention of opening a page uses or points to the form with `--config`.
- [x] 2.2 Do the same in `toolkit/agents/ui-reviewer.md` with `could not check`, including the principles line and the `done:` line. Bump the version to 1.5.0 and the date. Verify: as in 2.1.
- [x] 2.3 Extend the Bash hook of both agents to refuse the calls that the design lists, with a message that states the form to use. Verify: the pattern holds no `$` and uses `\x5C` for a backslash.
- [x] 2.4 Add hook cases to `test_code_validator.py`, `test_ui_reviewer.py` and the `CALLS` table of `test_hooks_in_bash.py`. Refused: `open` without the file, with `-s=x`, with `--session x` and through `npx --no --`; another config file; `--browser=msedge` beside the file; `attach`; a `PLAYWRIGHT_MCP_BROWSER=` prefix; `open` on the second line of a command. Allowed: both forms with the file, a URL that holds `&`, `--version`, `click`, `eval`, `resize` and `close`. Verify: each listed case is in the tests.
- [x] 2.5 Add text checks to `test_code_validator.py` and `test_ui_reviewer.py` for both paths, the two reasons, both hints and "no other browser". Verify: each check fails on the old agent text.
- [x] 2.6 Docs task: modified wiki/contributing/toolkit/Task-Agent.md (the settings file, the hook, the two reasons, the `PLAYWRIGHT_MCP_` variables that win over the file, and the version number of `code-validator`), modified wiki/user-guide/toolkit/Toolkit-Guide.md (the two agent rows, and that `ui-reviewer` needs the `jois-code` commands), modified wiki/user-guide/toolkit/Task-Recipes.md (the `ui-reviewer` step also needs `-Command jois-code`). Verify: `python scripts/check_docs.py` passes.

## 3. Global rule

- [x] 3.1 Add `toolkit/rules/jois-test-headless-browser.md`, version 1.0.0 with no `paths:`, in about 15 lines: the headless shell by default, no fallback, the install hint, full Chrome started once and reused, and the reason. Verify: it covers each scenario of the `toolkit-coding-standards` delta.
- [x] 3.2 Add the rule to `UNSCOPED_RULES` in `toolkit/check_toolkit.py`, with its reason in the comment, and add the accepted and refused cases to `test_check_toolkit.py`. Verify: `python toolkit/check_toolkit.py` passes.
- [x] 3.3 Docs task: modified wiki/user-guide/toolkit/Rules.md (the new rule, and the counts of all rules and of unscoped rules), modified wiki/user-guide/toolkit/Toolkit-Guide.md (the rule's row, and the counts eighteen in all, nine scoped and nine not). Verify: `python scripts/check_docs.py` passes.

## 4. Whole change

- [x] 4.1 Check a live agent. The user approved this task on 2027-01-01, for a mock project under `.scratch/` only and never `~/.claude`. Install `code-validator`, `ui-reviewer` and `jois-code` at project scope into a mock project under `.scratch/`, with the hook tests already passing. Run each agent there once on a mock page, and once with `PLAYWRIGHT_BROWSERS_PATH` set to an empty folder. Verify: the first run reports `chromium-headless-shell` from `playwright-cli list`, and the second reports `headless shell not installed` with the hint and starts no browser. If the session's permission check blocks the step, do not work around it: record the task as not done, with the reason.
- [x] 4.2 Read the failed sign-in count before task 4.1 and at least two minutes after its last browser start: `([ADSI]"WinNT://./$env:USERNAME,user").BadPasswordAttempts`. Measure only while the account is not locked and no other session starts full Chrome or Edge. Log each new `chrome.exe`, `msedge.exe` and `chrome-headless-shell.exe` process with its start time during the wait, so that a rise can be traced. Verify: the count did not rise, or the log shows that another session's browser started. If 4.1 was not run, measure around one `playwright-cli open` with the settings file on a mock page.
- [x] 4.3 Run the project's test commands for the whole change and fix what fails. Verify: `python check_toolkit.py` and `python -m pytest --basetemp ../.scratch/pytest` in `toolkit/` (through a project `.venv`), and `python scripts/check_docs.py` from the repo root, all exit 0. A test that asks git whether a path is ignored runs on the default temp folder instead.
