"""Runs real git on temporary local repos to show what land's range-diff check and old-base rules see.

Everything lives under pytest's tmp_path: a bare remote, a stack of three commits and a squash merge
of the base commit on the remote's default branch. No test touches a network or a real host.
"""

import re
import subprocess
from pathlib import Path
from typing import NamedTuple

from land_git import (
    BODY,
    DEFAULT,
    Landing,
    clone,
    commit_file,
    find_old_base,
    git,
    is_ancestor,
    landing_of_a,
    squash_merge,
    stack,  # noqa: F401 - the fixture
    untraced_commits,
    write_file,
)

PAIR_LINE = re.compile(r"^\s*(\d+|-):\s+\S+\s+([=!<>])\s+(\d+|-):\s+\S+")


def pair_statuses(range_diff_output: str) -> list[str]:
    statuses = []
    for line in range_diff_output.splitlines():
        match = PAIR_LINE.match(line)
        if match:
            statuses.append(match.group(2))
    return statuses


def restack_b(work: Path) -> None:
    git(work, "switch", "feat/b")
    git(work, "rebase", "--onto", f"origin/{DEFAULT}", "origin/feat/a", "feat/b")


class Restack(NamedTuple):
    old_base: str
    old_head: str
    new_head: str


def restack_next(work: Path, branch: str, landings: list[Landing]) -> Restack:
    """Land's restack of the one branch directly above a merged request, not yet published."""
    old_head = git(work, "rev-parse", f"origin/{branch}")
    old_base = find_old_base(work, branch, landings)
    git(work, "switch", branch)
    git(work, "rebase", "--onto", f"origin/{DEFAULT}", old_base, branch)
    return Restack(old_base, old_head, git(work, "rev-parse", "HEAD"))


def push_with_lease(work: Path, branch: str, old_head: str, new_head: str) -> None:
    git(work, "push", f"--force-with-lease={branch}:{old_head}", "origin", f"{new_head}:refs/heads/{branch}")


def range_diff_statuses(work: Path, restack: Restack) -> list[str]:
    old = f"{restack.old_base}..{restack.old_head}"
    return pair_statuses(git(work, "range-diff", old, f"origin/{DEFAULT}..{restack.new_head}"))


def test_untouched_restack_marks_every_pair_equal(stack):
    work = stack["work"]

    restack = restack_next(work, "feat/b", [landing_of_a(work)])

    assert range_diff_statuses(work, restack) == ["="]


def test_the_restack_drops_the_merged_commit_from_the_branch(stack):
    work = stack["work"]

    restack_next(work, "feat/b", [landing_of_a(work)])

    assert git(work, "log", "--format=%s", f"origin/{DEFAULT}..feat/b").splitlines() == ["feat: b"]


def test_a_stack_lands_in_two_runs_and_the_third_branch_waits_for_its_turn(stack):
    work = stack["work"]
    old_c = git(work, "rev-parse", "origin/feat/c")
    first = landing_of_a(work)

    b = restack_next(work, "feat/b", [first])
    push_with_lease(work, "feat/b", b.old_head, b.new_head)

    assert git(work, "rev-parse", "feat/c") == old_c
    assert git(stack["remote"], "rev-parse", "feat/c") == old_c

    second = squash_merge(work, "feat/b", "feat: b (#2)")
    c = restack_next(work, "feat/c", [first, second])

    assert c.old_base == b.old_head
    assert untraced_commits(work, c.old_base, [first, second]) == []
    assert range_diff_statuses(work, c) == ["="]
    push_with_lease(work, "feat/c", c.old_head, c.new_head)
    log = git(stack["remote"], "log", "--format=%s", f"{DEFAULT}..feat/c").splitlines()
    assert log == ["feat: c"]


def test_an_edited_commit_marks_a_pair_changed(stack):
    work = stack["work"]
    old_a = git(work, "rev-parse", "origin/feat/a")
    old_b = git(work, "rev-parse", "origin/feat/b")
    git(work, "switch", "feat/b")
    git(work, "rebase", "--onto", f"origin/{DEFAULT}", old_a, "feat/b")
    # edit the restacked commit, as a squash merge or a conflict fix would
    write_file(work, "b.txt", BODY.replace("line 9", "line 9 edited"))
    git(work, "add", "b.txt")
    git(work, "commit", "--amend", "--no-edit")
    new_b = git(work, "rev-parse", "HEAD")

    diff = git(work, "range-diff", f"{old_a}..{old_b}", f"origin/{DEFAULT}..{new_b}")

    assert pair_statuses(diff) == ["!"]


