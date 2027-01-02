import json
import re
import time
from pathlib import Path

import pytest

TOOLKIT = Path(__file__).resolve().parents[1]

MERGE_HOOK = re.compile(r"-match '([^']+)'")
GLAB_TWIN_PREFIXES = {"gh pr edit": "glab mr update", "gh pr": "glab mr", "gh": "glab"}  # longest first

BLOCKED_CALLS = [
    "gh pr merge 5 -s -d",
    "gh pr create --auto",
    "glab mr merge 5 --squash",
    "glab mr accept 5",
    "glab mr create --auto-merge",
    "glab mr create --when-pipeline-succeeds",
    "glab api -X PUT projects/1/merge_requests/5/merge",
]
REQUIRED_ALLOWED = [
    "git version:*",
    "git fetch:*",
    "git rev-parse:*",
    "git rev-list:*",
    "git log:*",
    "git merge-base:*",
    "git cat-file:*",
    "git merge-tree:*",
    "git commit-tree:*",
    "git diff:*",
    "git patch-id:*",
    "git push:*",
    "git merge:*",
    "git branch:*",
    "git show:*",
    "git check-ignore:*",
    "git worktree:*",
    "git -C *.scratch/land/* add -- *",
    "git -C *.scratch/land/* rm -- *",
    "git -C *.scratch/land/* write-tree",
    "gh pr list:*",
    "gh pr edit:*",
    "gh repo view:*",
    "glab mr list:*",
    "glab mr update:*",
    "glab repo view:*",
]


def _text(name="land.md"):
    return (TOOLKIT / "commands" / "jois-git" / name).read_text(encoding="utf-8")


def _frontmatter(name="land.md"):
    return _text(name).split("---\n", 2)[1]


def _allowed_line(name="land.md"):
    return next(l for l in _frontmatter(name).splitlines() if l.startswith("allowed-tools:"))


def _allowed_tools(name="land.md"):
    return re.findall(r"Bash\(([^)]*)\)", _allowed_line(name))


def _hook_expression(name="land.md"):
    return MERGE_HOOK.search(_frontmatter(name)).group(1)


def _hook_input(command):
    """What the hook reads: the call as JSON, where a line break is the two characters \\n."""
    return json.dumps({"tool_input": {"command": command}})


def _host_section(name):
    return _text(name).split("\n## Host\n", 1)[1].split("\n## Steps\n", 1)[0]


def _steps():
    return _text().split("\n## Steps\n", 1)[1]


def _never():
    return _text().split("\n## Never\n", 1)[1].split("\n## Host\n", 1)[0]


def _glab_twin(entry):
    for prefix, twin in GLAB_TWIN_PREFIXES.items():
        if entry.startswith(prefix) and entry[len(prefix)] in " :":
            return twin + entry[len(prefix):]
    raise AssertionError(entry)


# 2.1 front matter, flag, hook, host

def test_front_matter_has_name_description_and_metadata():
    front = _frontmatter()

    assert front.startswith('name: "JOIS: Land"')
    assert "description:" in front
    assert re.search(r'metadata:\n  version: "\d+\.\d+\.\d+"\n  last_updated: "\d{4}-\d{2}-\d{2}"', front)


def test_land_is_manual_only():
    assert "disable-model-invocation: true" in _frontmatter()


def test_land_hook_keeps_the_merge_block_of_update_pr_and_adds_a_push_block():
    land = _hook_expression()
    merge_block = _hook_expression("update-pr.md")

    assert land.startswith(merge_block + "|")
    assert land != merge_block


