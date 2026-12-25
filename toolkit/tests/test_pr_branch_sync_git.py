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
    PAIR_LINE,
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


# update-pr recognising its own rebase of an open PR's branch


@pytest.fixture(scope="module")
def published_template(behind_template, tmp_path_factory):
    """feat/a holds two commits that are on the remote, and the default branch has moved."""
    root = tmp_path_factory.mktemp("published")
    repo = copy_of(behind_template, root)
    commit_file(repo, "second.txt", "second\n", "feat: second")
    git(repo, "push", "origin", "feat/a")
    return root


@pytest.fixture
def published(published_template, tmp_path):
    return copy_of(published_template, tmp_path)


def rebase_onto_default(repo: Path) -> None:
    git(repo, "rebase", "--onto", UPSTREAM, old_base_of(repo), "feat/a")


def stood_at(repo: Path, tip: str) -> bool:
    return tip in git(repo, "reflog", "show", "--format=%H", "feat/a").splitlines()


def lacks_a_remote_commit(repo: Path, old_head: str) -> bool:
    remote_base = git(repo, "merge-base", UPSTREAM, old_head)
    local_base = git(repo, "merge-base", UPSTREAM, "HEAD")
    output = git(repo, "range-diff", f"{remote_base}..{old_head}", f"{local_base}..HEAD")
    return any(m.group(2) == "<" for m in map(PAIR_LINE.match, output.splitlines()) if m)


def push_from_elsewhere(repo: Path) -> str:
    """A commit on the remote's feat/a that the local branch never held."""
    git(repo, "switch", "--detach", "origin/feat/a")
    commit_file(repo, "theirs.txt", "theirs\n", "feat: theirs")
    git(repo, "push", "origin", "HEAD:refs/heads/feat/a")
    theirs = git(repo, "rev-parse", "HEAD")
    git(repo, "switch", "feat/a")
    return theirs


def remote_tip(repo: Path) -> str:
    return git(repo, "ls-remote", "--heads", "origin", "feat/a").split()[0]


def lease_push(old_head: str) -> list[str]:
    return ["push", f"--force-with-lease=feat/a:{old_head}", "origin", "feat/a"]


def test_an_own_rebase_is_recognised_and_the_lease_push_is_accepted(published):
    old_head = git(published, "rev-parse", "origin/feat/a")

    rebase_onto_default(published)

    assert stood_at(published, old_head)
    assert not lacks_a_remote_commit(published, old_head)
    git(published, *lease_push(old_head))
    assert remote_tip(published) == git(published, "rev-parse", "HEAD")


def test_a_commit_that_someone_else_pushed_is_not_recognised(published):
    theirs = push_from_elsewhere(published)

    rebase_onto_default(published)

    assert not stood_at(published, theirs)
    assert lacks_a_remote_commit(published, theirs)


def test_a_commit_dropped_by_a_reset_is_not_recognised(published):
    old_head = git(published, "rev-parse", "origin/feat/a")

    git(published, "reset", "--hard", "HEAD~1")

    assert stood_at(published, old_head)
    assert lacks_a_remote_commit(published, old_head)


def test_the_lease_push_is_refused_when_the_remote_moved(published):
    old_head = git(published, "rev-parse", "origin/feat/a")
    rebase_onto_default(published)
    theirs = push_from_elsewhere(published)

    assert git_fails(published, *lease_push(old_head))

    assert remote_tip(published) == theirs


# matching a recorded commit to its copy after a rebase


def copy_of_record(repo: Path, commit: str) -> str | None:
    """The one commit of the branch with the record's author line, when the commits up to it are unchanged."""
    record = git(repo, "log", "-1", "--format=%ae|%at|%s", commit)
    lines = git(repo, "log", "--format=%H|%ae|%at|%s", f"{UPSTREAM}..HEAD").splitlines()
    matches = [line.split("|", 1)[0] for line in lines if line.split("|", 1)[1] == record]
    if len(matches) != 1:
        return None
    copy = matches[0]
    count = int(git(repo, "rev-list", "--count", f"{UPSTREAM}..{copy}"))
    output = git(repo, "range-diff", f"{commit}~{count}..{commit}", f"{copy}~{count}..{copy}")
    statuses = [m.group(2) for m in map(PAIR_LINE.match, output.splitlines()) if m]
    return copy if statuses == ["="] * count else None


def test_a_record_is_matched_to_its_copy_after_a_rebase(behind):
    record = head_of(behind, "feat/a")
    commit_file(behind, "notes.txt", "later\n", "docs: notes")

    rebase_onto_default(behind)

    assert not is_ancestor(behind, record, "HEAD")
    assert copy_of_record(behind, record) == git(behind, "rev-parse", "HEAD~1")


def test_an_amended_commit_is_not_a_copy(behind):
    record = head_of(behind, "feat/a")

    (behind / "feat-a.txt").write_text("other code\n", encoding="utf-8")
    git(behind, "commit", "-a", "--amend", "--no-edit")

    assert copy_of_record(behind, record) is None


def test_two_commits_with_the_same_author_line_give_no_copy(behind):
    record = head_of(behind, "feat/a")
    rebase_onto_default(behind)

    git(behind, "commit", "--allow-empty", "-C", record)

    assert copy_of_record(behind, record) is None


def test_a_record_above_a_squash_merged_lower_branch_is_matched(merged):
    head_a = head_of(merged, "feat/a")
    record = head_of(merged, "feat/b")
    git(merged, "switch", "feat/b")

    git(merged, "rebase", "--onto", UPSTREAM, head_a, "feat/b")

    assert copy_of_record(merged, record) == git(merged, "rev-parse", "HEAD")
