# Proposal

Depends on: none

## Why

`/jois-code:validate <number>` reads the PR with `gh` and fetches GitHub's `pull/<number>/head`, so it fails on a GitLab project. The other PR commands of the toolkit already work on both hosts.

## What Changes

- In the PR form, validate reads the host of the `origin` remote first, by the rules `write-pr` uses, and picks `gh` or `glab` for the run.
- On GitLab it reads the merge request and the issues it closes with `glab`, and fetches the code from the merge request's head ref.
- The confirmation before running someone else's code applies to a merge request in the same way.
- On GitLab the report says "merge request" and `!<n>`.
- The hook of the `code-validator` agent blocks `glab` as it blocks `gh`.

The slice form and the change form do not change and read no host.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-validation`: the PR form works on a GitLab merge request, and validate and its agent write to neither host.

## Impact

- `toolkit/commands/jois-code/validate.md`: a Host section, steps 3 to 7 and `allowed-tools`.
- `toolkit/agents/code-validator.md`: the hook and the "Never" list.
- `toolkit/tests/test_validate_command.py` and `toolkit/tests/test_code_validator.py`.
- A GitLab run needs `glab`, which the command never installs.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/contributing/toolkit/Task-Agent.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