ALLOWED_PUSHES = [
    "git push origin abc123def:refs/heads/feat/b",
    "git push origin feat/b && glab mr list -F json",
    "git push origin feat/b; glab mr list -F json",
    "git push origin feat/b | tail -f log.txt",
    "git push origin feat/b\nglab mr list -F json",
    "git push origin feat/b",
    "git push -u origin feat/b",
    "git -C sub push origin feat/b",
    r"git -C C:\mock\repo push origin feat/b",
    "git log --grep push -d",
    "git -C sub log --grep push -d",
    "git -C .scratch/land/5 add -- push.md",
]
BLOCKED_PUSHES = [
    "git push 2>&1 --force origin feat/b",
    "git push --force-with-lease=feat/b:abc123 origin feat/b",
    "git push --force-with-lease origin feat/b",
    "git push origin feat/b && git push --force origin feat/b",
    "git push origin feat/b\ngit push -f origin feat/b",
    "git push origin feat/b \\\n  --force",
    "git push --force origin feat/b",
    "git push origin feat/b --force",
    "git push --force-if-includes origin feat/b",
    "git push -f origin feat/b",
    "git push origin feat/b -f",
    "git push --delete origin feat/b",
    "git push origin --delete feat/b",
    "git push -d origin feat/b",
    "git push origin :feat/b",
    "git push origin +abc123:refs/heads/feat/b",
    "git push origin +feat/b",
    "git -C sub push --force",
    r"git -C C:\mock\repo push --force",
    'git -C "my folder" push --force origin feat/b',
    "git -C 'my folder' push -f origin feat/b",
    'git -C "my folder" -c a.b=c push origin :feat/b',
    'git -c user.name="Test User" push --force origin feat/b',
    "git --git-dir=x push --force",
    'git --git-dir="my folder/.git" push --force',
    "git --work-tree x push --delete origin feat/b",
    "git --no-pager push -d origin feat/b",
    "git -C sub push origin +feat/b",
    r'"C:\Program Files\Git\cmd\git.exe" push --force origin feat/b',
    "& 'git.exe' -C sub push --force",
]
# many options and no push: a pattern that can read one option two ways takes far too long on these
LONG_COMMANDS = [
    "git" + " -C" * 5000,
    "git" + " -C sub" * 5000,
    "git" + " --git-dir=x" * 5000,
    "git" + ' -c "a b"' * 5000,
]
SECONDS_TO_JUDGE = 5  # far below what a bad pattern takes, far above a busy machine


@pytest.mark.parametrize("call", BLOCKED_PUSHES)
def test_the_hook_blocks_an_unsafe_push(call):
    assert re.search(_hook_expression(), _hook_input(call), re.IGNORECASE)


@pytest.mark.parametrize("call", ALLOWED_PUSHES)
def test_the_hook_lets_a_safe_push_through(call):
    assert not re.search(_hook_expression(), _hook_input(call), re.IGNORECASE)


@pytest.mark.parametrize("call", LONG_COMMANDS, ids=lambda call: call[:20])
def test_the_hook_judges_a_long_command_quickly(call):
    start = time.perf_counter()
    found = re.search(_hook_expression(), _hook_input(call), re.IGNORECASE)

    assert time.perf_counter() - start < SECONDS_TO_JUDGE
    assert not found


@pytest.mark.parametrize("call", BLOCKED_CALLS)
def test_the_hook_blocks_every_way_to_merge(call):
    assert re.search(_hook_expression(), call, re.IGNORECASE)


@pytest.mark.parametrize("entry", REQUIRED_ALLOWED)
def test_allowed_tools_name_each_call_the_steps_need(entry):
    assert entry in _allowed_tools()


def test_every_gh_entry_has_a_glab_twin():
    entries = _allowed_tools()

    for entry in [e for e in entries if e.startswith("gh ")]:
        assert _glab_twin(entry) in entries, f"{entry} has no glab twin"


def test_no_allowed_tool_merges():
    for entry in _allowed_tools():
        assert not re.search(_hook_expression(), entry, re.IGNORECASE), entry


def test_host_section_equals_the_one_in_update_pr():
    assert _host_section("land.md") == _host_section("update-pr.md")


def test_land_is_not_model_startable():
    script = (TOOLKIT / "check_toolkit.py").read_text(encoding="utf-8")
    block = script.split("MODEL_STARTABLE_COMMANDS = (", 1)[1].split(")", 1)[0]

    assert "land.md" not in block


