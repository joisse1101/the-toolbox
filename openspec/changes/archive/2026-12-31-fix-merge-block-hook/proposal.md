# Proposal

Depends on: none

## Why

The hook that should stop Claude from merging a PR has a pattern that bash changes before PowerShell sees it. How much is lost depends on the program that starts bash. Started from Node on Windows, the old hook stops a plain merge call but lets one with the quoted full path to `glab.exe` through. When bash gets the text untouched, for example from a script file, it stops no merge call at all. The tests missed it because they read the pattern from the file and never ran it through bash.

## What Changes

- The hooks of `land`, `update-pr`, `write-pr` and `write-release` write the backslash as `\x5C`, which bash leaves alone. They then block the calls they were written to block.
- A new test covers the hook of every toolkit command and agent: bash must hand the hook over unchanged, and the hook must block and allow the right commands when bash and PowerShell run it with fake input.
- The toolkit's contributor page says how to write a hook that survives bash.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-skills`: adds that a guard hook keeps its pattern when bash runs it.

## Impact

- `toolkit/commands/jois-git/land.md`, `update-pr.md`, `write-pr.md` and `write-release.md`
- A new `toolkit/tests/test_hooks_in_bash.py`
- Once installed, the hooks also refuse any other shell command whose text holds the merge words, as the PR body requirement already says.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