def test_an_added_commit_is_marked_as_one_sided(stack):
    work = stack["work"]
    old_a = git(work, "rev-parse", "origin/feat/a")
    old_b = git(work, "rev-parse", "origin/feat/b")
    git(work, "switch", "feat/b")
    git(work, "rebase", "--onto", f"origin/{DEFAULT}", old_a, "feat/b")
    commit_file(work, "extra.txt", "extra\n", "feat: extra")
    new_b = git(work, "rev-parse", "HEAD")

    diff = git(work, "range-diff", f"{old_a}..{old_b}", f"origin/{DEFAULT}..{new_b}")

    assert pair_statuses(diff) == ["=", ">"]


def test_a_dropped_commit_is_marked_as_one_sided(stack):
    work = stack["work"]
    old_a = git(work, "rev-parse", "origin/feat/a")
    old_c = git(work, "rev-parse", "origin/feat/c")
    git(work, "switch", "--detach", f"origin/{DEFAULT}")
    git(work, "cherry-pick", old_c)  # only c is kept, b is dropped
    new_c = git(work, "rev-parse", "HEAD")

    diff = git(work, "range-diff", f"{old_a}..{old_c}", f"origin/{DEFAULT}..{new_c}")

    assert pair_statuses(diff) == ["<", "="]


def test_the_lease_push_succeeds_on_the_old_head_and_fails_when_the_remote_moved(stack):
    work, tmp = stack["work"], stack["tmp"]
    restack = restack_next(work, "feat/b", [landing_of_a(work)])

    push_with_lease(work, "feat/b", restack.old_head, restack.new_head)
    assert git(stack["remote"], "rev-parse", "feat/b") == restack.new_head

    # another clone moves the remote branch, so the next lease on the stale head must fail
    other = clone(stack["remote"], tmp / "other")
    git(other, "switch", "feat/b")
    commit_file(other, "other.txt", "other\n", "feat: from another place")
    git(other, "push", "origin", "feat/b")

    stale = restack.new_head
    result = subprocess.run(
        ["git", "push", f"--force-with-lease=feat/b:{stale}", "origin", f"{stale}:refs/heads/feat/b"],
        cwd=work, capture_output=True, text=True,
    )
    assert result.returncode != 0


# 3.3 tidy-up

def test_a_fast_forwardable_local_default_moves(stack):
    work = stack["work"]
    git(work, "switch", DEFAULT)
    git(work, "reset", "--hard", "HEAD~1")  # local main is one commit behind origin/main

    git(work, "merge", "--ff-only", f"origin/{DEFAULT}")

    assert git(work, "rev-parse", DEFAULT) == git(work, "rev-parse", f"origin/{DEFAULT}")


def test_a_diverged_local_default_is_not_fast_forwardable(stack):
    work = stack["work"]
    git(work, "switch", DEFAULT)
    git(work, "reset", "--hard", "HEAD~1")
    local = commit_file(work, "local.txt", "local\n", "chore: local only")

    ancestor = subprocess.run(
        ["git", "merge-base", "--is-ancestor", DEFAULT, f"origin/{DEFAULT}"], cwd=work
    )
    ff = subprocess.run(["git", "merge", "--ff-only", f"origin/{DEFAULT}"], cwd=work, capture_output=True)

    assert ancestor.returncode != 0
    assert ff.returncode != 0
    assert git(work, "rev-parse", DEFAULT) == local


def test_a_merged_branch_with_an_extra_local_commit_fails_the_tip_check(stack):
    work = stack["work"]
    last_head_on_host = git(work, "rev-parse", "origin/feat/a")
    git(work, "switch", "feat/a")
    untouched_tip = git(work, "rev-parse", "feat/a")
    git(work, "switch", DEFAULT)

    assert untouched_tip == last_head_on_host  # deletable with git branch -D

    git(work, "switch", "feat/a")
    extra = commit_file(work, "extra.txt", "never pushed\n", "feat: never pushed")
    git(work, "switch", DEFAULT)

    assert extra != last_head_on_host  # kept by the tip check


