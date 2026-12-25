"""Runs real git on temporary local repos to show what write-pr's stack mode finds.

Everything lives under pytest's temporary folders: a bare remote and local branches in the shapes of a
chain, a fork, an independent branch and two branches at one commit, and the moving of a branch after its
base was squash-merged. No test touches a network or a real host.

Starting a git process is slow on some machines, so the shared starting states are built once per module
and each test gets its own copy.
"""

import os
import re
import shutil
import subprocess
from pathlib import Path

import pytest

DEFAULT = "main"
PAIR_LINE = re.compile(r"^\s*(\d+|-):\s+\S+\s+([=!<>])\s+(\d+|-):\s+\S+")
GIT_ENV = {
    **os.environ,
    "GIT_AUTHOR_NAME": "alice",
    "GIT_AUTHOR_EMAIL": "alice@example.com",
    "GIT_COMMITTER_NAME": "alice",
    "GIT_COMMITTER_EMAIL": "alice@example.com",
    "GIT_CONFIG_COUNT": "1",
    "GIT_CONFIG_KEY_0": "commit.gpgsign",
    "GIT_CONFIG_VALUE_0": "false",
}


def git(cwd: Path, *args: str) -> str:
    result = subprocess.run(
        ["git", *args], cwd=cwd, env=GIT_ENV, check=True, capture_output=True, text=True
    )
    return result.stdout.strip()


def git_fails(cwd: Path, *args: str) -> bool:
    return subprocess.run(["git", *args], cwd=cwd, env=GIT_ENV, capture_output=True).returncode != 0


def head_of(repo: Path, branch: str) -> str:
    """A new branch's tip, read from its ref file so that setup starts no extra git process."""
    return (repo / ".git" / "refs" / "heads" / branch).read_text(encoding="utf-8").strip()


def commit_file(repo: Path, name: str, content: str, message: str) -> None:
    (repo / name).write_text(content, encoding="utf-8")
    git(repo, "add", name)
    git(repo, "commit", "-m", message)


def branch_with_commit(repo: Path, branch: str, start: str) -> None:
    git(repo, "switch", "-c", branch, start)
    name = branch.replace("/", "-")
    commit_file(repo, f"{name}.txt", f"{name}\n", f"feat: {name}")


def squash_merge(repo: Path, branch: str) -> None:
    """Squash-merges the branch into the remote's default branch. The push also updates origin/<default>."""
    git(repo, "push", "origin", branch)
    git(repo, "switch", DEFAULT)
    git(repo, "merge", "--squash", branch)
    git(repo, "commit", "-m", "feat: squashed (#1)")
    git(repo, "push", "origin", DEFAULT)


def copy_of(template: Path, target: Path) -> Path:
    """Copies remote.git and work together, so the relative remote URL points at the copied remote."""
    shutil.copytree(template, target, dirs_exist_ok=True)
    return target / "work"


@pytest.fixture(scope="module")
def base_template(tmp_path_factory):
    """A clone of a remote whose default branch holds one commit."""
    root = tmp_path_factory.mktemp("base")
    git(root, "init", "--bare", "-b", DEFAULT, "remote.git")
    repo = root / "work"
    git(root, "init", "-b", DEFAULT, "work")
    git(repo, "remote", "add", "origin", "../remote.git")
    commit_file(repo, "readme.txt", "start\n", "chore: start")
    git(repo, "push", "origin", DEFAULT)
    return root


@pytest.fixture(scope="module")
def merged_template(base_template, tmp_path_factory):
    """feat/b on feat/a, after feat/a was squash-merged. The default branch is checked out."""
    root = tmp_path_factory.mktemp("merged")
    repo = copy_of(base_template, root)
    branch_with_commit(repo, "feat/a", DEFAULT)
    branch_with_commit(repo, "feat/b", "feat/a")
    squash_merge(repo, "feat/a")
    return root


@pytest.fixture
def work(base_template, tmp_path):
    return copy_of(base_template, tmp_path)


@pytest.fixture
def merged(merged_template, tmp_path):
    return copy_of(merged_template, tmp_path)


def is_ancestor(repo: Path, ancestor: str, descendant: str) -> bool:
    return not git_fails(repo, "merge-base", "--is-ancestor", ancestor, descendant)


def unmerged_branches(repo: Path, merged_heads: tuple[str, ...] = ()) -> list[str]:
    """The section's rule: not in origin/<base> and not the last head of a merged request."""
    candidates = git(repo, "for-each-ref", "--format=%(refname:short)", "refs/heads").splitlines()
    return [
        branch
        for branch in candidates
        if branch != DEFAULT
        and not is_ancestor(repo, branch, f"origin/{DEFAULT}")
        # with no merged request there is no head to compare with
        and not (merged_heads and git(repo, "rev-parse", branch) in merged_heads)
    ]


