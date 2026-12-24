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


def restack(work: Path):
    """Land's restack of feat/b and feat/c. Returns the old and new heads of both."""
    old_a = git(work, "rev-parse", "origin/feat/a")
    old_b = git(work, "rev-parse", "origin/feat/b")
    old_c = git(work, "rev-parse", "origin/feat/c")
    git(work, "switch", "feat/b")
    git(work, "rebase", "--onto", f"origin/{DEFAULT}", old_a, "feat/b")
    new_b = git(work, "rev-parse", "HEAD")
    git(work, "rebase", "--onto", new_b, old_b, "feat/c")
    new_c = git(work, "rev-parse", "HEAD")
    return old_a, old_b, old_c, new_b, new_c


def test_untouched_restack_marks_every_pair_equal(stack):
    work = stack["work"]
    old_a, old_b, old_c, new_b, new_c = restack(work)

    lowest = git(work, "range-diff", f"{old_a}..{old_b}", f"origin/{DEFAULT}..{new_b}")
    above = git(work, "range-diff", f"{old_b}..{old_c}", f"{new_b}..{new_c}")

    assert pair_statuses(lowest) == ["="]
    assert pair_statuses(above) == ["="]


def test_the_restack_drops_the_merged_commit_from_the_stack(stack):
    work = stack["work"]
    restack(work)

    log = git(work, "log", "--format=%s", f"origin/{DEFAULT}..feat/c").splitlines()

    assert log == ["feat: c", "feat: b"]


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
    old_a, old_b, _, new_b, _ = restack(work)

    git(work, "push", f"--force-with-lease=feat/b:{old_b}", "origin", f"{new_b}:refs/heads/feat/b")
    assert git(stack["remote"], "rev-parse", "feat/b") == new_b

    # another clone moves the remote branch, so the next lease on the stale head must fail
    other = clone(stack["remote"], tmp / "other")
    git(other, "switch", "feat/b")
    commit_file(other, "other.txt", "other\n", "feat: from another place")
    git(other, "push", "origin", "feat/b")

    result = subprocess.run(
        ["git", "push", f"--force-with-lease=feat/b:{new_b}", "origin", f"{new_b}:refs/heads/feat/b"],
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

def is_ancestor(work: Path, ancestor: str, descendant: str) -> bool:
    return subprocess.run(
        ["git", "merge-base", "--is-ancestor", ancestor, descendant], cwd=work
    ).returncode == 0


def is_unchanged(statuses: list[str], expected_pairs: int) -> bool:
    """Land's rule: every pair is `=`, as many pairs as old commits, and at least one."""
    return expected_pairs >= 1 and len(statuses) == expected_pairs and set(statuses) == {"="}


def push_with_lease(work: Path, branch: str, old_head: str, new_head: str) -> None:
    git(work, "push", f"--force-with-lease={branch}:{old_head}", "origin", f"{new_head}:refs/heads/{branch}")


def test_a_waiting_lower_branch_puts_every_unpublished_branch_back_to_its_old_head(stack):
    work = stack["work"]
    old_a, old_b, old_c, new_b, new_c = restack(work)
    # the lower restack was edited, so it is changed and must wait for the word
    git(work, "switch", "feat/b")
    (work / "b.txt").write_text(BODY.replace("line 9", "line 9 edited"), encoding="utf-8")
    git(work, "add", "b.txt")
    git(work, "commit", "--amend", "--no-edit")
    diff = git(work, "range-diff", f"{old_a}..{old_b}", f"origin/{DEFAULT}..feat/b")
    assert pair_statuses(diff) == ["!"]

    # land's stop: detach, then put each unpublished branch of the chain back
    git(work, "switch", "--detach")
    git(work, "branch", "-f", "feat/b", old_b)
    git(work, "branch", "-f", "feat/c", old_c)

    assert git(work, "rev-parse", "feat/b") == old_b == git(work, "rev-parse", "origin/feat/b")
    assert git(work, "rev-parse", "feat/c") == old_c == git(work, "rev-parse", "origin/feat/c")
    # the next run meets the same state, so the same pair is marked changed again
    assert is_ancestor(work, old_a, "feat/b")
    assert is_ancestor(work, old_a, "feat/c")


def test_a_branch_already_restacked_and_pushed_no_longer_holds_the_old_base(stack):
    work = stack["work"]
    old_a = git(work, "rev-parse", "origin/feat/a")
    old_b = git(work, "rev-parse", "origin/feat/b")
    assert is_ancestor(work, old_a, "feat/b")  # first run: the rebase is needed

    _, _, _, new_b, _ = restack(work)
    push_with_lease(work, "feat/b", old_b, new_b)  # the retarget call then fails, say
    git(work, "fetch", "origin")

    # second run: the ancestor check fails, so land skips the rebase and only retargets
    assert not is_ancestor(work, old_a, "feat/b")
    assert not is_ancestor(work, old_a, "origin/feat/b")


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

    _, old_b, _, new_b, _ = restack(work)
    lowest = pair_statuses(git(work, "range-diff", f"{old_a}..{old_b}", f"origin/{DEFAULT}..{new_b}"))
    assert is_unchanged(lowest, int(git(work, "rev-list", "--count", f"{old_a}..{old_b}")))


def test_a_second_run_on_a_landed_stack_finds_nothing_to_do(stack):
    work = stack["work"]
    old_a, old_b, old_c, new_b, new_c = restack(work)
    # first run marks both: each branch holds the merged request's last head commit
    assert is_ancestor(work, old_a, old_b) and is_ancestor(work, old_a, old_c)

    push_with_lease(work, "feat/b", old_b, new_b)
    push_with_lease(work, "feat/c", old_c, new_c)
    git(work, "fetch", "origin")

    # second run: neither branch holds it, and the lower branch is one commit on origin/main
    assert not is_ancestor(work, old_a, "origin/feat/b")
    assert not is_ancestor(work, old_a, "origin/feat/c")
    assert git(work, "rev-list", "--count", f"origin/{DEFAULT}..origin/feat/b") == "1"
    assert git(work, "rev-list", "--count", "origin/feat/b..origin/feat/c") == "1"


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
