# Proposal

## Why

`/jois-git:write-pr` and `/jois-git:update-pr` call `gh` from their first step, so on a GitLab remote they fail before doing anything. The team also works on GitLab servers, so both commands need to detect the host and use `glab` there. The merge-blocking hook only knows `gh` words, so a `glab` merge would not be blocked at all.

## What Changes

- Both commands check the host first, from `git remote get-url origin`.
  - `github.com` uses `gh`.
  - A GitLab server uses `glab`. A host counts as GitLab if its name contains `gitlab`, or if `glab auth status --hostname <host>` succeeds.
  - Any other host stops with a message that names the remote.
- When `glab` is not on the search path, the commands look in `C:\Program Files\glab\glab.exe` on Windows before reporting it missing. They never install it.
- Each `gh` step gets a `glab` equivalent (login check, default branch, existing request, create, change target, merge commands in the summary).
- The description is always passed from a file: `--body-file` for `gh`, `--description-file` and `--yes` for `glab`. It is never passed with `--description`.
- The "never merge" rule and the hook in both files cover `glab mr merge`, its alias `glab mr accept`, `--auto-merge`, `--when-pipeline-succeeds` and merges through `glab api`. The hook also matches a call by full path or with `.exe`.
- `allowed-tools` in both files gains the matching `glab` commands.
- On GitLab, replies and the final summary say "merge request" and `!1`. GitHub stays "PR" and `#1`.
- The merge command in the summary follows the same branch-deletion rule on both hosts. A request that nothing is based on gets `--remove-source-branch`; a request that another is based on does not.
- When `write-pr` creates a request that another request is based on, it passes `--remove-source-branch=false`, so a project default of "Delete source branch" cannot close the request above it.
- The final summary warns that GitLab can delete the source branch by project default. It says to untick "Delete source branch" for a stacked base and for any branch that will be reused.
- Unchanged: grouping, the secret scan, the needs-no-tests rule, the body template and author verification. The two shared sections stay identical in both files.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-skills`: the requirements for the two PR commands change. They cover the host check, the GitLab command mapping, the never-merge hook, the merge-order summary, passing the body from a file, and the restack in `update-pr`.

## Impact

- `toolkit/commands/jois-git/write-pr.md` and `toolkit/commands/jois-git/update-pr.md`: steps, hook, `allowed-tools`, version and date.
- `toolkit/tests/test_pr_commands.py`: new tests for the host rules and the hook patterns.
- `wiki/toolkit/Command-Details.md`: the pages that describe the two commands.
- `openspec/specs/toolkit-skills/spec.md`: updated when the change is archived.
- No new dependency. `glab` is not installed or changed by the toolkit.
