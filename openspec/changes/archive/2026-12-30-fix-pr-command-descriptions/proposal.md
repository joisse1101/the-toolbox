# Proposal

Depends on: none

## Why

`/jois-git:write-pr` works on GitHub and GitLab, but its frontmatter description still says "Open GitHub pull requests". Claude reads that line before it opens the command, so it tells the user the command is for GitHub only. The descriptions of `update-pr` and `land` say only "PR", which leaves the same doubt.

## What Changes

- The description of `write-pr` says it opens GitHub pull requests or GitLab merge requests.
- The descriptions of `update-pr` and `land` name GitLab merge requests next to PRs.
- A test fails when one of the three descriptions stops naming both hosts.

The behaviour of the commands does not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-skills`: a new requirement that the description of each PR command names both hosts.

## Impact

- `toolkit/commands/jois-git/write-pr.md`, `update-pr.md` and `land.md`: the `description` line, `metadata.version` and `metadata.last_updated`.
- `toolkit/tests/test_pr_commands.py`: one new test.
- Installed copies keep the old description until the user reinstalls the commands.

Wiki pages: none, because Toolkit-Guide.md and Command-Details.md already say these commands work on both hosts.