def base_of(repo: Path, branch: str, unmerged: list[str]) -> str:
    """The contained unmerged branch furthest ahead of the default branch, else the default."""
    below = [other for other in unmerged if other != branch and is_ancestor(repo, other, branch)]
    if not below:
        return DEFAULT
    return max(below, key=lambda other: int(git(repo, "rev-list", "--count", f"origin/{DEFAULT}..{other}")))


def unorderable(repo: Path, branch: str, unmerged: list[str]) -> list[str]:
    """The other unmerged branches at the same commit, which stop the command."""
    tip = git(repo, "rev-parse", branch)
    return [other for other in unmerged if other != branch and git(repo, "rev-parse", other) == tip]


def test_each_branch_of_a_chain_is_based_on_the_one_below(work):
    # the names sort against the order of the chain, so name order cannot pass for the rule
    branch_with_commit(work, "feat/z", DEFAULT)
    branch_with_commit(work, "feat/m", "feat/z")
    branch_with_commit(work, "feat/a", "feat/m")
    unmerged = unmerged_branches(work)

    assert base_of(work, "feat/z", unmerged) == DEFAULT
    assert base_of(work, "feat/m", unmerged) == "feat/z"
    assert base_of(work, "feat/a", unmerged) == "feat/m"


def test_both_sides_of_a_fork_are_based_on_the_shared_branch(work):
    branch_with_commit(work, "feat/a", DEFAULT)
    branch_with_commit(work, "feat/b", "feat/a")
    branch_with_commit(work, "feat/c", "feat/a")
    unmerged = unmerged_branches(work)

    assert base_of(work, "feat/b", unmerged) == "feat/a"
    assert base_of(work, "feat/c", unmerged) == "feat/a"


def test_an_independent_branch_is_based_on_the_default_branch(work):
    branch_with_commit(work, "feat/a", DEFAULT)
    branch_with_commit(work, "feat/x", DEFAULT)
    unmerged = unmerged_branches(work)

    assert base_of(work, "feat/x", unmerged) == DEFAULT
    assert base_of(work, "feat/a", unmerged) == DEFAULT


def test_two_branches_at_one_commit_cannot_be_ordered(work):
    branch_with_commit(work, "feat/a", DEFAULT)
    git(work, "branch", "feat/copy", "feat/a")
    unmerged = unmerged_branches(work)

    assert unorderable(work, "feat/a", unmerged) == ["feat/copy"]
    # each would be the other's base, so the command names both and stops
    assert base_of(work, "feat/a", unmerged) == "feat/copy"
    assert base_of(work, "feat/copy", unmerged) == "feat/a"


def test_a_branch_already_in_the_default_branch_is_not_a_base(work):
    git(work, "branch", "feat/empty", f"origin/{DEFAULT}")
    branch_with_commit(work, "feat/a", DEFAULT)
    unmerged = unmerged_branches(work)

    assert "feat/empty" not in unmerged
    assert base_of(work, "feat/a", unmerged) == DEFAULT


def test_the_last_head_of_a_squash_merged_request_is_not_a_base(merged):
    head_a = head_of(merged, "feat/a")

    # git alone still sees feat/a as unmerged, so the host's merged list is what drops it
    assert not is_ancestor(merged, "feat/a", f"origin/{DEFAULT}")
    assert base_of(merged, "feat/b", unmerged_branches(merged)) == "feat/a"
    assert base_of(merged, "feat/b", unmerged_branches(merged, (head_a,))) == DEFAULT


# moving an unpublished branch after its base was squash-merged


def is_marked(repo: Path, branch: str, merged_head: str) -> bool:
    return is_ancestor(repo, merged_head, branch) and not is_ancestor(repo, merged_head, f"origin/{DEFAULT}")


def was_never_pushed(repo: Path, branch: str, old_base: str) -> bool:
    oldest = git(repo, "rev-list", "--reverse", f"{old_base}..{branch}").splitlines()[0]
    return (
        git(repo, "ls-remote", "--heads", "origin", branch) == ""
        and git(repo, "branch", "-r", "--contains", oldest) == ""
    )


def is_unchanged(repo: Path, old_range: str, new_range: str) -> bool:
    output = git(repo, "range-diff", old_range, new_range)
    statuses = [m.group(2) for m in map(PAIR_LINE.match, output.splitlines()) if m]
    count = int(git(repo, "rev-list", "--count", old_range))
    return count >= 1 and len(statuses) == count and set(statuses) == {"="}