# 2.2 find the stacks

def test_the_check_step_needs_git_2_40_and_fetches_without_a_dirty_stop():
    check = _step(1)

    assert check.index("Run `git version`. Below 2.40") < check.index("Run `git fetch`.")
    for gone in ("git status", "commit or stash"):
        assert gone not in _steps(), gone


@pytest.mark.parametrize(
    "call",
    [
        "--state open --limit 100",
        "--state merged --limit 100",
        "--author <user> --per-page 100 -F json",
        "--author <user> --merged --per-page 100 -F json",
    ],
)
def test_each_list_reads_up_to_100_requests(call):
    assert call in _step(2)


def test_a_full_list_is_named_in_the_summary():
    assert "A list that holds 100 requests came back full" in _step(2)
    assert "Say when a list came back full" in _step(8)


def test_steps_list_open_requests_and_build_each_chain_of_bases():
    steps = _steps()

    assert "List the user's open requests" in steps
    assert "Build each chain of bases" in steps
    assert "A request is marked for an update" in steps
    assert "its base PR has merged on the host" in steps


def test_nothing_merged_changes_nothing():
    steps = _steps()

    assert "When no request is marked, say that nothing merged, that nothing changes and that no push was made" in steps


# update and check

DIFF = "git diff --no-ext-diff --no-color --no-renames --binary --full-index -U0"


def test_the_start_is_the_old_base_or_a_commit_that_adds_the_default_branch_to_it():
    merge = _step(4)

    assert "`git merge-base <old-head> origin/<default>`" in merge
    assert "When `git merge-base --is-ancestor <fork> <old-base>` succeeds, `<start>` is `<old-base>`" in merge
    assert "git merge-tree --write-tree --name-only <old-base> <fork>" in merge
    assert 'git commit-tree <tree> -p <old-base> -p <fork> -m "start"' in merge


def test_the_update_is_a_merge_from_the_start_built_without_a_checkout():
    merge = _step(4)

    assert "git merge-tree --write-tree --name-only --merge-base=<start> <old-head> origin/<default>" in merge
    assert "git commit-tree <new-tree> -p <old-head> -p origin/<default>" in merge
    for gone in ("git rebase", "git switch", "git checkout", "range-diff"):
        assert gone not in _steps().split("## Old base")[0], gone  # that section is shared


@pytest.mark.parametrize(
    "call",
    [
        "git rev-list --topo-order --reverse --ancestry-path <old-base>..<last-head>",
        "git merge-base --is-ancestor <fork> <commit>",
        "git diff --name-only <conflict-tree> <commit>",
        "git diff --quiet <commit> <old-head> -- <conflicting-files>",
    ],
)
def test_a_start_that_cannot_be_built_takes_the_merged_requests_own_merge_after_both_checks(call):
    assert call in _step(4).split("**When the start cannot be built.**", 1)[1]


def test_a_failed_start_check_publishes_nothing_and_names_the_reason():
    merge = _step(4)

    assert "When both checks pass, `<start>` is that commit" in merge
    assert "nothing is published. Name the conflicting files and the reason" in merge


def test_the_own_changes_are_compared_by_patch_id():
    check = _step(5)

    assert f"`{DIFF} <start> <old-head> | git patch-id --verbatim`" in check
    assert f"`{DIFF} origin/<default> <new-head> | git patch-id --verbatim`" in check
    assert "unchanged only when both fields are there and equal" in check
    assert "An empty output is never unchanged" in check


def test_unchanged_update_is_pushed_plainly_and_no_word():
    publish = _step(6)

    assert "Unchanged update, with no word" in publish
    assert "`git push origin <new-head>:refs/heads/<branch>`" in publish
    assert "Git refuses it when somebody else pushed to the branch" in publish


