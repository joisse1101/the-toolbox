# Proposal

## Why

The repo could become public, and Claude writes code, docs, tests and commit messages into it. Today only `.gitignore` and read-ignore settings protect against sensitive information, and they cover files, not text. Nothing stops Claude from writing a real artifact link, a real person's name, an organization's name or logo, or a machine path that contains a user name into a tracked file. Some of it is generic (mock names, placeholders) and some of it is sensitive, and Claude has no way to tell them apart.

## What Changes

- Add a rule, `jois-env-protect-sensitive`, that loads in every session. It defines what is sensitive (links to the user's work, real identities, organization brand, credentials) and what is an allowed placeholder. It tells Claude to rewrite such content before it writes it: use an approved placeholder, or move the real value into a git-ignored file, as the design skill does with `designs.json`.
- Add a hook that hard-blocks the patterns a script can recognise, against the user's private term list. It runs in two places with the same matching code: on Claude's Write and Edit calls, and as a git pre-commit hook.
- Add a PowerShell tool, `jois-protect`, to list, add and remove entries of the private term list, scan a path with `check`, and report setup problems with `doctor`. The list lives at `~/.claude/pii-terms.txt`, outside any repo.
- Add a new top-level `bin/` folder that holds thin `.cmd` launchers, starting with `bin/jois-protect.cmd`. The user adds `bin/` to PATH once.
- Make `Install-Toolkit.ps1` end a full global install with a message that asks the user to add `bin/` to PATH. The installer changes no PATH value itself.
- Rename the fake artifact IDs in existing test fixtures so that every placeholder uses the approved `mock` form and the hook needs no special exceptions.
- Update the docs: the Rules page, the Toolkit Guide, the Install page, `CLAUDE.md` (the new `bin/` zone and the PowerShell wording), and the docs check.

## Capabilities

### New Capabilities
- `sensitive-info-rule`: the rule that defines sensitive information and the approved placeholders, and tells Claude to rewrite instead of writing it.
- `sensitive-info-guard`: the matching code, the hook that blocks on Write, Edit and commit, and the placeholder allowlist.
- `protect-term-list`: the `jois-protect` command for the private term list (`list`, `add`, `remove`, `check`, `doctor`) and its `bin/` launcher.

### Modified Capabilities
- `toolkit-skills`: the installer ends a full global install with a PATH reminder, and the line that says the installer never touches anything else is reworded to allow the message.

## Impact

- New: `toolkit/rules/jois-env-protect-sensitive.md`, `toolkit/protect/` (PowerShell scripts), `bin/jois-protect.cmd`.
- Changed: `toolkit/install/Install-Toolkit.ps1`, `toolkit/check_toolkit.py`, test fixtures under `toolkit/tests/story/`, `CLAUDE.md`, and the pages `wiki/toolkit/Rules.md`, `Toolkit-Guide.md` and `Install.md`.
- The hook is wired by the user in `settings.json` and in `.git/hooks`; the installer never edits either. The wiki gives the exact snippet.
- No new package dependency. Windows PowerShell 5.1 and the existing Node tests are enough.
- Windows only, for one user. A shared team list is out of scope.
