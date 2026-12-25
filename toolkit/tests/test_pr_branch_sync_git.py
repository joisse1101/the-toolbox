"""Runs real git on temporary local repos to show what "Sync with the default branch" of write-pr and
update-pr decides: whether to rebase, what stops it and what the rebase keeps.

The helpers and the squash-merged shape come from test_write_pr_stack_git.py. Everything lives under
pytest's temporary folders, and no test touches a network or a real host. The host's lists of merged
and open requests are stood in for by the commit ids the test already knows.
"""

from pathlib import Path

import pytest

from test_write_pr_stack_git import (
    DEFAULT,
    base_template,
    branch_with_commit,
    commit_file,
    copy_of,
    git,
    git_fails,
    head_of,
    is_ancestor,
    merged,
    merged_template,
    work,
)

__all__ = ["base_template", "merged", "merged_template", "work"]  # fixtures taken from the stack tests

UPSTREAM = f"origin/{DEFAULT}"


def advance_default(repo: Path, name: str, content: str) -> None:
    git(repo, "switch", DEFAULT)
    commit_file(repo, name, content, f"feat: main changes {name}")
    git(repo, "push", "origin", DEFAULT)


@pytest.fixture(scope="module")
def behind_template(base_template, tmp_path_factory):
    """feat/a holds one commit and is checked out; the default branch then gained one."""
    root = tmp_path_factory.mktemp("behind")
    repo = copy_of(base_template, root)
    branch_with_commit(repo, "feat/a", DEFAULT)
    advance_default(repo, "other.txt", "other\n")
    git(repo, "switch", "feat/a")
    return root


@pytest.fixture
def behind(behind_template, tmp_path):
    return copy_of(behind_template, tmp_path)


def is_up_to_date(repo: Path) -> bool:
    return is_ancestor(repo, UPSTREAM, "HEAD")


def merge_commits(repo: Path) -> list[str]:
    return git(repo, "rev-list", "--merges", f"{UPSTREAM}..HEAD").splitlines()


def branches_on_top(repo: Path, branch: str) -> list[str]:
    """The other local branches that contain the tip and have commits of their own."""
    tip = git(repo, "rev-parse", "HEAD")
    containing = git(repo, "branch", "--contains", "HEAD", "--format=%(refname:short)").splitlines()
    return [other for other in containing if other != branch and git(repo, "rev-parse", other) != tip]


def tracked_edits(repo: Path) -> list[str]:
    return git(repo, "status", "--porcelain", "--untracked-files=no").splitlines()


def old_base_of(repo: Path, merged_heads: tuple[str, ...] = ()) -> str:
    """The merged head nearest the tip that only the branch holds, else the merge base."""
    held = [
        head
        for head in merged_heads
        if is_ancestor(repo, head, "HEAD") and not is_ancestor(repo, head, UPSTREAM)
    ]
    if not held:
        return git(repo, "merge-base", "HEAD", UPSTREAM)
    return max(held, key=lambda head: int(git(repo, "rev-list", "--count", f"{UPSTREAM}..{head}")))


def own_subjects(repo: Path) -> list[str]:
    return git(repo, "log", "--format=%s", f"{UPSTREAM}..HEAD").splitlines()


def test_a_branch_that_holds_the_default_tip_is_up_to_date(work):
    branch_with_commit(work, "feat/a", DEFAULT)

    assert is_up_to_date(work)


def test_a_branch_that_is_behind_is_rebased_and_the_remote_is_unchanged(behind):
    old_tip = head_of(behind, "feat/a")
    remote_before = git(behind, "ls-remote", "origin")
    assert not is_up_to_date(behind)

    git(behind, "rebase", "--onto", UPSTREAM, old_base_of(behind), "feat/a")

    assert is_up_to_date(behind)
    assert own_subjects(behind) == ["feat: feat-a"]
    assert git(behind, "rev-list", "--count", f"{old_tip}..{UPSTREAM}") == "1"
    assert git(behind, "ls-remote", "origin") == remote_before


def test_a_conflicting_rebase_is_undone_and_names_the_file_and_commit(behind):
    commit_file(behind, "other.txt", "from a\n", "feat: a also adds other.txt")
    old_tip = head_of(behind, "feat/a")

    assert git_fails(behind, "rebase", "--onto", UPSTREAM, old_base_of(behind), "feat/a")
    assert git(behind, "diff", "--name-only", "--diff-filter=U") == "other.txt"
    assert git(behind, "log", "-1", "--format=%s", "REBASE_HEAD") == "feat: a also adds other.txt"
    git(behind, "rebase", "--abort")

    assert git(behind, "rev-parse", "HEAD") == old_tip
    assert git(behind, "branch", "--show-current") == "feat/a"


def test_only_a_tracked_edit_counts_as_an_uncommitted_change(behind):
    (behind / "new.txt").write_text("untracked\n", encoding="utf-8")
    assert tracked_edits(behind) == []

    (behind / "readme.txt").write_text("edited\n", encoding="utf-8")

    assert [line.split()[-1] for line in tracked_edits(behind)] == ["readme.txt"]


def test_a_merge_commit_on_the_branch_is_found(behind):
    assert merge_commits(behind) == []

    git(behind, "merge", "--no-ff", UPSTREAM, "-m", "chore: merge main into a")
    advance_default(behind, "more.txt", "more\n")
    git(behind, "switch", "feat/a")

    assert not is_up_to_date(behind)
    assert len(merge_commits(behind)) == 1


def test_a_branch_on_top_counts_but_one_at_the_same_commit_does_not(behind):
    git(behind, "branch", "feat/copy", "feat/a")
    assert branches_on_top(behind, "feat/a") == []

    branch_with_commit(behind, "feat/b", "feat/a")
    git(behind, "switch", "feat/a")

    assert branches_on_top(behind, "feat/a") == ["feat/b"]


def test_a_squash_merged_lower_branch_is_not_replayed(merged):
    head_a = head_of(merged, "feat/a")
    git(merged, "switch", "feat/b")
    old_base = old_base_of(merged, (head_a,))
    assert old_base == head_a

    git(merged, "rebase", "--onto", UPSTREAM, old_base, "feat/b")

    assert own_subjects(merged) == ["feat: feat-b"]


def test_a_branch_whose_changes_the_default_already_holds_is_emptied_by_the_rebase(behind):
    advance_default(behind, "feat-a.txt", "feat-a\n")
    git(behind, "switch", "feat/a")

    git(behind, "rebase", "--onto", UPSTREAM, old_base_of(behind), "feat/a")

    assert git(behind, "rev-list", "--count", f"{UPSTREAM}..HEAD") == "0"