def test_a_squash_merged_branch_is_not_an_ancestor_so_dash_d_refuses_it(stack):
    work = stack["work"]
    git(work, "switch", DEFAULT)
    git(work, "merge", "--ff-only", f"origin/{DEFAULT}")

    refused = subprocess.run(["git", "branch", "-d", "feat/a"], cwd=work, capture_output=True)
    assert refused.returncode != 0

    git(work, "branch", "-D", "feat/a")
    assert "feat/a" not in git(work, "branch", "--list", "feat/a")


# review fixes: restore, rerun and the count check

def is_unchanged(statuses: list[str], expected_pairs: int) -> bool:
    """Land's rule: every pair is `=`, as many pairs as old commits, and at least one."""
    return expected_pairs >= 1 and len(statuses) == expected_pairs and set(statuses) == {"="}


def test_a_waiting_branch_goes_back_to_its_old_head_and_no_other_branch_moves(stack):
    work = stack["work"]
    old_c = git(work, "rev-parse", "origin/feat/c")
    restack = restack_next(work, "feat/b", [landing_of_a(work)])
    # the restack was edited, so it is changed and must wait for the word
    write_file(work, "b.txt", BODY.replace("line 9", "line 9 edited"))
    git(work, "add", "b.txt")
    git(work, "commit", "--amend", "--no-edit")
    diff = git(work, "range-diff", f"{restack.old_base}..{restack.old_head}", f"origin/{DEFAULT}..feat/b")
    assert pair_statuses(diff) == ["!"]

    # land's stop: detach, then put only this branch back
    git(work, "switch", "--detach")
    git(work, "branch", "-f", "feat/b", restack.old_head)

    assert git(work, "rev-parse", "feat/b") == git(work, "rev-parse", "origin/feat/b")
    assert git(work, "rev-parse", "feat/c") == old_c


def test_a_second_run_finds_the_published_branch_already_restacked(stack):
    work = stack["work"]
    landing = landing_of_a(work)
    restack = restack_next(work, "feat/b", [landing])
    push_with_lease(work, "feat/b", restack.old_head, restack.new_head)
    git(work, "fetch", "origin")

    assert is_ancestor(work, landing.merge_commit, "origin/feat/b")
    assert git(work, "rev-list", "--count", f"origin/{DEFAULT}..origin/feat/b") == "1"


def test_an_empty_range_diff_is_not_unchanged(stack):
    work = stack["work"]
    # git may print nothing or refuse an empty range; either way there is no pair
    empty = subprocess.run(
        ["git", "range-diff", f"{DEFAULT}..{DEFAULT}", f"{DEFAULT}..{DEFAULT}"],
        cwd=work, capture_output=True, text=True,
    )
    statuses = pair_statuses(empty.stdout)

    assert statuses == []
    assert all(status == "=" for status in statuses)  # the trap: vacuously true
    assert not is_unchanged(statuses, 0)


def test_the_equal_pair_count_must_match_the_old_commit_count(stack):
    work = stack["work"]
    old_a = git(work, "rev-parse", "origin/feat/a")
    old_c = git(work, "rev-parse", "origin/feat/c")
    old_count = int(git(work, "rev-list", "--count", f"{old_a}..{old_c}"))
    git(work, "switch", "--detach", f"origin/{DEFAULT}")
    git(work, "cherry-pick", old_c)  # b is dropped
    new_c = git(work, "rev-parse", "HEAD")
    statuses = pair_statuses(git(work, "range-diff", f"{old_a}..{old_c}", f"origin/{DEFAULT}..{new_c}"))

    assert old_count == 2
    assert not is_unchanged(statuses, old_count)

    restack = restack_next(work, "feat/b", [landing_of_a(work)])
    count = int(git(work, "rev-list", "--count", f"{restack.old_base}..{restack.old_head}"))
    assert is_unchanged(range_diff_statuses(work, restack), count)


