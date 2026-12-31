"""Runs real git on temporary local repos to prove land's merge update.

The helpers below follow openspec/changes/land-merge-update/design.md: find the start, merge with
`git merge-tree`, commit with `git commit-tree`, compare own changes with `git patch-id --verbatim`
and push plainly. Everything lives under pytest's temporary folders and touches no real remote.
"""

import subprocess
from pathlib import Path
from typing import NamedTuple

import pytest

from land_git import (
    BODY,
    DEFAULT,
    Landing,
    clone,
    commit_file,
    copy_repos,
    find_old_base,
    git,
    is_ancestor,
    landing_of_a,
    new_repos,
    squash_merge,
    stack,  # noqa: F401 - the fixture
    template,
    untraced_commits,
    write_file,
)

DEFAULT_REF = f"origin/{DEFAULT}"


class Update(NamedTuple):
    start: str | None  # None: no start could be built, so the request stops as a conflict
    old_head: str
    new_head: str | None  # None: a conflict, and nothing to publish


class Tree(NamedTuple):
    oid: str
    conflicted: list[str]  # empty for a clean merge


def run(work: Path, *args: str) -> subprocess.CompletedProcess:
    """A git call whose failure the caller reads instead of raising."""
    return subprocess.run(["git", *args], cwd=work, capture_output=True, text=True)


def merge_tree(work: Path, *args: str) -> Tree:
    result = run(work, "merge-tree", "--write-tree", "--name-only", *args)
    if result.returncode not in (0, 1):
        result.check_returncode()
    oid, *rest = result.stdout.splitlines()
    # on a conflict the file names follow the tree, up to the blank line before the messages
    conflicted = rest[: rest.index("")] if result.returncode == 1 else []
    return Tree(oid, conflicted)


def find_start(work: Path, old_base: str, old_head: str, last_head: str) -> str | None:
    fork = git(work, "merge-base", old_head, DEFAULT_REF)
    if is_ancestor(work, fork, old_base):
        return old_base
    tree = merge_tree(work, old_base, fork)
    if not tree.conflicted:
        return git(work, "commit-tree", tree.oid, "-p", old_base, "-p", fork, "-m", "start")
    return start_from_merged_request(work, old_base, fork, old_head, last_head, tree)


def start_from_merged_request(
    work: Path, old_base: str, fork: str, old_head: str, last_head: str, conflict: Tree
) -> str | None:
    """The merged request's own merge of the default branch, when both checks of the design pass."""
    candidates = git(
        work, "rev-list", "--topo-order", "--reverse", "--ancestry-path", f"{old_base}..{last_head}"
    ).splitlines()
    commit = next((sha for sha in candidates if is_ancestor(work, fork, sha)), None)
    if commit is None:
        return None
    edited = git(work, "diff", "--name-only", conflict.oid, commit).splitlines()
    if not set(edited) <= set(conflict.conflicted):
        return None
    same = run(work, "diff", "--quiet", commit, old_head, "--", *conflict.conflicted)
    if same.returncode == 1:
        return None
    same.check_returncode()
    return commit


def merge_update(work: Path, branch: str, old_base: str, landing: Landing) -> Update:
    old_head = git(work, "rev-parse", f"origin/{branch}")
    start = find_start(work, old_base, old_head, landing.last_head)
    if start is None:
        return Update(None, old_head, None)
    tree = merge_tree(work, f"--merge-base={start}", old_head, DEFAULT_REF)
    if tree.conflicted:
        return Update(start, old_head, None)
    message = f"Merge branch '{DEFAULT}' into {branch}"
    new_head = git(work, "commit-tree", tree.oid, "-p", old_head, "-p", DEFAULT_REF, "-m", message)
    return Update(start, old_head, new_head)


def update_above(work: Path, branch: str, landings: list[Landing]) -> Update:
    """The update of the branch directly above the last landing."""
    return merge_update(work, branch, find_old_base(work, branch, landings), landings[-1])


def patch_id(work: Path, from_commit: str, to_commit: str) -> str:
    """The first field of `git diff ... | git patch-id --verbatim`, empty when there is no change."""
    diff = subprocess.run(
        ["git", "diff", "--no-ext-diff", "--no-color", "--no-renames", "--binary", "--full-index",
         "-U0", from_commit, to_commit],
        cwd=work, check=True, capture_output=True,
    )
    # bytes in, so that no newline translation can change the hash
    hashed = subprocess.run(
        ["git", "patch-id", "--verbatim"], cwd=work, input=diff.stdout, check=True, capture_output=True
    )
    fields = hashed.stdout.split()
    return fields[0].decode("ascii") if fields else ""


