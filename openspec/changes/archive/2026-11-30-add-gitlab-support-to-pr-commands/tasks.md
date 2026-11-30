# Tasks

## 1. Merge-blocking hook and allowed tools

- [x] 1.1 Replace the hook expression in the frontmatter of `toolkit/commands/jois-git/write-pr.md` and `update-pr.md` with the shared `gh`/`glab` expression from design.md (optional `.exe`, quotes and backslashes allowed before the arguments, `mr merge`, `mr accept`, `--auto-merge`, `--when-pipeline-succeeds`, `glab api` with `merge`), and name both merge commands in the message. Before writing it, read `glab mr --help` and `glab mr merge --help` with the installed `glab` and confirm that no other alias or flag merges. Verify: both files carry the identical expression.
- [x] 1.2 Add `Bash(git remote get-url:*)`, `Bash(gh auth status:*)`, `Bash(glab auth status:*)`, `Bash(glab repo view:*)`, `Bash(glab mr list:*)` and `Bash(glab mr create:*)` to `allowed-tools` in `write-pr.md`, and the same plus `Bash(glab mr view:*)` and `Bash(glab mr update:*)` in `update-pr.md`. Verify: each `gh` entry has a `glab` twin, and no entry allows a merge.
- [x] 1.3 In `toolkit/tests/test_pr_commands.py`, add tests that read the expression from each file's frontmatter and check it with Python's `re` (ignore case). Blocked: `gh pr merge 5 -s -d`, `gh pr create --auto`, `glab mr merge 5 --squash`, `glab mr accept 5`, `glab mr create --auto-merge`, `glab mr create --when-pipeline-succeeds`, `glab api -X PUT projects/1/merge_requests/5/merge`, and `"C:\Program Files\glab\glab.exe" mr merge 5` as JSON text with escaped quotes. Allowed: `glab mr create --description-file x.md --yes`, `glab mr list --source-branch b`, `glab mr update 5 --target-branch main`, `gh pr list --head b`. Also test that both files carry the same expression and that every `gh` entry in `allowed-tools` has a `glab` twin. Verify: `cd toolkit; python -m pytest tests/test_pr_commands.py` passes, and a run with the old expression fails the `glab` cases.

## 2. Host section

- [x] 2.1 Add a "Host" section before "Steps" in `write-pr.md` with: reading the host from `git remote get-url origin` in the `https://`, `ssh://` and `git@host:path` forms; the classification order (`github.com`, a name containing `gitlab`, `glab auth status --hostname <host>`, else stop naming the remote); finding `glab` at `C:\Program Files\glab\glab.exe` and never installing it; the GitLab wording ("merge request", `!<n>`); and one table mapping each call to its `gh` and `glab` form as in the proposal (login check, default branch, existing request, create with `--description-file` and `--yes`, change target, merge commands). State that `--description` is never used. Verify: the section reads correctly against the specs "PR commands detect the host first", "The GitLab CLI is found but never installed" and "Each PR step has a GitLab equivalent".
- [x] 2.2 Copy the same section, unchanged, into `update-pr.md`, adding the `glab mr view` and `glab mr update --description-file` rows to its table in both files so the two sections stay identical. Verify: a new test in `test_pr_commands.py` that compares the "Host" section of the two files passes, and fails when one line is changed.
- [x] 2.3 Add a test that the Host section names every call in the mapping table, never shows `--description` as a flag to use, and names the install folder. Verify: the test passes and fails when the `--description-file` row is removed.

## 3. Steps and summary

- [x] 3.1 In `write-pr.md`, make step 1 begin with the Host section, and replace each `gh` call in steps 1, 8 and the "Final summary" with the generic call plus a pointer to the table. Change the "Never" list so it names both hosts' merge commands and describes the hook as covering them. Verify: `grep` finds no `gh` call outside the Host table and the "Never" list.
- [x] 3.2 In `write-pr.md` step 8, pass `--remove-source-branch=false` on GitLab when the request being created is the base of another request of the same run, and nothing otherwise. In the "Final summary", give each request its host's merge command (`glab mr merge <n> --squash --remove-source-branch`, or without the last option for a request that another is based on), the retarget command for stacks, and the GitLab warning about "Delete source branch" for a stacked base and for a branch the user will reuse. Verify: the text matches the specs "A stacked base keeps its branch on GitLab" and "Merge-order summary".
- [x] 3.3 In `update-pr.md`, apply the same host check and replace each `gh` call in steps 1, 2, 3, 7, 9 and 10 with the generic call plus a pointer to the table. Use `glab mr update --target-branch` for the restack and `--description-file` for the body, and add the GitLab "Delete source branch" warning to the summary. Verify: the text matches the specs "Update is confirmed before anything is published" and "Restack after the base PR merged".
- [x] 3.4 Add tests that check, for both files, that the summary or steps name `glab mr merge <n> --squash`, the `--remove-source-branch` rule for stacks, the "Delete source branch" warning and the GitLab wording, and that `write-pr.md` names `--remove-source-branch=false` for a stack base. Verify: the tests pass, and the existing tests that compare the shared sections still pass.

## 4. Versions and docs

- [x] 4.1 Bump `metadata.version` to `2.7.0` in `write-pr.md` and `1.5.0` in `update-pr.md`, and set `last_updated` to `2026-11-30` in both. Verify: the docs check accepts the frontmatter.
- [x] 4.2 Update `wiki/toolkit/Command-Details.md` (the `write-pr` and `update-pr` parts: the host check, `glab` lookup, the hook words for both hosts, the merge commands, and the GitLab branch warning) and any other wiki page the grep for `gh pr merge` finds. Verify: `python scripts/check_docs.py` passes.

## 5. Whole-change checks

- [x] 5.1 Run the toolkit's own tests and the docs check for the whole change, and complete any fixes the failures need. Verify: `cd toolkit; python check_toolkit.py; python -m pytest` and `python scripts/check_docs.py` from the repo root all exit 0.

## Workflow follow-up

- Archive the change after review (`/opsx:archive`), which folds the delta into `openspec/specs/toolkit-skills/spec.md`.
- Try both commands once against a mock remote under `.scratch/`, never against a real GitLab project, as the repo's testing rule says.
