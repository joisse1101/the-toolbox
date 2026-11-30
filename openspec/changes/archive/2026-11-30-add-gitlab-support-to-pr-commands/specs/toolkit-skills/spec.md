## ADDED Requirements

### Requirement: PR commands detect the host first
Before any call to a hosting CLI, `jois-git:write-pr` and `jois-git:update-pr` SHALL read the URL of the
`origin` remote and pick the CLI from its host. A host of `github.com` SHALL use `gh`. A host that is a
GitLab server SHALL use `glab`: a host counts as GitLab when its name contains `gitlab`, or when
`glab auth status --hostname <host>` succeeds. Any other host, and a repository with no `origin`, SHALL
stop the command with a message that names the remote and SHALL change nothing.

#### Scenario: GitHub remote
- **WHEN** `origin` is `https://github.com/org/repo.git`
- **THEN** the command SHALL use `gh` for every hosting call and SHALL NOT call `glab`

#### Scenario: GitLab remote
- **WHEN** `origin` is `https://gitlab.example.com/group/repo.git`
- **THEN** the command SHALL use `glab` for every hosting call and SHALL NOT call `gh`

#### Scenario: Self-hosted GitLab without gitlab in its name
- **WHEN** `origin` is `https://code.example.com/group/repo.git` and `glab auth status --hostname code.example.com` succeeds
- **THEN** the command SHALL treat the host as GitLab

#### Scenario: Other host
- **WHEN** `origin` is `https://bitbucket.org/team/repo.git` and `glab` has no login for that host
- **THEN** the command SHALL stop, name the remote in its message and push and create nothing

### Requirement: The GitLab CLI is found but never installed
When the host is GitLab and `glab` is not on the search path, the command SHALL look for it in
`C:\Program Files\glab\glab.exe` on Windows before it reports `glab` as missing, and SHALL then call it by
that path. If it is not found there either, the command SHALL stop, say that `glab` is missing and SHALL
NOT install it.

#### Scenario: glab installed but not on the path
- **WHEN** `glab` is not on the search path and `C:\Program Files\glab\glab.exe` exists
- **THEN** the command SHALL use that file

#### Scenario: glab absent
- **WHEN** `glab` is neither on the search path nor in the install folder
- **THEN** the command SHALL stop, say that `glab` is missing, and install nothing

### Requirement: Each PR step has a GitLab equivalent
On a GitLab host the commands SHALL use these calls in place of the GitHub ones: `glab auth status` for
the login check; `glab repo view -F json` and its `default_branch` field for the default branch;
`glab mr list --source-branch <branch>` for an existing request; `glab mr create --target-branch <base>
--source-branch <branch> --title <title> --description-file <path> --yes` to create one;
`glab mr update <n> --target-branch <base>` to change the target; and `glab mr update <n>
--description-file <path>` to refresh the description. The commands SHALL NOT pass the description with
`--description`.

#### Scenario: Create on GitLab
- **WHEN** `write-pr` opens a request on a GitLab host
- **THEN** it SHALL run `glab mr create` with `--description-file` and `--yes` and SHALL NOT use `--description`

#### Scenario: Refresh on GitLab
- **WHEN** `update-pr` refreshes a request on a GitLab host
- **THEN** it SHALL run `glab mr update` with `--description-file`

### Requirement: GitLab output uses GitLab's words
On a GitLab host the commands SHALL call the item a "merge request" and number it `!<n>` in every reply
and in the final summary. On GitHub they SHALL keep "PR" and `#<n>`. Ticket ids in commit messages SHALL
be read the same way on both hosts.

#### Scenario: Summary on GitLab
- **WHEN** `write-pr` opened merge request 1 on a GitLab host
- **THEN** the final summary SHALL say "merge request" and `!1`

#### Scenario: Summary on GitHub
- **WHEN** `write-pr` opened PR 1 on GitHub
- **THEN** the final summary SHALL say "PR" and `#1`