def is_unchanged(work: Path, update: Update) -> bool:
    before = patch_id(work, update.start, update.old_head)
    after = patch_id(work, DEFAULT_REF, update.new_head)
    return before != "" and before == after


def push(work: Path, branch: str, new_head: str) -> subprocess.CompletedProcess:
    return run(work, "push", "origin", f"{new_head}:refs/heads/{branch}")


def move_local(work: Path, branch: str, update: Update) -> bool:
    """Whether the local branch moved. It moves only from the old remote head, and git may refuse."""
    if git(work, "rev-parse", branch) != update.old_head:
        return False
    return run(work, "branch", "-f", branch, update.new_head).returncode == 0


def changed_files(work: Path, update: Update) -> list[str]:
    return git(work, "diff", "--name-only", DEFAULT_REF, update.new_head).splitlines()


def content(work: Path, commit: str, name: str) -> str:
    return git(work, "show", f"{commit}:{name}") + "\n"


def refs(repo: Path) -> str:
    return git(repo, "for-each-ref", "--format=%(refname) %(objectname)")


def conflicts(work: Path, source: str) -> bool:
    """Whether a plain merge into the current branch conflicts. Leaves the branch as it was."""
    result = run(work, "merge", "--no-commit", "--no-ff", source)
    unmerged = git(work, "diff", "--name-only", "--diff-filter=U")
    git(work, "merge", "--abort")
    return result.returncode != 0 and unmerged != ""


def push_and_squash_a(work: Path, *branches: str) -> Landing:
    git(work, "push", "origin", *branches)
    return squash_merge(work, "feat/a", "feat: a (#1)")


def publish_and_squash(work: Path, branch: str, update: Update, subject: str) -> Landing:
    push(work, branch, update.new_head).check_returncode()
    git(work, "branch", "-f", branch, update.new_head)
    return squash_merge(work, branch, subject)


def with_extra_commit(work: Path, update: Update, name: str, data: bytes) -> Update:
    """The update as it would be if its new head also held this file content."""
    git(work, "switch", "--detach", update.new_head)
    (work / name).write_bytes(data)
    git(work, "add", name)
    git(work, "commit", "-m", "edit")
    return update._replace(new_head=git(work, "rev-parse", "HEAD"))


def lines(*edits: str) -> str:
    """BODY with each named line replaced: "2 from a" turns "line 2" into "line 2 from a"."""
    text = BODY
    for edit in edits:
        number = edit.split()[0]
        text = text.replace(f"line {number}\n", f"line {edit}\n")
    return text


A_FROM_A = lines("2 from a")
A_FROM_MAIN = lines("2 from main")
A_SOLVED = lines("2 from a and main")


# Templates: each is built once per session and copied for every test that uses it.


def build_two_branches(root: Path) -> None:
    """A published stack a <- b, not yet merged: a edits shared.txt and b adds its own file."""
    new_repos(root)
    work = root / "work"
    commit_file(work, "shared.txt", BODY, "chore: shared")
    git(work, "switch", "-c", "feat/a")
    commit_file(work, "shared.txt", A_FROM_A, "feat: a")
    git(work, "switch", "-c", "feat/b")
    commit_file(work, "b.txt", "b\n", "feat: b")
    git(work, "push", "origin", DEFAULT, "feat/a", "feat/b")


def build_conflicting_stack(root: Path) -> None:
    """A stack a <- b <- c where a later commit on main edits the line of shared.txt that a edits."""
    build_two_branches(root)
    work = root / "work"
    git(work, "switch", "-c", "feat/c")
    commit_file(work, "c.txt", "c\n", "feat: c")
    git(work, "switch", DEFAULT)
    commit_file(work, "shared.txt", A_FROM_MAIN, "fix: main edits the same line")


def merge_solving_conflict(work: Path, branch: str, source: str, solved: str = A_SOLVED) -> None:
    git(work, "switch", branch)
    result = run(work, "merge", source)
    assert result.returncode != 0 and "CONFLICT" in result.stdout, f"{source} into {branch} must conflict"
    write_file(work, "shared.txt", solved)
    git(work, "add", "shared.txt")
    git(work, "commit", "-m", f"Merge branch '{source}' into {branch}")


