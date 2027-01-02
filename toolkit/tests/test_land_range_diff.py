"""Runs real git on temporary local repos to show what land's old-base and tidy-up rules see.

Everything lives under pytest's tmp_path: a bare remote, a stack of three commits and a squash merge
of the base commit on the remote's default branch. No test touches a network or a real host.
"""

import subprocess
from pathlib import Path

from land_git import (
    BODY,
    DEFAULT,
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

def restack_b(work: Path) -> None:
    """feat/b rebased off the merged feat/a, as an earlier update-pr run leaves it."""
    git(work, "switch", "feat/b")
    git(work, "rebase", "--onto", f"origin/{DEFAULT}", "origin/feat/a", "feat/b")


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