### Requirement: A stacked base keeps its branch on GitLab
When `write-pr` creates a merge request that another merge request it opens is based on, it SHALL pass
`--remove-source-branch=false`. When it creates any other merge request it SHALL pass no
`--remove-source-branch` option. The final summary on GitLab SHALL warn that a project can delete the
source branch by default, and SHALL say to untick "Delete source branch" for a merge request that another
is based on and for any branch that will be reused.

#### Scenario: Base of a stack
- **WHEN** merge request 31 is created and 32 will be based on its branch
- **THEN** the command SHALL create 31 with `--remove-source-branch=false`

#### Scenario: Independent request
- **WHEN** a merge request is created that no other is based on
- **THEN** the command SHALL pass no `--remove-source-branch` option

#### Scenario: Warning in the summary
- **WHEN** the final summary is given for a GitLab host
- **THEN** it SHALL include the warning about "Delete source branch"

## MODIFIED Requirements

### Requirement: Manual-only PR skill
The toolkit SHALL include a command `jois-git:write-pr`, the single file
`toolkit/commands/jois-git/write-pr.md`, that opens pull requests on GitHub or merge requests on GitLab
for the commits on the current branch. It SHALL declare `disable-model-invocation: true`, so it runs only
when the user invokes it by name and is not listed in the session context. The file SHALL carry the PR
guidelines, the PR template and the verification rules inside it and SHALL be complete when copied by
hand. The toolkit SHALL NOT also ship a `write-pr` skill. The command SHALL NOT use the default branch as
the head of a PR. The requirements below that say "the skill" apply to this command.

#### Scenario: Not offered unprompted
- **WHEN** a session starts with the command installed
- **THEN** its description SHALL NOT be loaded into the session context and Claude SHALL NOT start it on its own

#### Scenario: Refuses the default branch
- **WHEN** the command is invoked while on `main` and `main` has no commits beyond `origin/main`
- **THEN** it SHALL open no PR and SHALL say that there are no commits to open a PR for

#### Scenario: Default branch is never a PR head
- **WHEN** the command opens PRs from commits made on `main`
- **THEN** every PR head SHALL be a new branch and none SHALL be `main`

#### Scenario: Single entry point
- **WHEN** the toolkit is installed
- **THEN** `/jois-git:write-pr` SHALL exist and no `write-pr` skill SHALL be copied from the toolkit

### Requirement: Confirmation before publishing
The skill SHALL show each PR's title, body, base and head and name a confirmation word before it
pushes or runs the command that creates the PR (`gh pr create` or `glab mr create`). When it will reset
the default branch, it SHALL list that reset in the same presentation, so that the word authorizes it. It
SHALL proceed only when the user types that word. It SHALL use a plain `git push` and SHALL NOT
force-push. If an open PR already exists for the branch, it SHALL report it and open nothing.

#### Scenario: Word not typed
- **WHEN** the user replies with anything other than the confirmation word
- **THEN** nothing SHALL be pushed, no PR created and the default branch left as it was

#### Scenario: PR already open
- **WHEN** an open PR already exists for the branch
- **THEN** the skill SHALL report it and SHALL NOT push or create another

#### Scenario: Reset is announced
- **WHEN** the command was invoked on `main` with commits ahead of `origin/main`
- **THEN** the presentation SHALL state that local `main` will be set to `origin/main` after the PRs are pushed

### Requirement: The skill never merges
The command SHALL NOT merge a PR or enable auto-merge, on either host. A hook declared in the command's
frontmatter SHALL block, from the moment the command is invoked: `gh pr merge`, `--auto` on a `gh pr`
command, and `gh api` calls that merge; and `glab mr merge`, its alias `glab mr accept`, `--auto-merge`
and `--when-pipeline-succeeds` on a `glab mr` command, and `glab api` calls that merge. The hook SHALL
also block these when `glab` or `gh` is called by its full path or with the `.exe` suffix.

#### Scenario: Merge attempted after the skill is invoked
- **WHEN** a merge command is attempted in a session where `/jois-git:write-pr` has been invoked
- **THEN** the hook SHALL block it and the PR SHALL stay open

#### Scenario: GitLab merge
- **WHEN** `glab mr merge 5 --squash` is attempted after the command is invoked
- **THEN** the hook SHALL block it

