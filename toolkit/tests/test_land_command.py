import re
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
    "git status:*",
    "git fetch:*",
    "git rebase:*",
    "git range-diff:*",
    "git rev-parse:*",
    "git log:*",
    "git merge-base:*",
    "git ls-remote:*",
    "git push:*",
    "git merge:*",
    "git branch:*",
    "git cat-file:*",
    "gh pr list:*",
    "gh pr view:*",
    "gh pr edit:*",
    "gh repo view:*",
    "glab mr list:*",
    "glab mr view:*",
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


def test_land_carries_the_same_hook_expression_as_update_pr():
    assert _hook_expression() == _hook_expression("update-pr.md")


@pytest.mark.parametrize("call", BLOCKED_CALLS)
def test_the_hook_blocks_every_way_to_merge(call):
    assert re.search(_hook_expression(), call, re.IGNORECASE)


@pytest.mark.parametrize("entry", REQUIRED_ALLOWED)
def test_allowed_tools_name_each_call_the_steps_need(entry):
    assert entry in _allowed_tools()


def test_allowed_tools_include_the_skill_tool():
    assert re.search(r"(^|, )Skill(,|$)", _allowed_line().split(":", 1)[1].strip())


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

def test_steps_fetch_and_stop_on_a_dirty_worktree():
    steps = _steps()

    assert "Run `git fetch`." in steps
    assert "Run `git status --short`." in steps
    assert "tell the user to commit or stash first" in steps


def test_steps_list_open_requests_and_build_each_chain_of_bases():
    steps = _steps()

    assert "List the user's open requests" in steps
    assert "Build each chain of bases" in steps
    assert "A request is marked for restack" in steps
    assert "has merged on the host" in steps
    assert "Its base branch is not `<default>`" in steps


def test_nothing_merged_changes_nothing():
    steps = _steps()

    assert "When no request is marked, say that nothing merged, that nothing changes and that no push was made" in steps


# 2.3 restack and check

def test_restack_runs_base_to_top_with_rebase_onto():
    steps = _steps()

    assert "Restack, base to top" in steps
    assert "git rebase --onto origin/<default> <old-base> <branch>" in steps
    assert "git rebase --onto <new-head-below> <old-head-below> <branch>" in steps
    assert "its new head is the new base and its old head is the old base" in steps


def test_range_diff_compares_old_and_new_commits():
    steps = _steps()

    assert "git range-diff <old-base>..<old-head> origin/<default>..<new-head>" in steps


def test_only_an_all_equal_range_diff_is_unchanged():
    steps = _steps()

    assert "The restack is unchanged only when every pair shows `=`" in steps
    assert "Any `!`, `<` or `>` makes it changed" in steps


def test_unchanged_restack_is_pushed_with_the_lease_and_no_word():
    steps = _steps()

    assert "Unchanged restack, with no word" in steps
    assert "git push --force-with-lease=<branch>:<old-head> origin <new-head>:refs/heads/<branch>" in steps
    assert 'run the "Change target" call to `<default>`' in steps


def test_changed_restack_waits_for_a_new_confirmation_word():
    steps = _steps()

    assert "Changed restack, with a new word" in steps
    assert "publish nothing for that branch" in steps
    assert "Name a common confirmation word that differs from your previous prompt's" in steps
    assert "A request above a waiting request is not published before the lower one" in steps


def test_a_conflict_aborts_the_rebase_and_stops_the_branches_above():
    steps = _steps()

    assert "run `git rebase --abort`" in steps
    assert "stop for that branch and every branch above it" in steps


def test_a_moved_remote_makes_the_lease_fail_and_stops():
    assert "If the lease fails because the remote head is no longer `<old-head>`" in _steps()


def test_force_is_never_used_without_a_lease():
    text = _text()

    for match in re.finditer(r"--force(?!-with-lease)", text):
        line = text[text.rfind("\n", 0, match.start()) + 1 : text.find("\n", match.end())]
        assert "Never use `--force`" in line or "no `--force`" in line, line


# 2.4 never section and summary

def test_never_section_lists_the_four_bans():
    never = _never()

    assert "- Never merge." in never
    assert "- Never use `--force`." in never
    assert "- Never delete a remote branch." in never
    assert "- Never push before the check." in never
    assert "`--force-with-lease=<branch>:<old-head>` is the only force form" in never


def test_summary_names_what_was_restacked_pushed_and_kept_and_the_loop_line():
    steps = _steps()

    assert "List what was restacked, what was pushed" in steps
    assert "what was kept and why" in steps
    assert "`/loop <interval> /jois-git:land`" in steps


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


# 3.2 slice cleanup

def test_cleanup_checks_archived_md_on_the_default_branch():
    steps = _steps()

    assert "git cat-file -e origin/<default>:<path>/ARCHIVED.md" in steps
    assert "still holds a file other than `ARCHIVED.md` and `source.json`" in steps


def test_cleanup_starts_archive_through_the_skill_tool_and_deletes_nothing_itself():
    steps = _steps()

    assert "start `/jois-code:archive cleanup <backlog>/<slice>` through the Skill tool" in steps
    assert "Delete no file of the slice yourself" in steps


def test_a_reduced_slice_is_skipped_and_archive_still_asks():
    steps = _steps()

    assert "A reduced slice, one that holds only `ARCHIVED.md` and `source.json`, is skipped" in steps
    assert 'Archive still asks "Delete them" or "Keep them"' in steps