def test_the_base_changes_before_the_push():
    publish = _step(6)

    change = publish.index('First run the "Change target" call to `<default>`')
    assert change < publish.index("Then run `git push origin")
    assert "Skip it when the base already is `<default>`" in publish
    assert "When it fails, do not push" in publish
    assert "can start no CI run" in publish


def test_a_failed_push_puts_the_base_back():
    publish = _step(6)

    assert 'run "Change target" back to the old base branch, only when this run changed it' in publish
    assert "When the call back fails too, report that as well" in publish


def test_the_local_branch_moves_only_from_the_old_head_and_git_may_refuse():
    publish = _step(6)

    assert "`git rev-parse <branch>` equals `<old-head>`, run `git branch -f <branch> <new-head>`" in publish
    assert "checked out in any worktree" in publish
    assert "`git pull --ff-only`" in publish


def test_changed_update_waits_for_a_new_confirmation_word():
    publish = _step(6)

    assert "Changed update, or an `<old-base>` the user named, with a new word" in publish
    assert "Publish nothing for that branch, so its base does not change either" in publish
    assert "Name a common confirmation word that differs from your previous prompt's" in publish


def test_a_conflict_goes_to_its_own_part_and_stops_only_that_request():
    assert 'Exit code 1 is a conflict. Go to "Resolve a conflict" below.' in _step(4)
    assert "stops only that request" in _step(6)
    assert "The other marked requests go on" in _step(6)


def test_the_only_forced_call_removes_the_temporary_worktree():
    assert _steps().count("--force") == _steps().count("git worktree remove --force .scratch/land/<number>")


# never section and summary

def test_never_section_lists_the_bans():
    never = _never()

    assert "- Never merge a PR." in never
    assert "- Never force-push." in never
    assert "no `--force-with-lease`" in never
    assert "- Never delete a remote branch." in never
    assert "- Never push before the check." in never
    assert "- Never switch branches" in never


def test_summary_names_what_was_updated_pushed_and_kept():
    steps = _steps()

    assert "List what was updated, what was pushed" in steps
    assert "what was kept and why" in steps


def test_summary_names_the_old_base_the_kept_commits_and_the_waiting_requests():
    summary = _step(8)

    assert "give its `<old-base>` and the commits it kept" in summary
    assert "git log --oneline <old-base>..<old-head>" in summary
    assert "List the waiting requests" in summary
    assert "also shows the changes of the requests below it, or a conflict" in summary


# 3.1 tidy local branches

def test_default_branch_moves_only_by_fast_forward():
    steps = _steps()

    assert "git merge --ff-only origin/<default>" in steps
    assert "git branch -f <default> origin/<default>" in steps
    assert "git merge-base --is-ancestor <default> origin/<default>" in steps


def test_a_diverged_default_branch_is_left_alone_and_reported():
    steps = _steps()

    assert "has diverged. Leave it alone and say so" in steps


def test_a_merged_branch_is_deleted_only_when_its_tip_is_the_last_head_commit():
    steps = _steps()

    assert "Delete the local branch only when `git rev-parse <branch>` equals that commit" in steps
    assert "git branch -D <branch>" in steps
    assert "git branch -d` refuses it" in steps
    assert "Keep it and name it" in steps


def test_no_remote_branch_is_ever_deleted():
    text = _text()

    assert "Never delete a remote branch" in text
    assert "git push --delete" in _never()  # named only as a ban
    for forbidden in ["git push --delete", "git push origin :"]:
        for match in re.finditer(re.escape(forbidden), text):
            line = text[text.rfind("\n", 0, match.start()) + 1 : text.find("\n", match.end())]
            assert "no `git push" in line, line
    assert "git push origin --delete" not in text


# 3.2 no slice cleanup

def test_land_starts_no_slice_cleanup():
    text = _text()

    for gone in ("cleanup", "ARCHIVED.md", "jois-code:archive", "Clean merged slices", "Skill"):
        assert gone not in text, gone


# review fixes

def _step(number):
    steps = _steps()
    start = steps.index(f"\n{number}. **")
    end = steps.find(f"\n{number + 1}. **", start + 1)
    return steps[start:] if end == -1 else steps[start:end]


