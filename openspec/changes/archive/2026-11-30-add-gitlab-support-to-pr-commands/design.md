# Design

## Context

Both commands are single Markdown files under `toolkit/commands/jois-git/`. Each one carries its own copy of the merge-blocking hook as a one-line PowerShell command in its frontmatter, not as a separate script. The hook reads the tool call as text on standard input and refuses the call when a regular expression matches. Today the expression is `gh\s+(pr\s+(merge|.*--auto)|api\b.*merge)`.

Each file also lists the commands it may run without a prompt in `allowed-tools`, and today that list names only `git` and `gh` calls. The PR body template and the Author Verification section are copied word for word into both files, and the docs check fails when they differ. Neither of those two sections depends on the host.

Facts checked against the installed `glab` 1.133.0:

- `glab mr merge` has the alias `glab mr accept`, and it turns on auto-merge by itself when a pipeline is running.
- `glab mr create` accepts `--auto-merge`, `--description-file`, `--yes` and `--remove-source-branch` (a true/false value overrides the project default).
- `glab mr update` accepts `--description-file` and `--target-branch`.
- `glab mr list` shows open requests by default, and `glab repo view -F json` gives a `default_branch` field.

## Goals / Non-Goals

**Goals:**

- One host check, written once and the same in both files, so the two commands cannot drift apart.
- A hook that blocks every `glab` way of merging, including a call by full path.
- No renumbering of the existing steps, because the text refers to them by number (step 5, step 8).

**Non-Goals:**

- No host other than GitHub and GitLab.
- No installing, updating or logging in to `glab`.
- No change to grouping, the secret scan, the needs-no-tests rule, the body template or Author Verification.

## Decisions

### A "Host" section, not a new step

The host check goes in a new section "Host" placed before "Steps". Step 1 (Check) begins by running it. This keeps every existing step number valid. The section holds three things: how the host is read and classified, how `glab` is found, and one table that maps each call to its `gh` and `glab` form. Every later step names the call generically ("create the request") and points at the table.

An alternative was a new step 1 that renumbers the rest. It is rejected because of the step references and because a renumbering diff buries the real change.

### The Host section is shared text with its own test

The "Host" section is identical in both files, like the two sections the docs check already compares. Extending the docs check would touch `check_toolkit.py` for a small gain, so a test in `toolkit/tests/test_pr_commands.py` compares the section instead, in the style of the existing test for the result-file section.

### Host classification

The command runs `git remote get-url origin` and takes the host name from the URL, whether it is `https://`, `ssh://` or the short `git@host:path` form. Then:

1. `github.com` means `gh`.
2. A name containing `gitlab` means `glab`.
3. Any other name is tried with `glab auth status --hostname <host>`; success means `glab`.
4. Otherwise the command stops and names the remote.

Step 3 costs one extra call only for hosts that are neither, and it covers a self-hosted GitLab with a plain name. If `glab` is missing, step 3 cannot run, so such a host stops with the same "other host" message and also says that `glab` was not found.

### Finding `glab`

On Windows, when plain `glab` fails with "not found", the command checks `C:\Program Files\glab\glab.exe` and, if it exists, calls it by that path for the rest of the run. It does not add the folder to the search path, because that would change the user's machine. If the file is absent, the command stops and says `glab` is missing. A call by full path matches no `allowed-tools` entry, so the user is asked to approve each such call. That is accepted, because the alternative is a broad `Bash(*glab.exe*)` entry.

### One hook expression for both hosts and both files

The new expression allows `gh` or `glab`, an optional `.exe`, and any quote or backslash characters between the program name and the arguments. The tool call arrives as JSON text, so a quoted path appears as `glab.exe\" mr merge`. The matched shapes are:

- `gh`: `pr merge`, `pr` with `--auto` later in the text, and `api` with `merge` later in the text (as today).
- `glab`: `mr merge`, `mr accept`, `mr` with `--auto-merge` or `--when-pipeline-succeeds` later in the text, and `api` with `merge` later in the text.

Matching stays case-insensitive, as PowerShell's `-match` already is. The hook message names both commands. Both files carry the identical expression, and a test checks that.

Three consequences are accepted:

- `--auto-merge=false` is blocked too, because the hook fails closed.
- A `glab api` call whose path contains `merge_requests` is blocked even when it only reads. The commands use `glab mr` calls, not the API, so nothing they need is lost.
- The hook still reads the whole command text, so a body must come from a file, as it does today.

### Testing the hook

The test pulls the expression out of each file's frontmatter and runs it, in Python with the ignore-case flag, over a list of texts that must be blocked and a list that must not. The two regex dialects agree on this subset. The lists include the full-path case with escaped quotes, the `accept` alias, `--auto-merge` on `create`, and ordinary `glab mr create`, `glab mr list` and `glab mr update` calls that must pass.

### Branch deletion on GitLab

The summary uses the same rule as on GitHub: `--remove-source-branch` on the merge command for a request that nothing is based on, and no such option for a request that another is based on. When the base of a stack is created, the command passes `--remove-source-branch=false`. This is the only place the command can protect the branch, because the merge command is run by the user and its help text shows no true/false form. The command knows which requests are bases from the grouping in step 3, before it creates any. A request with nothing based on it gets no option, so the project default applies to it, which is what the user wants. The summary warning covers the cases the command cannot control: a branch the user will keep working on, and a default that was changed after creation.

### Wording and numbering

The host decides the nouns and the number prefix. The templates for replies and the summary are written once with "PR" and `#<n>`, and the Host section states the GitLab substitution ("merge request", `!<n>`). The body template itself is not changed, so its "Related Issues" text (`#123`, ticket ids) keeps working on both hosts.

## Risks / Trade-offs

- [A GitLab alias or flag we did not list also merges] → The hook is checked against `glab mr --help` and `glab mr merge --help` at implementation time, and the test list is built from that output. The `mr` word plus `merge` or `accept` is blocked outright, which covers the known aliases.
- [A host classified as GitLab by name is not one] → The name check only chooses `glab`; the next call, `glab auth status`, fails and the command stops before anything is created.
- [The Windows install path differs on another machine] → The command reports `glab` as missing and names the folder it checked, so the user can fix the search path themselves.
- [The two files drift again later] → The tests compare the Host section and the hook expression across both files.