@pytest.fixture
def two_branches(tmp_path, tmp_path_factory):
    return copy_repos(template(tmp_path_factory, "two", build_two_branches), tmp_path)["work"]


@pytest.fixture
def conflicting_stack(tmp_path, tmp_path_factory):
    return copy_repos(template(tmp_path_factory, "conflicting", build_conflicting_stack), tmp_path)["work"]


@pytest.fixture
def merged_each_branch(tmp_path, tmp_path_factory):
    """The conflicting stack after main was merged into each branch and solved the same way."""

    def build(root: Path) -> None:
        build_conflicting_stack(root)
        for branch in ("feat/a", "feat/b", "feat/c"):
            merge_solving_conflict(root / "work", branch, DEFAULT)

    return copy_repos(template(tmp_path_factory, "each", build), tmp_path)["work"]


# The update itself.


def test_a_three_branch_stack_lands_in_two_runs(stack):
    work = stack["work"]
    old_c = git(work, "rev-parse", "origin/feat/c")
    first = landing_of_a(work)

    b = update_above(work, "feat/b", [first])

    assert is_unchanged(work, b)
    assert changed_files(work, b) == ["b.txt"]
    assert content(work, b.new_head, "b.txt") == BODY
    second = publish_and_squash(work, "feat/b", b, "feat: b (#2)")
    assert git(work, "rev-parse", "origin/feat/c") == old_c

    old_base = find_old_base(work, "feat/c", [first, second])
    c = merge_update(work, "feat/c", old_base, second)

    assert old_base == b.old_head
    assert untraced_commits(work, old_base, [first, second]) == []
    assert is_unchanged(work, c)
    assert changed_files(work, c) == ["c.txt"]
    assert content(work, c.new_head, "c.txt") == "c\n"
    assert content(work, c.new_head, "b.txt") == BODY


def check_both_later_updates(work: Path, first: Landing) -> None:
    b = update_above(work, "feat/b", [first])

    assert b.new_head is not None, "the update of feat/b must be clean"
    assert is_unchanged(work, b)
    assert changed_files(work, b) == ["b.txt"]
    assert content(work, b.new_head, "shared.txt") == A_SOLVED
    second = publish_and_squash(work, "feat/b", b, "feat: b (#2)")

    c = update_above(work, "feat/c", [first, second])

    assert c.new_head is not None, "the update of feat/c must be clean"
    assert is_unchanged(work, c)
    assert changed_files(work, c) == ["c.txt"]
    assert content(work, c.new_head, "shared.txt") == A_SOLVED


def test_main_merged_up_the_stack_with_a_solved_conflict_updates_cleanly(conflicting_stack):
    work = conflicting_stack
    merge_solving_conflict(work, "feat/a", DEFAULT)
    for upper, lower in (("feat/b", "feat/a"), ("feat/c", "feat/b")):
        git(work, "switch", upper)
        git(work, "merge", "--no-edit", lower)

    check_both_later_updates(work, push_and_squash_a(work, DEFAULT, "feat/a", "feat/b", "feat/c"))


def test_main_merged_into_each_branch_with_a_solved_conflict_updates_cleanly(merged_each_branch):
    work = merged_each_branch

    check_both_later_updates(work, push_and_squash_a(work, DEFAULT, "feat/a", "feat/b", "feat/c"))


@pytest.mark.parametrize(
    "fixed",
    [
        pytest.param(lines("2 from a and main", "8 fixed"), id="fix-adds-a-line"),
        # line 2 goes back to what main holds; line 8 keeps the squash of feat/a from being empty
        pytest.param(lines("2 from main", "8 fixed"), id="fix-takes-the-change-back"),
    ],
)
def test_a_review_fix_after_the_merge_of_main_is_kept(merged_each_branch, fixed):
    work = merged_each_branch
    git(work, "switch", "feat/a")
    commit_file(work, "shared.txt", fixed, "fix: review comment")
    first = push_and_squash_a(work, DEFAULT, "feat/a", "feat/b")

    b = update_above(work, "feat/b", [first])

    assert b.new_head is not None
    assert content(work, b.new_head, "shared.txt") == fixed
    assert content(work, b.new_head, "b.txt") == "b\n"
    assert is_unchanged(work, b)


def assert_stops_without_moving_a_ref(work: Path, first: Landing) -> None:
    remote = work.parent / "remote.git"
    before = refs(work), refs(remote)

    b = update_above(work, "feat/b", [first])

    assert b.start is None
    assert b.new_head is None
    assert (refs(work), refs(remote)) == before


