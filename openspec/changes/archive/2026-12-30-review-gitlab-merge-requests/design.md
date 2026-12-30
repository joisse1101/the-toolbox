# Design

## Context

See proposal.md for the motivation. Review orchestrates: the built-in `code-review` skill does the static check, `/jois-code:validate` the behavioural check and `data-model-reviewer` the schema check. The change validate-gitlab-merge-requests gives validate its Host section and its GitLab calls, and this change builds on it.

It is known that `code-review` takes a PR number, a branch or a path. It is unchecked whether it can read a GitLab merge request by number or post to one.

## Goals / Non-Goals

**Goals:** `/jois-code:review <number>` works on both hosts and leaves the user's checkout alone.

**Non-Goals:** posting to GitLab, and any change to a branch, slice or change review.

## Decisions

**A Host section before "Steps", for a number target only.** Reading the host, Classifying the host and Finding glab are copied word for word from `write-pr.md`, with a test, as in `validate.md`. The Calls table holds two rows:

| Call | GitHub | GitLab |
|---|---|---|
| View | `gh pr view <n> --json number,title,author,body,headRefName,baseRefName,closingIssuesReferences` | `glab mr view <n> -F json` |
| Fetch the code | none: `code-review` reads the PR by its number | `git fetch origin <target_branch>`, then `git fetch origin merge-requests/<n>/head` |

**Give the static check a commit range on GitLab, not the number.** After the second fetch, review notes the commit with `git rev-parse FETCH_HEAD`, before anything else fetches. It passes the range `origin/<target_branch>...<commit>` to `code-review`. This does not depend on the skill knowing GitLab. Two alternatives are rejected: passing the number relies on support nobody has checked, and switching the user's branch changes the user's files.

**Put the merge request's files in a throwaway checkout.** Review runs `git worktree add --detach .scratch/review-mr-<n> <commit>`, after it checks with `git check-ignore` that the path is ignored, as validate does. It tells `code-review` and `data-model-reviewer` to read files there and not in the user's working tree. `data-model-reviewer` has no Bash tool and reviews only files it can open, so passing it file texts in the prompt was rejected. Nothing is installed or run in the checkout. Review removes it with `git worktree remove --force` before the report, also when a check failed. The name differs from validate's `.scratch/validate-pr-<n>`, so the two never collide.

**The schema check reads the same range.** `git diff origin/<target_branch>...<commit>` gives the changed lines, and the agent gets the paths inside the throwaway checkout.

**Fetching before validate asks is allowed.** Review only reads the fetched code. Running it is what needs the user's yes, and validate keeps that question.

**`--comment` is refused in step 1**, right after the host is known, in the same way as `--comment` on a branch. The user chose this over posting through `glab`.

**`allowed-tools` gains** `git remote get-url`, `git fetch`, `git check-ignore`, `git worktree`, `glab auth status` and `glab mr view`. None of them writes to a host.

## Risks / Trade-offs

- [`code-review` may refuse a range or read the working tree instead] → The instruction names the range and the folder of the throwaway checkout. When the skill cannot review the range, the report says the static check was not run, with the skill's reason, and never presents findings about other code. The first real run is left to the user.
- [The range is built from a target branch that moved on] → The three-dot range starts at the point where the branches split, so later commits on the target branch do not show up.
