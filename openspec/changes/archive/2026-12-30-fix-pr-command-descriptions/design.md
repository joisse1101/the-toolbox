# Design

## Context

See proposal.md for the motivation. The body of each command already holds a Host section that picks `gh` or `glab`. Only the `description` line in the frontmatter is out of date.

## Goals / Non-Goals

**Goals:** a description that matches what each command does, kept true by a test.

**Non-Goals:** any change to the Host section, the steps, the hooks or `allowed-tools`.

## Decisions

**Name both hosts in all three descriptions.** `write-pr` opens with "Open GitHub pull requests or GitLab merge requests from the team template". `update-pr` says "the open GitHub PR or GitLab merge request of the current branch". `land` says "a stack of squash-merged GitHub PRs or GitLab merge requests". Removing the word GitHub from `write-pr` was the alternative. It is rejected because "PR" alone leaves a GitLab user unsure.

**Keep the rest of each description.** Existing tests read other parts of it, such as "only when the user asks" and "/jois-code:run".

**One parametrized test in `test_pr_commands.py`.** It covers the three files, so the wording has one check in one place.

## Risks / Trade-offs

- [Installed copies stay old until a reinstall] → The run's summary tells the user to reinstall. The run never writes to `~/.claude`.