def test_a_base_never_rebased_gives_the_last_shared_commit(stack):
    work = stack["work"]

    old_base = find_old_base(work, "feat/b", [landing_of_a(work)])

    assert old_base == git(work, "rev-parse", "feat/a")


def test_a_base_restacked_earlier_gives_its_commit_from_before_the_restack(stack):
    work = stack["work"]
    earlier = landing_of_a(work)
    restack_b(work)
    landing = squash_merge(work, "feat/b", "feat: b (#2)")

    old_base = find_old_base(work, "feat/c", [landing])

    assert old_base == git(work, "rev-parse", "origin/feat/b")
    assert untraced_commits(work, old_base, [earlier, landing]) == []


def test_a_base_that_gained_a_commit_gives_its_last_commit_the_branch_holds(stack):
    work = stack["work"]
    restack_b(work)
    commit_file(work, "fix.txt", "fix\n", "fix: review comment")
    landing = squash_merge(work, "feat/b", "feat: b (#2)")

    old_base = find_old_base(work, "feat/c", [landing])

    assert old_base == git(work, "rev-parse", "origin/feat/b")


def test_a_base_whose_commit_content_changed_is_found_by_its_author_line(stack):
    work = stack["work"]
    restack_b(work)
    write_file(work, "b.txt", BODY.replace("line 9", "line 9 edited"))
    git(work, "add", "b.txt")
    git(work, "commit", "--amend", "--no-edit")
    landing = squash_merge(work, "feat/b", "feat: b (#2)")

    old_base = find_old_base(work, "feat/c", [landing])

    assert old_base == git(work, "rev-parse", "origin/feat/b")


def test_a_base_amended_without_a_restack_gives_its_old_commit_not_the_lower_one(stack):
    work = stack["work"]
    git(work, "switch", "feat/b")
    write_file(work, "b.txt", BODY.replace("line 9", "line 9 edited"))
    git(work, "add", "b.txt")
    git(work, "commit", "--amend", "--no-edit")
    landing = squash_merge(work, "feat/b", "feat: b (#2)")

    old_base = find_old_base(work, "feat/c", [landing])

    assert old_base == git(work, "rev-parse", "origin/feat/b")


def test_with_the_base_on_the_default_branch_the_result_nearest_the_tip_wins(stack):
    work = stack["work"]
    earlier = landing_of_a(work)
    restack_b(work)
    landing = squash_merge(work, "feat/b", "feat: b (#2)")

    # the host moved feat/c to the default branch, so every landing is tried
    old_base = find_old_base(work, "feat/c", [earlier, landing])

    assert old_base == git(work, "rev-parse", "origin/feat/b")


def test_an_already_restacked_branch_gets_no_old_base(stack):
    work = stack["work"]
    landing = landing_of_a(work)
    restack_b(work)

    old_base = find_old_base(work, "feat/b", [landing])

    assert is_ancestor(work, landing.merge_commit, "feat/b")
    assert old_base is None


def test_a_branch_that_holds_nothing_of_the_merged_request_has_no_old_base(stack):
    work = stack["work"]
    restack_b(work)
    landing = squash_merge(work, "feat/b", "feat: b (#2)")
    git(work, "switch", "-c", "feat/d", "origin/feat/a")
    commit_file(work, "d.txt", "d\n", "feat: d")

    old_base = find_old_base(work, "feat/d", [landing])

    assert old_base is None


def test_an_untraced_commit_below_the_old_base_is_named(stack):
    work = stack["work"]
    earlier = landing_of_a(work)
    restack_b(work)
    landing = squash_merge(work, "feat/b", "feat: b (#2)")
    git(work, "switch", "-c", "feat/d", "origin/feat/a")
    own = commit_file(work, "own.txt", "own\n", "feat: never merged")
    git(work, "cherry-pick", "origin/feat/b")
    copied_b = git(work, "rev-parse", "HEAD")
    commit_file(work, "d.txt", "d\n", "feat: d")

    old_base = find_old_base(work, "feat/d", [landing])

    assert old_base == copied_b
    assert untraced_commits(work, old_base, [earlier, landing]) == [own]
