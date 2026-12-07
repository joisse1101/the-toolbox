"""Runs real git on temporary local repos to show what land's range-diff check sees.

Everything lives under pytest's tmp_path: a bare remote, a stack of three commits and a squash merge
of the base commit on the remote's default branch. No test touches a network or a real host.
"""

import re
import subprocess
from pathlib import Path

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