#### Scenario: GitLab alias
- **WHEN** `glab mr accept 5` is attempted after the command is invoked
- **THEN** the hook SHALL block it

#### Scenario: Auto-merge flag on create
- **WHEN** `glab mr create --auto-merge` is attempted after the command is invoked
- **THEN** the hook SHALL block it

#### Scenario: GitLab merge through the API
- **WHEN** a `glab api` call that merges a merge request is attempted
- **THEN** the hook SHALL block it

#### Scenario: Full path to glab
- **WHEN** `"C:\Program Files\glab\glab.exe" mr merge 5` is attempted
- **THEN** the hook SHALL block it

#### Scenario: Commands that do not merge
- **WHEN** `glab mr create`, `glab mr list` or `glab mr update` is run without an auto-merge flag
- **THEN** the hook SHALL NOT block it

### Requirement: Merge-order summary
When it finishes, the skill SHALL list every PR it opened with number, title, URL and base, in the
order the user should merge them, with a merge command for each: `gh pr merge` on GitHub and
`glab mr merge` on GitLab. Dependent PRs SHALL come in stack order; independent PRs SHALL be marked as
any order. A PR that no other opened PR is based on SHALL be given `gh pr merge <number> -s -d` on
GitHub and `glab mr merge <number> --squash --remove-source-branch` on GitLab. A PR that another opened
PR is based on SHALL be given `gh pr merge <number> -s` or `glab mr merge <number> --squash`, without the
branch-deleting option, because deleting its branch closes the PR based on it and that PR can then be
neither retargeted nor reopened. For each later PR in a stack the summary SHALL then list, in order,
rebasing it onto the base branch, pushing it with `--force-with-lease`, retargeting it to the base branch
(`gh pr edit <n> --base <base>` or `glab mr update <n> --target-branch <base>`), and deleting the earlier
branch. It SHALL run none of these commands.

#### Scenario: Stacked PRs
- **WHEN** the skill opened PR 31 and PR 32 where 32 is based on 31's branch
- **THEN** the summary SHALL list 31 before 32, give 31 a merge command without the branch-deleting option, and list the rebase, force-with-lease push, retarget and branch deletion for 32 after 31 merges

#### Scenario: Independent PRs
- **WHEN** the skill opened two PRs that are not based on each other
- **THEN** the summary SHALL mark them any order and give each the branch-deleting option

#### Scenario: Last PR in a stack
- **WHEN** the skill opened PR 31 and PR 32 where 32 is based on 31's branch
- **THEN** the merge command for 32 SHALL include the branch-deleting option

#### Scenario: GitLab merge commands
- **WHEN** the skill opened merge requests 1 and 2 on GitLab where 2 is based on 1's branch
- **THEN** the summary SHALL give `glab mr merge 1 --squash` and `glab mr merge 2 --squash --remove-source-branch`

#### Scenario: No PR opened
- **WHEN** the skill stopped before creating any PR
- **THEN** the summary SHALL say that none were opened and why

### Requirement: PR body is passed from a file
The skill SHALL write each PR body, without the source tags, to a temporary file outside the repository
using the file-writing tool, and SHALL pass it to `gh pr create` with `--body-file <path>` or to
`glab mr create` with `--description-file <path>`. It SHALL NOT put the body inline in the shell command
text. The merge-blocking hook SHALL still block shell command text that contains the merge words, so a
body is never written from a shell command.

#### Scenario: Body quotes the hook message
- **WHEN** a PR body contains the words of the hook's own message, including `gh pr merge` or `glab mr merge`
- **THEN** the PR SHALL be created and the hook SHALL NOT block it

#### Scenario: Merge words in other command text
- **WHEN** any shell command contains `gh pr merge` or `glab mr merge` in its text after the command has been invoked
- **THEN** the hook SHALL still block it

#### Scenario: Body file stays out of the repository
- **WHEN** the skill writes a body file
- **THEN** the file SHALL be outside the repository's working tree and SHALL NOT appear in `git status`

