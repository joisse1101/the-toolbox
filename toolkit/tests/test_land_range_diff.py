"""Runs real git on temporary local repos to show what land's range-diff check and old-base rules see.

Everything lives under pytest's tmp_path: a bare remote, a stack of three commits and a squash merge
of the base commit on the remote's default branch. No test touches a network or a real host.
"""

import re
import subprocess
from pathlib import Path
from typing import NamedTuple

import pytest

DEFAULT = "main"
# Ten lines, so an edit of one line still looks like the same commit to range-diff.
BODY = "".join(f"line {i}\n" for i in range(10))
PAIR_LINE =re.compile(r"^\s*(\d+|-):\s+\S+\s+([=!<>])\s+(\d+|-):\s+\S+")


def git(cwd: Path, *args: str) -> str:
    result = subprocess.run(
        ["git", *args], cwd=cwd, check=True, capture_output=True, text=True
    )
    return result.stdout.strip()


def commit_file(repo: Path, name: str, content: str, message: str) -> str:
    (repo / name).write_text(content, encoding="utf-8")
    git(repo, "add", name)
    git(repo, "commit", "-m", message)
    return git(repo, "rev-parse", "HEAD")


def pair_statuses(range_diff_output: str) -> list[str]:
    statuses = []
    for line in range_diff_output.splitlines():
        match = PAIR_LINE.match(line)
        if match:
            statuses.append(match.group(2))
    return statuses


def clone(remote: Path, path: Path) -> Path:
    git(path.parent, "clone", str(remote), str(path))
    git(path, "config", "user.name", "alice")
    git(path, "config", "user.email", "alice@example.com")
    git(path, "config", "commit.gpgsign", "false")
    return path


@pytest.fixture
def stack(tmp_path):
    """A remote with a published three-commit stack, one branch per commit."""
    remote = tmp_path / "remote.git"
    git(tmp_path, "init", "--bare", "-b", DEFAULT, str(remote))
    work = tmp_path / "work"
    work.mkdir()
    git(work, "init", "-b", DEFAULT)
    git(work, "config", "user.name", "alice")
    git(work, "config", "user.email", "alice@example.com")
    git(work, "config", "commit.gpgsign", "false")
    git(work, "remote", "add", "origin", str(remote))
    commit_file(work, "readme.txt", "start\n", "chore: start")
    git(work, "push", "origin", DEFAULT)

    git(work, "switch", "-c", "feat/a")
    commit_file(work, "a.txt", "a\n", "feat: a")
    git(work, "push", "origin", "feat/a")
    git(work, "switch", "-c", "feat/b")
    commit_file(work, "b.txt", BODY, "feat: b")
    git(work, "push", "origin", "feat/b")
    git(work, "switch", "-c", "feat/c")
    commit_file(work, "c.txt", "c\n", "feat: c")
    git(work, "push", "origin", "feat/c")

    # Squash-merge feat/a on the remote: new commit, so feat/a is never its ancestor.
    git(work, "switch", DEFAULT)
    git(work, "merge", "--squash", "feat/a")
    git(work, "commit", "-m", "feat: a (#1)")
    git(work, "push", "origin", DEFAULT)
    git(work, "fetch", "origin")
    return {"work": work, "remote": remote, "tmp": tmp_path}


# old base: the rules of the `## Old base` section of land.md and update-pr.md


class Landing(NamedTuple):
    last_head: str
    merge_commit: str


def author_lines(work: Path, head: str) -> list[tuple[str, str]]:
    """(sha, "email|author date|subject") of each commit not on the default branch, tip first."""
    log = git(work, "log", "--format=%H|%ae|%at|%s", f"origin/{DEFAULT}..{head}")
    return [tuple(line.split("|", 1)) for line in log.splitlines()]


def shared_commit(work: Path, branch: str, landing: Landing) -> str | None:
    result = subprocess.run(
        ["git", "merge-base", landing.last_head, branch], cwd=work, capture_output=True, text=True
    )
    shared = result.stdout.strip()
    if not shared or is_ancestor(work, shared, f"origin/{DEFAULT}"):
        return None
    return shared


def same_author_line(work: Path, branch: str, landing: Landing) -> str | None:
    merged = {line for _, line in author_lines(work, landing.last_head)}
    return next((sha for sha, line in author_lines(work, branch) if line in merged), None)


def find_old_base(work: Path, branch: str, landings: list[Landing]) -> str | None:
    """The result nearest the tip of both rules, over the landings the branch does not already hold."""
    candidates = {
        rule(work, branch, landing)
        for landing in landings
        if not is_ancestor(work, landing.merge_commit, branch)
        for rule in (shared_commit, same_author_line)
    }
    newest_first = git(work, "rev-list", f"origin/{DEFAULT}..{branch}").splitlines()
    return next((sha for sha in newest_first if sha in candidates), None)


def untraced_commits(work: Path, old_base: str, landings: list[Landing]) -> list[str]:
    merged = {line for landing in landings for _, line in author_lines(work, landing.last_head)}
    return [
        sha
        for sha, line in author_lines(work, old_base)
        if line not in merged and not any(is_ancestor(work, sha, landing.last_head) for landing in landings)
    ]


def landing_of_a(work: Path) -> Landing:
    return Landing(git(work, "rev-parse", "origin/feat/a"), git(work, "rev-parse", f"origin/{DEFAULT}"))


def restack_b(work: Path) -> None:
    git(work, "switch", "feat/b")
    git(work, "rebase", "--onto", f"origin/{DEFAULT}", "origin/feat/a", "feat/b")


def squash_merge(work: Path, branch: str, subject: str) -> Landing:
    last_head = git(work, "rev-parse", branch)
    git(work, "switch", DEFAULT)
    git(work, "merge", "--squash", branch)
    git(work, "commit", "-m", subject)
    git(work, "push", "origin", DEFAULT)
    return Landing(last_head, git(work, "rev-parse", "HEAD"))


def is_ancestor(work: Path, ancestor: str, descendant: str) -> bool:
    return subprocess.run(
        ["git", "merge-base", "--is-ancestor", ancestor, descendant], cwd=work
    ).returncode == 0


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
    (work / "b.txt").write_text(BODY.replace("line 9", "line 9 edited"), encoding="utf-8")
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
    (work / "b.txt").write_text(BODY.replace("line 9", "line 9 edited"), encoding="utf-8")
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
    (work / "b.txt").write_text(BODY.replace("line 9", "line 9 edited"), encoding="utf-8")
    git(work, "add", "b.txt")
    git(work, "commit", "--amend", "--no-edit")
    landing = squash_merge(work, "feat/b", "feat: b (#2)")

    old_base = find_old_base(work, "feat/c", [landing])

    assert old_base == git(work, "rev-parse", "origin/feat/b")


def test_a_base_amended_without_a_restack_gives_its_old_commit_not_the_lower_one(stack):
    work = stack["work"]
    git(work, "switch", "feat/b")
    (work / "b.txt").write_text(BODY.replace("line 9", "line 9 edited"), encoding="utf-8")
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