def test_a_fix_hidden_in_the_merge_commit_of_the_merged_request_stops(conflicting_stack):
    work = conflicting_stack
    git(work, "switch", "feat/a")
    assert run(work, "merge", DEFAULT).returncode != 0
    write_file(work, "shared.txt", A_SOLVED)
    write_file(work, "readme.txt", "fixed inside the merge\n")
    git(work, "add", "shared.txt", "readme.txt")
    git(work, "commit", "-m", "Merge branch 'main' into feat/a")
    merge_solving_conflict(work, "feat/b", DEFAULT)

    assert_stops_without_moving_a_ref(work, push_and_squash_a(work, DEFAULT, "feat/a", "feat/b"))


@pytest.mark.parametrize(
    "solved",
    [
        pytest.param(lines("2 solved another way"), id="another-solution"),
        pytest.param(A_FROM_MAIN, id="took-main"),
    ],
)
def test_branches_that_solved_the_conflict_differently_stop(conflicting_stack, solved):
    work = conflicting_stack
    merge_solving_conflict(work, "feat/a", DEFAULT)
    merge_solving_conflict(work, "feat/b", DEFAULT, solved)

    assert_stops_without_moving_a_ref(work, push_and_squash_a(work, DEFAULT, "feat/a", "feat/b"))


def test_an_upper_branch_that_edits_the_conflicting_file_stops(merged_each_branch):
    work = merged_each_branch
    git(work, "switch", "feat/b")
    commit_file(work, "shared.txt", lines("2 from a and main", "8 from b"), "feat: b edits shared")

    assert_stops_without_moving_a_ref(work, push_and_squash_a(work, DEFAULT, "feat/a", "feat/b"))


def test_main_merged_into_the_upper_branch_only_stays_unchanged(two_branches):
    work = two_branches
    git(work, "switch", DEFAULT)
    commit_file(work, "main.txt", "main\n", "chore: main moves")
    git(work, "switch", "feat/b")
    git(work, "merge", "--no-edit", DEFAULT)
    first = push_and_squash_a(work, DEFAULT, "feat/b")
    old_base = find_old_base(work, "feat/b", [first])

    b = merge_update(work, "feat/b", old_base, first)

    assert b.start not in (None, old_base)
    assert is_unchanged(work, b)
    assert changed_files(work, b) == ["b.txt"]
    assert content(work, b.new_head, "main.txt") == "main\n"


def test_a_review_fix_that_the_upper_branch_lacks_survives(two_branches):
    work = two_branches
    git(work, "switch", "feat/a")
    fixed = lines("2 from a", "8 fixed")
    commit_file(work, "shared.txt", fixed, "fix: review comment")
    first = push_and_squash_a(work, "feat/a")

    b = update_above(work, "feat/b", [first])

    assert content(work, b.new_head, "shared.txt") == fixed
    assert content(work, b.new_head, "b.txt") == "b\n"
    assert is_unchanged(work, b)


def test_lines_of_the_merged_request_edited_again_update_cleanly(two_branches):
    work = two_branches
    git(work, "switch", "feat/b")
    edited = lines("2 from b")
    commit_file(work, "shared.txt", edited, "feat: b edits again")
    first = push_and_squash_a(work, "feat/b")
    git(work, "switch", "feat/b")
    assert conflicts(work, DEFAULT_REF), "a plain merge of the squashed copy must conflict"

    b = update_above(work, "feat/b", [first])

    assert is_unchanged(work, b)
    assert content(work, b.new_head, "shared.txt") == edited


def test_a_neighbouring_edit_on_main_stays_unchanged(two_branches):
    work = two_branches
    git(work, "switch", "feat/b")
    commit_file(work, "shared.txt", lines("2 from a", "5 from b"), "feat: b edits line 5")
    first = push_and_squash_a(work, "feat/b")
    commit_file(work, "shared.txt", lines("2 from a", "7 from main"), "chore: main edits line 7")
    git(work, "push", "origin", DEFAULT)

    b = update_above(work, "feat/b", [first])

    assert is_unchanged(work, b)
    assert content(work, b.new_head, "shared.txt") == lines("2 from a", "5 from b", "7 from main")