def other_worktrees(repo: Path) -> dict[str, list[str]]:
    """For each branch, the other worktrees that hold it, from `git worktree list --porcelain`."""
    here = repo.resolve()
    found: dict[str, list[str]] = {}
    for block in git(repo, "worktree", "list", "--porcelain").split("\n\n"):
        lines = block.splitlines()
        path = Path(lines[0].removeprefix("worktree "))
        if path == here:
            continue
        for line in lines:
            if line.startswith("branch refs/heads/"):
                found.setdefault(line.removeprefix("branch refs/heads/"), []).append(path.name)
    return found


def test_a_never_pushed_branch_is_moved_onto_the_default_branch_after_its_base_was_merged(merged):
    old_base = head_of(merged, "feat/a")
    old_tip = head_of(merged, "feat/b")

    assert is_marked(merged, "feat/b", old_base)
    assert was_never_pushed(merged, "feat/b", old_base)
    git(merged, "rebase", "--onto", f"origin/{DEFAULT}", old_base, "feat/b")

    assert is_unchanged(merged, f"{old_base}..{old_tip}", f"origin/{DEFAULT}..feat/b")
    assert git(merged, "log", "--format=%s", f"origin/{DEFAULT}..feat/b").splitlines() == ["feat: feat-b"]


def test_a_branch_above_a_moved_one_moves_onto_its_new_tip(merged):
    branch_with_commit(merged, "feat/c", "feat/b")
    old_base = head_of(merged, "feat/a")
    old_b = head_of(merged, "feat/b")
    old_c = head_of(merged, "feat/c")

    git(merged, "rebase", "--onto", f"origin/{DEFAULT}", old_base, "feat/b")
    new_b = git(merged, "rev-parse", "feat/b")
    git(merged, "rebase", "--onto", new_b, old_b, "feat/c")

    assert is_unchanged(merged, f"{old_b}..{old_c}", f"{new_b}..feat/c")
    assert base_of(merged, "feat/c", unmerged_branches(merged, (old_base,))) == "feat/b"


def test_a_conflicting_move_leaves_the_branch_at_its_old_tip(merged):
    git(merged, "switch", "feat/b")
    commit_file(merged, "readme.txt", "from b\n", "feat: b")
    old_tip = head_of(merged, "feat/b")
    old_base = head_of(merged, "feat/a")
    git(merged, "switch", DEFAULT)
    commit_file(merged, "readme.txt", "from main\n", "feat: main moved on")
    git(merged, "push", "origin", DEFAULT)

    assert git_fails(merged, "rebase", "--onto", f"origin/{DEFAULT}", old_base, "feat/b")
    git(merged, "rebase", "--abort")
    git(merged, "switch", "--detach")
    git(merged, "branch", "-f", "feat/b", old_tip)

    assert git(merged, "rev-parse", "feat/b") == old_tip
    assert git(merged, "ls-remote", "--heads", "origin", "feat/b") == ""


def test_a_pushed_branch_is_not_one_the_command_may_move(merged):
    git(merged, "push", "origin", "feat/b")
    old_base = head_of(merged, "feat/a")

    assert is_marked(merged, "feat/b", old_base)
    assert not was_never_pushed(merged, "feat/b", old_base)


def test_commits_pushed_under_another_name_count_as_pushed(merged):
    git(merged, "push", "origin", "feat/b:feat/other-name")
    old_base = head_of(merged, "feat/a")

    assert git(merged, "ls-remote", "--heads", "origin", "feat/b") == ""
    assert not was_never_pushed(merged, "feat/b", old_base)


def test_a_branch_checked_out_in_another_worktree_is_found_and_git_refuses_to_move_it(merged, tmp_path):
    old_base = head_of(merged, "feat/a")
    git(merged, "worktree", "add", str(tmp_path / "second"), "feat/b")
    held = other_worktrees(merged)

    assert held.get("feat/b", []) == ["second"]
    assert held.get(DEFAULT, []) == []
    assert git_fails(merged, "rebase", "--onto", f"origin/{DEFAULT}", old_base, "feat/b")


def test_a_base_merged_with_a_merge_commit_marks_no_branch(work):
    branch_with_commit(work, "feat/a", DEFAULT)
    old_base = head_of(work, "feat/a")
    git(work, "switch", DEFAULT)
    git(work, "merge", "--no-ff", "feat/a", "-m", "feat: a (#1)")
    git(work, "push", "origin", DEFAULT)
    branch_with_commit(work, "feat/x", DEFAULT)

    assert is_ancestor(work, old_base, "feat/x")
    assert not is_marked(work, "feat/x", old_base)