def test_summary_is_last_and_a_wait_ends_the_turn_after_it():
    assert _step(8).lstrip().startswith("8. **Summarize.**")
    assert "\n9. **" not in _steps()
    assert "end the turn after the summary of step 8" in _step(6)


def test_tidy_up_names_what_git_refuses_because_a_branch_is_checked_out():
    tidy = _step(7)

    assert "Git refuses it when it would overwrite an uncommitted edit" in tidy
    assert "Git refuses to delete a branch that is checked out in any worktree" in tidy


def test_hook_message_names_every_force_push():
    assert "never force-pushes: no --force, with or without a lease" in _frontmatter()


def test_an_already_updated_branch_is_not_merged_again():
    plan = _step(3)

    assert 'apply "Already restacked" of the Old base section' in plan
    assert "do no merge, no check and no push" in plan
    assert 'Only run the "Change target" call to `<default>`' in plan


def test_a_request_on_an_open_request_waits_and_is_never_marked():
    listing = _step(2)

    assert "A request whose base is the head branch of another open request is never marked" in listing
    assert "List it as waiting for that request" in listing
    assert "part of the same restack" not in listing


def test_a_request_whose_base_was_retargeted_by_the_host_is_also_marked():
    listing = _step(2)

    assert "Its base branch is `<default>`, because the host changed it" in listing
    assert "git merge-base --is-ancestor <merge-commit> <branch>" in listing
    assert "`git merge-base <last-head> <branch>` is not an ancestor of `origin/<default>`" in listing
    assert "<last-head-commit>" not in listing


@pytest.mark.parametrize("field", ["mergeCommit", "squash_commit_sha", "merge_commit_sha"])
def test_each_host_lists_the_merge_commit_of_a_landing(field):
    assert field in _step(2)


def test_only_a_merge_into_the_default_branch_is_a_landing_and_a_reused_branch_is_skipped():
    listing = _step(2)

    assert "Its base branch was `<default>`" in listing
    assert "A request merged into another feature branch is not a landing" in listing
    assert "No open request has the same head branch name" in listing


def test_old_base_comes_from_the_old_base_section():
    plan = _step(3)

    assert "find `<old-base>` by the Old base section" in plan
    assert "not `origin/<base>`" in plan
    assert "it holds commits that the remote lacks. Change nothing for that request" in plan
    assert "A local branch that is only behind does not stop it" in plan
    assert "It needs the confirmation word" in plan
    assert "git rev-parse origin/<base>" not in plan


# conflicts

def _resolve():
    return _steps().split("\n## Resolve a conflict\n", 1)[1].split("\n## Old base\n", 1)[0]


def test_a_standalone_request_is_marked_only_on_a_conflict():
    listing = _step(2)

    assert "is a standalone request" in listing
    assert "git merge-tree --write-tree origin/<default> origin/<branch>" in listing
    assert "Exit code 0 leaves it alone" in listing


def test_docs_pages_are_defined_by_their_place():
    resolve = _resolve()

    assert "a markdown file under a folder named `wiki` or `docs`" in resolve
    assert "the `README.md` or `CHANGELOG.md` at the repository root" in resolve
    assert "Every other file is code, also a markdown file that instructs a tool" in resolve


def test_a_code_conflict_publishes_nothing_and_waits_for_the_word():
    resolve = _resolve()

    assert "Anything else is a **code conflict**, also a file deleted or renamed on one side" in resolve
    assert "publish nothing for this request and change no base" in resolve
    assert "Show each conflict with its proposed fix" in resolve
    assert "Name a confirmation word" in resolve


def test_sides_that_contradict_each_other_stop():
    resolve = _resolve()

    assert "When both sides changed the same statement to say different things, do not choose" in resolve
    assert "Show both versions, ask which one holds" in resolve