def test_a_whitespace_only_difference_counts_as_changed(stack):
    work = stack["work"]
    b = update_above(work, "feat/b", [landing_of_a(work)])
    assert is_unchanged(work, b)

    indented = with_extra_commit(work, b, "b.txt", BODY.replace("line 4\n", "    line 4\n").encode())

    assert not is_unchanged(work, indented)


def test_a_binary_file_is_compared_by_its_content(stack):
    work = stack["work"]
    data = bytes(range(256))
    git(work, "switch", "feat/b")
    (work / "image.bin").write_bytes(data)
    git(work, "add", "image.bin")
    git(work, "commit", "-m", "feat: image")
    git(work, "push", "origin", "feat/b")

    b = update_above(work, "feat/b", [landing_of_a(work)])

    assert is_unchanged(work, b)
    stored = subprocess.run(
        ["git", "show", f"{b.new_head}:image.bin"], cwd=work, check=True, capture_output=True
    )
    assert stored.stdout == data
    assert not is_unchanged(work, with_extra_commit(work, b, "image.bin", data[::-1]))


def test_a_real_conflict_leaves_every_branch_as_it_was(stack):
    work = stack["work"]
    commit_file(work, "b.txt", "main wrote this\n", "chore: main adds b.txt")
    git(work, "push", "origin", DEFAULT)
    git(work, "switch", "feat/b")
    assert conflicts(work, DEFAULT_REF)
    before = refs(work), refs(stack["remote"]), git(work, "status", "--porcelain")

    b = update_above(work, "feat/b", [landing_of_a(work)])

    assert b.new_head is None
    assert (refs(work), refs(stack["remote"]), git(work, "status", "--porcelain")) == before
    assert content(work, "feat/b", "b.txt") == BODY


# Publishing.


def test_the_old_remote_head_is_an_ancestor_of_the_pushed_one(stack):
    work = stack["work"]
    b = update_above(work, "feat/b", [landing_of_a(work)])

    push(work, "feat/b", b.new_head).check_returncode()

    assert git(stack["remote"], "rev-parse", "feat/b") == b.new_head
    assert is_ancestor(stack["remote"], b.old_head, "feat/b")


def test_a_moved_remote_refuses_the_push(stack):
    work = stack["work"]
    b = update_above(work, "feat/b", [landing_of_a(work)])
    other = clone(stack["remote"], stack["tmp"] / "other")
    git(other, "switch", "feat/b")
    moved = commit_file(other, "other.txt", "other\n", "feat: from another place")
    git(other, "push", "origin", "feat/b")

    result = push(work, "feat/b", b.new_head)

    assert result.returncode != 0
    assert git(stack["remote"], "rev-parse", "feat/b") == moved


def test_a_dirty_working_tree_is_left_as_it_is(stack):
    work = stack["work"]
    write_file(work, "readme.txt", "uncommitted edit\n")
    write_file(work, "new.txt", "untracked\n")
    status = git(work, "status", "--porcelain")

    b = update_above(work, "feat/b", [landing_of_a(work)])
    push(work, "feat/b", b.new_head).check_returncode()
    moved = move_local(work, "feat/b", b)

    assert moved
    assert git(work, "branch", "--show-current") == DEFAULT
    assert git(work, "status", "--porcelain") == status
    assert (work / "readme.txt").read_text(encoding="utf-8") == "uncommitted edit\n"
    assert (work / "new.txt").read_text(encoding="utf-8") == "untracked\n"


def test_a_branch_checked_out_in_another_worktree_is_not_moved(stack):
    work = stack["work"]
    other = stack["tmp"] / "other-worktree"
    git(work, "worktree", "add", str(other), "feat/b")
    b = update_above(work, "feat/b", [landing_of_a(work)])
    push(work, "feat/b", b.new_head).check_returncode()

    moved = move_local(work, "feat/b", b)

    assert not moved
    assert git(work, "rev-parse", "feat/b") == b.old_head
    assert git(other, "rev-parse", "HEAD") == b.old_head
    assert git(other, "status", "--porcelain") == ""


def test_a_second_run_finds_the_branch_already_updated(stack):
    work = stack["work"]
    first = landing_of_a(work)
    b = update_above(work, "feat/b", [first])
    push(work, "feat/b", b.new_head).check_returncode()
    git(work, "fetch", "origin")

    assert is_ancestor(work, first.merge_commit, "origin/feat/b")
    assert find_old_base(work, "origin/feat/b", [first]) is None
    assert git(stack["remote"], "rev-parse", "feat/b") == b.new_head
