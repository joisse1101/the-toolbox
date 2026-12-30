# Design

## Context

See proposal.md for the motivation. `write-pr.md`, `update-pr.md`, `land.md` and `triage.md` each carry a Host section with the subsections Reading the host, Classifying the host, Finding glab, Wording and Calls. Commands are single files that must work when copied by hand, so the section is repeated in each file and tests keep the copies the same.

Known from `glab` 1.133.0 on this machine and from GitLab's documentation:

- `glab mr view <n> -F json` returns the merge request, with the API's fields `title`, `description`, `author.username`, `author.name`, `source_branch`, `target_branch` and `sha`.
- `glab mr issues <n>` lists the issues that the merge request closes. It has no JSON option.
- `glab issue view <n> -F json` returns one issue.
- `refs/merge-requests/<n>/head` on the target project holds the head commit, for forks too. GitLab deletes it 14 days after the merge request is closed or merged.

## Goals / Non-Goals

**Goals:** the PR form works on both hosts, with the same safety rules.

**Non-Goals:** the slice form and the change form, posting anything to GitLab, and accepting `!12` as an argument.

## Decisions

**A Host section in `validate.md`, before "Steps", for the PR form only.** Its subsections Reading the host, Classifying the host and Finding glab are copied word for word from `write-pr.md`, and a test compares them. It opens by saying that the slice form and the change form skip it. The Wording subsection says the same as in `write-pr.md`, but for the report. A shared file was the alternative. It is rejected because a command must be complete when copied by hand.

**The Calls table holds only what validate needs:**

| Call | GitHub | GitLab |
|---|---|---|
| View | `gh pr view <n> --json title,body,author,headRefName,headRefOid,baseRefName,closingIssuesReferences` | `glab mr view <n> -F json` (`title`, `description`, `author.username`, `author.name`, `source_branch`, `sha`, `target_branch`) |
| Linked issues | `closingIssuesReferences` of the View call | `glab mr issues <n>` |
| Read an issue | `gh issue view <issue>` | `glab issue view <issue> -F json` |
| Fetch the head | `git fetch origin pull/<n>/head` | `git fetch origin merge-requests/<n>/head` |

**`glab mr issues` instead of `glab api .../closes_issues`.** The API call gives JSON, but allowing `glab api` would also allow writes. The command stays read-only when `allowed-tools` holds only `glab auth status`, `glab mr view`, `glab mr issues` and `glab issue view`, next to `git remote get-url`.

**The steps name a call and point to the table.** Step 3 reads, step 4 compares the author's login or name with `git config user.name` as today, step 5 fetches the head, and step 6 lists the changed test files against the base branch (`baseRefName`, or `target_branch` on GitLab). The step 3 sentence that limits the `gh` commands becomes a limit to the read calls of the table. The checkout folder stays `.scratch/validate-pr-<number>/` on both hosts, because the name is internal.

**The hook of `code-validator` also matches `glab`.** The hook sees the call as JSON text, so a quoted full path appears as `glab.exe\" mr`. The expression has to match a plain call, a call after a separator, and the full path with and without `.exe`, and must let a command through that only ends in the word, such as `echo glab`. The message becomes "never commits, pushes or calls GitHub or GitLab", which keeps the text the current test reads.

## Risks / Trade-offs

- [No live test against a real GitLab project, because the repo tests with mock data only] → The calls are checked against the local `glab` help and GitLab's documentation. The first real run is left to the user.
- [`glab mr issues` prints text whose layout can change] → Claude reads it as text and opens each issue by its number or URL. An issue it cannot read is named and skipped.
- [`glab` called by its full path is not covered by `allowed-tools`] → The user gets a permission question, as with the other commands. Nothing fails.