### Requirement: Manual-only PR update command
The toolkit SHALL include a command `jois-git:update-pr`, the single file
`toolkit/commands/jois-git/update-pr.md`, that updates the open PR or merge request of the current
branch on GitHub or GitLab. It SHALL declare `disable-model-invocation: true`, SHALL carry the PR body
template, the ticking rules and the verification rules inside it, and SHALL be complete when copied by
hand. It SHALL find the PR with the current branch as head. If no open PR exists it SHALL change nothing
and SHALL tell the user to use `/jois-git:write-pr`. It SHALL NOT merge a PR or enable auto-merge, and a
hook in its frontmatter SHALL block the same merge commands and flags as the hook of `write-pr`, on both
hosts, from the moment it is invoked.

#### Scenario: Not offered unprompted
- **WHEN** a session starts with the command installed
- **THEN** its description SHALL NOT be loaded into the session context and Claude SHALL NOT start it on its own

#### Scenario: No open PR
- **WHEN** the command is invoked on a branch with no open PR
- **THEN** it SHALL push nothing, edit nothing and tell the user to use `/jois-git:write-pr`

#### Scenario: Merge attempted
- **WHEN** a merge command is attempted in a session where `/jois-git:update-pr` has been invoked
- **THEN** the hook SHALL block it and the PR SHALL stay open

#### Scenario: GitLab merge attempted
- **WHEN** `glab mr merge 5` is attempted in a session where `/jois-git:update-pr` has been invoked
- **THEN** the hook SHALL block it

### Requirement: Update is confirmed before anything is published
The update command SHALL present everything it will do, namely any restack, any push, and the new title
and body with a diff against the live body, and name a confirmation word before it rebases, pushes or
edits the PR. It SHALL proceed only when the user types that word. It SHALL use a plain `git push`,
except that a restack the user confirmed SHALL push with `--force-with-lease`; it SHALL NOT use `--force`.
It SHALL NOT rename the branch. It SHALL pass the body from a file outside the repository, never inline
in the shell command text: to `gh pr edit` with `--body-file`, or to `glab mr update` with
`--description-file`.

#### Scenario: Word not typed
- **WHEN** the user replies with anything other than the confirmation word
- **THEN** nothing SHALL be rebased, pushed or edited

#### Scenario: Body diff shown
- **WHEN** the command has a regenerated body
- **THEN** the presentation SHALL show the difference between the live body and the new body, not only the new body

#### Scenario: Body quotes the hook message
- **WHEN** the new body contains the words of the hook's own message, including `gh pr merge` or `glab mr merge`
- **THEN** the PR SHALL be edited and the hook SHALL NOT block it

#### Scenario: Plain push
- **WHEN** the branch has commits the remote head lacks and no restack is needed
- **THEN** the command SHALL push with a plain `git push`

### Requirement: Restack after the base PR merged
When the PR's base is a branch other than the default branch, the PR under it has merged and the base
branch still exists, the update command SHALL offer to restack: rebase the branch onto the remote
default branch from the old base with `git rebase --onto`, push with `--force-with-lease`, and retarget
the PR to the default branch with `gh pr edit --base` or `glab mr update --target-branch`. It SHALL NOT
delete the old base branch. On a rebase conflict it SHALL abort the rebase, leave the branch as it was
and report the conflict. If the host already closed the PR because its base branch was deleted, it SHALL
say that the PR cannot be reopened and tell the user to use `/jois-git:write-pr`.

#### Scenario: Stacked PR after its base merged
- **WHEN** PR 32 is based on `feat/a`, PR 31 from `feat/a` has merged and `feat/a` still exists
- **THEN** the command SHALL propose rebasing `feat/b` onto `origin/main` from `feat/a`, a `--force-with-lease` push and retargeting PR 32 to `main`

#### Scenario: Base still open
- **WHEN** the PR's base branch has an open PR
- **THEN** the command SHALL NOT restack

#### Scenario: Rebase conflict
- **WHEN** the rebase stops on a conflict
- **THEN** the command SHALL abort the rebase, leave the branch unchanged and report the conflict

#### Scenario: Base branch deleted
- **WHEN** the PR is closed because its base branch was deleted
- **THEN** the command SHALL change nothing and tell the user to use `/jois-git:write-pr`
