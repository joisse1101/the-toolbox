# Proposal

Depends on: validate-gitlab-merge-requests

## Why

`/jois-code:review <number>` checks the number with `gh pr view`, so it stops on a GitLab project before any check runs. With validate able to test a merge request, review is the last PR command that works on GitHub only.

## What Changes

- With a number, review reads the host of the `origin` remote first, by the rules `write-pr` uses.
- On GitLab it reads the merge request with `glab`, fetches its code into a throwaway checkout under `.scratch/`, and runs the static check and the data-model check on that range of commits.
- It hands the number to validate, which tests the merge request's claims.
- `--comment` on a GitLab merge request is refused before any check runs. The findings can only be printed there.
- On GitLab the report says "merge request" and `!<n>`.

A review of a branch, a slice or an OpenSpec change does not change and reads no host.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-review-command`: a number can be a GitLab merge request, and `--comment` is refused there.

## Impact

- `toolkit/commands/jois-code/review.md`: a Host section, steps 1, 3, 5, 6 and 8, and `allowed-tools`.
- `toolkit/tests/test_review_command.py`.
- A GitLab run needs `glab`, which the command never installs.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