def test_a_failed_docs_check_publishes_nothing():
    resolve = _resolve()

    assert "no failed docs check" in resolve
    assert "any failed check with its output" in resolve
    assert "cannot start there because packages are missing counts as failed" in resolve
    assert "say that no docs check ran" in resolve


def test_the_temporary_worktree_is_removed_also_on_a_stop():
    resolve = _resolve()

    assert "git worktree add --detach .scratch/land/<number> <commit>" in resolve
    assert "Do it for every request that reached step 3, also when it stops or waits" in resolve


def test_nothing_is_resolved_unless_git_ignores_scratch():
    resolve = _resolve()

    assert resolve.index("git check-ignore -q .scratch/land") < resolve.index("git worktree add")
    assert "resolve nothing, report the conflict, say to ignore `.scratch/`" in resolve


def test_only_the_scratch_worktree_may_be_edited():
    edits = re.findall(r"(?:Edit|Write)\(([^)]*)\)", _allowed_line())

    assert edits == [".scratch/land/**", ".scratch/land/**"]


def test_the_summary_names_resolved_pages_standalone_requests_and_the_docs_check():
    summary = _step(8).split("\n## Resolve a conflict\n", 1)[0]

    assert "Name the standalone requests that were updated" in summary
    assert "name each resolved page and what was kept of both sides" in summary
    assert "say whether a docs check ran" in summary


def test_a_conflict_solved_differently_is_resolved_and_code_waits_for_the_word():
    text = _text()

    assert "When only the second check fails, this request solved the conflict differently" in text
    assert "Keep the conflicting files as files to resolve" in text
    assert "only when every conflicting file and file to resolve is a docs page" in text
    assert "Anything else is a **code conflict**" in text


# watch

def _watch():
    return _steps().split("\n## Watch\n", 1)[1].split("\n## Resolve a conflict\n", 1)[0]


def test_the_argument_once_runs_one_time_and_starts_no_wait():
    assert 'argument-hint: "[once]"' in _frontmatter()
    assert "<argument>$ARGUMENTS</argument>" in _text()
    assert "With `once`, run the steps one time and start no wait" in _text()
    assert "The argument is `once`." in _watch()


def test_only_one_wait_runs_in_a_session():
    watch = _watch()

    assert "stop the wait that this session started, when it still runs, with `TaskStop` and its task id" in watch
    assert "Never look for or stop a process of another session" in watch
    assert "start one wait with the Bash tool and `run_in_background: true`" in watch
    assert "TaskStop" in _allowed_line()


def test_a_confirmation_word_replaces_the_wait_and_a_notification_is_no_word():
    watch = _watch()

    assert "Do the same after a confirmation word, once the update is done" in watch
    assert "That notification is never the confirmation word" in watch
    assert "A request that waits for the confirmation word does not stop the watch" in watch


@pytest.mark.parametrize(
    "message",
    [
        "Say that nothing is left",
        "say that the watch ended because 30 polls in a row failed, show the last error and start no new wait",
        "say that merges are no longer noticed and that `/jois-git:land` starts the watch again",
        "say that the watch ended.",
        "The open list came back full (100)",
    ],
)
def test_the_watch_ends_with_a_message(message):
    assert message in _watch()


def test_the_summary_says_how_long_the_watch_lasts_and_what_it_pushes():
    summary = _step(8).split("\n## Watch\n", 1)[0]

    assert "the watch lasts as long as this session" in summary
    assert "pushes unchanged updates and resolved docs conflicts without asking" in summary
    assert "Say which request is ready to merge next" in summary
    assert "/loop" not in summary


def test_a_timer_runs_land_only_once_per_tick():
    text = _text()

    assert "`/loop <interval> /jois-git:land once`" in text
    assert "`/loop <interval> /jois-git:land`" not in text


def test_the_hook_lets_the_wait_scripts_through():
    scripts = re.findall(r"```bash\n(.*?)```", _watch(), re.DOTALL)

    assert len(scripts) == 2
    for script in scripts:
        assert not re.search(_hook_expression(), _hook_input(script), re.IGNORECASE)