# moving a stack that is behind the default branch


def pair_statuses(repo: Path, old_range: str, new_range: str) -> list[str]:
    output = git(repo, "range-diff", old_range, new_range)
    return [m.group(2) for m in map(PAIR_LINE.match, output.splitlines()) if m]


def is_kept(repo: Path, old_range: str, new_range: str) -> bool:
    """Every old commit pairs with one new commit, changed or not."""
    statuses = pair_statuses(repo, old_range, new_range)
    count = int(git(repo, "rev-list", "--count", old_range))
    return count >= 1 and len(statuses) == count and set(statuses) <= {"=", "!"}


def advance_default(repo: Path, name: str, content: str) -> None:
    git(repo, "switch", DEFAULT)
    commit_file(repo, name, content, f"feat: main changes {name}")
    git(repo, "push", "origin", DEFAULT)


@pytest.fixture(scope="module")
def behind_stack_template(base_template, tmp_path_factory):
    """feat/b on feat/a, neither pushed, after the default branch gained a commit."""
    root = tmp_path_factory.mktemp("behind-stack")
    repo = copy_of(base_template, root)
    branch_with_commit(repo, "feat/a", DEFAULT)
    branch_with_commit(repo, "feat/b", "feat/a")
    advance_default(repo, "other.txt", "other\n")
    return root


@pytest.fixture
def behind_stack(behind_stack_template, tmp_path):
    return copy_of(behind_stack_template, tmp_path)


def move_lowest(repo: Path, branch: str) -> tuple[str, str]:
    """The old and new tip of a branch moved from its merge base onto the default branch."""
    old_base = git(repo, "merge-base", branch, f"origin/{DEFAULT}")
    old_tip = head_of(repo, branch)
    git(repo, "rebase", "--onto", f"origin/{DEFAULT}", old_base, branch)
    assert is_kept(repo, f"{old_base}..{old_tip}", f"origin/{DEFAULT}..{branch}")
    return old_tip, head_of(repo, branch)


def test_a_stack_behind_the_default_branch_is_moved_lowest_first(behind_stack):
    old_b = head_of(behind_stack, "feat/b")
    remote_before = git(behind_stack, "ls-remote", "origin")
    assert not is_ancestor(behind_stack, f"origin/{DEFAULT}", "feat/a")

    old_a, new_a = move_lowest(behind_stack, "feat/a")
    git(behind_stack, "rebase", "--onto", new_a, old_a, "feat/b")

    assert is_kept(behind_stack, f"{old_a}..{old_b}", f"{new_a}..feat/b")
    assert is_ancestor(behind_stack, new_a, "feat/b")
    assert is_ancestor(behind_stack, f"origin/{DEFAULT}", "feat/a")
    assert git(behind_stack, "ls-remote", "origin") == remote_before


def test_a_conflict_in_the_upper_branch_leaves_the_lower_one_moved(behind_stack):
    git(behind_stack, "switch", "feat/b")
    commit_file(behind_stack, "other.txt", "from b\n", "feat: b adds other.txt")
    old_b = head_of(behind_stack, "feat/b")
    old_a, new_a = move_lowest(behind_stack, "feat/a")

    assert git_fails(behind_stack, "rebase", "--onto", new_a, old_a, "feat/b")
    git(behind_stack, "rebase", "--abort")
    git(behind_stack, "switch", "--detach")
    git(behind_stack, "branch", "-f", "feat/b", old_b)

    assert head_of(behind_stack, "feat/b") == old_b
    assert head_of(behind_stack, "feat/a") == new_a


def test_a_pair_whose_neighbouring_lines_changed_is_marked_and_stays_moved(work):
    lines = [f"line {number}" for number in range(1, 9)]
    advance_default(work, "app.txt", "\n".join(lines) + "\n")
    git(work, "switch", "-c", "feat/a")
    commit_file(work, "app.txt", "\n".join([*lines[:4], "from a", *lines[5:]]) + "\n", "feat: a")
    advance_default(work, "app.txt", "\n".join([*lines[:2], "from main", *lines[3:]]) + "\n")
    old_tip = head_of(work, "feat/a")
    old_base = git(work, "merge-base", "feat/a", f"origin/{DEFAULT}")

    git(work, "rebase", "--onto", f"origin/{DEFAULT}", old_base, "feat/a")

    ranges = (f"{old_base}..{old_tip}", f"origin/{DEFAULT}..feat/a")
    assert pair_statuses(work, *ranges) == ["!"]
    assert is_kept(work, *ranges)
    assert not is_unchanged(work, *ranges)
