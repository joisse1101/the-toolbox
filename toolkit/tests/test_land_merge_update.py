"""Runs real git on temporary local repos to prove land's merge update.

The helpers below follow openspec/changes/land-merge-update/design.md: find the start, merge with
`git merge-tree`, commit with `git commit-tree`, compare own changes with `git patch-id --verbatim`
and push plainly. The conflict helpers follow openspec/changes/land-docs-conflicts/design.md: resolve
in a temporary worktree, where the test plays Claude and writes the resolved page. Everything lives
under pytest's temporary folders and touches no real remote.
"""

import subprocess
import sys
from collections.abc import Iterator
from contextlib import contextmanager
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
    pages: tuple[str, ...] = ()  # docs pages to compare that the merge itself may leave unmarked


class Tree(NamedTuple):
    oid: str
    conflicted: list[str]  # empty for a clean merge
    kinds: frozenset[str] = frozenset()  # of each "CONFLICT (<kind>)" message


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
    kinds = frozenset(
        line.split("(", 1)[1].split(")", 1)[0] for line in rest if line.startswith("CONFLICT (")
    )
    return Tree(oid, conflicted, kinds)


def is_docs_page(path: str) -> bool:
    if path in ("README.md", "CHANGELOG.md"):
        return True
    return path.endswith(".md") and bool({"wiki", "docs"} & set(path.split("/")[:-1]))


def find_start(
    work: Path, old_base: str, old_head: str, last_head: str
) -> tuple[str | None, tuple[str, ...]]:
    """The start, and the docs pages that this request solved differently."""
    fork = git(work, "merge-base", old_head, DEFAULT_REF)
    if is_ancestor(work, fork, old_base):
        return old_base, ()
    tree = merge_tree(work, old_base, fork)
    if not tree.conflicted:
        return git(work, "commit-tree", tree.oid, "-p", old_base, "-p", fork, "-m", "start"), ()
    return start_from_merged_request(work, old_base, fork, old_head, last_head, tree)


def commits_above(work: Path, old_base: str, last_head: str) -> list[str]:
    """The merged request's commits above the old base, oldest first: where its own merge can be."""
    return git(
        work, "rev-list", "--topo-order", "--reverse", "--ancestry-path", f"{old_base}..{last_head}"
    ).splitlines()


def start_from_merged_request(
    work: Path, old_base: str, fork: str, old_head: str, last_head: str, conflict: Tree
) -> tuple[str | None, tuple[str, ...]]:
    """The merged request's own merge of the default branch, when the checks of the design pass."""
    candidates = commits_above(work, old_base, last_head)
    commit = next((sha for sha in candidates if is_ancestor(work, fork, sha)), None)
    if commit is None:
        return None, ()
    edited = git(work, "diff", "--name-only", conflict.oid, commit).splitlines()
    if not set(edited) <= set(conflict.conflicted):
        return None, ()
    same = run(work, "diff", "--quiet", commit, old_head, "--", *conflict.conflicted)
    if same.returncode == 1:
        if all(map(is_docs_page, conflict.conflicted)):
            return commit, tuple(conflict.conflicted)
        return None, ()
    same.check_returncode()
    return commit, ()


def merge_update(work: Path, branch: str, old_base: str, landing: Landing) -> Update:
    old_head = git(work, "rev-parse", f"origin/{branch}")
    start, pages = find_start(work, old_base, old_head, landing.last_head)
    if start is None:
        return Update(None, old_head, None)
    tree = merge_tree(work, f"--merge-base={start}", old_head, DEFAULT_REF)
    if tree.conflicted or pages:
        return Update(start, old_head, None, pages)
    return Update(start, old_head, commit_update(work, branch, old_head, tree.oid))


def commit_update(work: Path, branch: str, old_head: str, tree: str) -> str:
    message = f"Merge branch '{DEFAULT}' into {branch}"
    return git(work, "commit-tree", tree, "-p", old_head, "-p", DEFAULT_REF, "-m", message)


def update_above(work: Path, branch: str, landings: list[Landing]) -> Update:
    """The update of the branch directly above the last landing."""
    return merge_update(work, branch, find_old_base(work, branch, landings), landings[-1])


def patch_id(work: Path, from_commit: str, to_commit: str, left_out: tuple[str, ...] = ()) -> str:
    """The first field of `git diff ... | git patch-id --verbatim`, empty when there is no change."""
    diff = subprocess.run(
        ["git", "diff", "--no-ext-diff", "--no-color", "--no-renames", "--binary", "--full-index",
         "-U0", from_commit, to_commit, "--", *(f":(exclude){path}" for path in left_out)],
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


def merge_solving_conflict(
    work: Path, branch: str, source: str, solved: str = A_SOLVED, name: str = "shared.txt"
) -> None:
    git(work, "switch", branch)
    result = run(work, "merge", source)
    assert result.returncode != 0 and "CONFLICT" in result.stdout, f"{source} into {branch} must conflict"
    write_file(work, name, solved)
    git(work, "add", name)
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


def test_a_merged_request_with_no_merge_commit_to_start_from_stops(two_branches):
    work = two_branches
    git(work, "switch", DEFAULT)
    main_edit = commit_file(work, "shared.txt", A_FROM_MAIN, "fix: main edits the same line")
    merge_solving_conflict(work, "feat/b", DEFAULT)
    # a later commit of feat/a, so that land has a commit to look at and finds it lacks the merge
    git(work, "switch", "feat/a")
    commit_file(work, "a.txt", "a\n", "fix: review comment")
    # without its edit, main takes feat/a cleanly, so feat/a never needs to merge it
    git(work, "switch", DEFAULT)
    commit_file(work, "shared.txt", BODY, "revert: main takes its edit back")
    first = push_and_squash_a(work, DEFAULT, "feat/a", "feat/b")
    old_base = find_old_base(work, "feat/b", [first])

    fork = git(work, "merge-base", "origin/feat/b", DEFAULT_REF)
    candidates = commits_above(work, old_base, first.last_head)

    assert fork == main_edit and not is_ancestor(work, fork, old_base)
    assert merge_tree(work, old_base, fork).conflicted == ["shared.txt"]
    # the reason to stop: the search has a commit to check, and no commit holds the common one
    assert candidates and not any(is_ancestor(work, fork, sha) for sha in candidates)
    assert_stops_without_moving_a_ref(work, first)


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


# Conflicts. A standalone request is based on the default branch and shares no commit with a merged one.

WORKTREE = ".scratch/land/61"
PAGE = "wiki/glossary.md"


def page(*entries: str) -> str:
    return "".join(f"{line}\n" for line in ("# Glossary", "", "- alpha", *entries, "- omega"))


BOTH = page("- from main", "- from s")
SOLVED_BY_A = page("- from a", "- from main", "- noted while solving a")
SOLVED_BY_B = page("- from main", "- from a", "- noted while solving b")


def is_marked(work: Path, branch: str) -> bool:
    result = run(work, "merge-tree", "--write-tree", DEFAULT_REF, f"origin/{branch}")
    if result.returncode not in (0, 1):
        result.check_returncode()
    return result.returncode == 1


def merge_standalone(work: Path, branch: str) -> tuple[str, str, Tree]:
    old_head = git(work, "rev-parse", f"origin/{branch}")
    start = git(work, "merge-base", old_head, DEFAULT_REF)
    return start, old_head, merge_tree(work, f"--merge-base={start}", old_head, DEFAULT_REF)


def resolvable_as_docs(tree: Tree) -> bool:
    return all(map(is_docs_page, tree.conflicted)) and tree.kinds <= {"content", "add/add"}


@contextmanager
def conflict_worktree(work: Path, old_head: str, tree: Tree) -> Iterator[tuple[Path, str]]:
    """The temporary worktree and the temporary commit that holds the markers. Always removed."""
    git(work, "check-ignore", "-q", ".scratch/land")
    marked = git(work, "commit-tree", tree.oid, "-p", old_head, "-m", "conflict")
    git(work, "worktree", "add", "--detach", WORKTREE, marked)
    try:
        yield work / WORKTREE, marked
    finally:
        git(work, "worktree", "remove", "--force", WORKTREE)


def resolved_tree(worktree: Path, files: dict[str, str]) -> str:
    for name, text in files.items():
        write_file(worktree, name, text)
        git(worktree, "add", "--", name)
    return git(worktree, "write-tree")


def own_changes_unchanged(
    work: Path, start: str, old_head: str, new_head: str, left_out: tuple[str, ...]
) -> bool:
    before = patch_id(work, start, old_head, left_out)
    after = patch_id(work, DEFAULT_REF, new_head, left_out)
    return before == after and (before != "" or bool(left_out))


def has_leftover_marker(work: Path, new_head: str, pages: tuple[str, ...]) -> bool:
    result = run(work, "diff", "--check", DEFAULT_REF, new_head, "--", *pages)
    return "leftover conflict marker" in result.stdout


def assert_no_worktree(work: Path) -> None:
    assert not (work / WORKTREE).exists()
    assert git(work, "worktree", "list", "--porcelain").count("worktree ") == 1


def commit_page(work: Path, message: str, text: str, name: str = PAGE) -> None:
    (work / name).parent.mkdir(exist_ok=True)
    commit_file(work, name, text, message)


def ignore_scratch(work: Path) -> None:
    with (work / ".git" / "info" / "exclude").open("a", encoding="utf-8", newline="\n") as exclude:
        exclude.write(".scratch/\n")


def build_standalone(root: Path) -> None:
    """feat/s adds a glossary entry where main adds one too. feat/t only adds its own file."""
    new_repos(root)
    add_standalone_requests(root / "work")


def add_standalone_requests(work: Path) -> None:
    ignore_scratch(work)
    commit_page(work, "docs: glossary", page())
    git(work, "switch", "-c", "feat/t")
    commit_file(work, "t.txt", "t\n", "feat: t")
    git(work, "switch", "-c", "feat/s", DEFAULT)
    commit_page(work, "docs: s", page("- from s"))
    commit_file(work, "s.py", "s = 1\n", "feat: s")
    git(work, "switch", DEFAULT)
    commit_page(work, "docs: main", page("- from main"))
    git(work, "push", "origin", DEFAULT, "feat/s", "feat/t")


@pytest.fixture
def standalone(tmp_path, tmp_path_factory):
    return copy_repos(template(tmp_path_factory, "standalone", build_standalone), tmp_path)["work"]


def test_a_standalone_request_is_marked_only_when_it_conflicts(standalone):
    assert is_marked(standalone, "feat/s")
    assert not is_marked(standalone, "feat/t")


def test_a_docs_conflict_is_resolved_in_a_worktree_and_pushed_without_the_marked_commit(standalone):
    work = standalone
    write_file(work, "readme.txt", "uncommitted edit\n")
    status = git(work, "status", "--porcelain")
    start, old_head, tree = merge_standalone(work, "feat/s")
    assert tree.conflicted == [PAGE] and resolvable_as_docs(tree)

    with conflict_worktree(work, old_head, tree) as (worktree, marked):
        assert "<<<<<<<" in (worktree / PAGE).read_text(encoding="utf-8")
        new_head = commit_update(work, "feat/s", old_head, resolved_tree(worktree, {PAGE: BOTH}))

    assert own_changes_unchanged(work, start, old_head, new_head, (PAGE,))
    assert not has_leftover_marker(work, new_head, (PAGE,))
    push(work, "feat/s", new_head).check_returncode()
    remote = work.parent / "remote.git"
    assert git(remote, "rev-parse", "feat/s") == new_head
    assert is_ancestor(remote, old_head, "feat/s")
    assert marked not in git(work, "rev-list", new_head).splitlines()
    assert content(work, new_head, PAGE) == BOTH
    assert content(work, new_head, "s.py") == "s = 1\n"
    assert_no_worktree(work)
    assert git(work, "status", "--porcelain") == status
    assert (work / "readme.txt").read_text(encoding="utf-8") == "uncommitted edit\n"


def test_the_own_changes_check_leaves_out_only_the_conflicting_page(standalone):
    work = standalone
    start, old_head, tree = merge_standalone(work, "feat/s")
    with conflict_worktree(work, old_head, tree) as (worktree, _):
        new_tree = resolved_tree(worktree, {PAGE: BOTH, "s.py": "s = 2\n"})

    new_head = commit_update(work, "feat/s", old_head, new_tree)

    assert not own_changes_unchanged(work, start, old_head, new_head, (PAGE,))


def test_a_stop_moves_no_ref_and_leaves_no_worktree(standalone):
    work = standalone
    remote = work.parent / "remote.git"
    before = refs(work), refs(remote), git(work, "status", "--porcelain")
    _, old_head, tree = merge_standalone(work, "feat/s")

    with conflict_worktree(work, old_head, tree) as (worktree, _):
        unsolved = (worktree / PAGE).read_text(encoding="utf-8")
        new_head = commit_update(work, "feat/s", old_head, resolved_tree(worktree, {PAGE: unsolved}))

    assert has_leftover_marker(work, new_head, (PAGE,))
    assert (refs(work), refs(remote), git(work, "status", "--porcelain")) == before
    assert_no_worktree(work)


def test_a_page_that_is_the_whole_request_is_unchanged_with_both_sides_empty(standalone):
    work = standalone
    git(work, "switch", "-c", "feat/only", f"{DEFAULT}~1")
    commit_page(work, "docs: only", page("- from only"))
    git(work, "push", "origin", "feat/only")
    start, old_head, tree = merge_standalone(work, "feat/only")
    with conflict_worktree(work, old_head, tree) as (worktree, _):
        new_tree = resolved_tree(worktree, {PAGE: page("- from main", "- from only")})

    new_head = commit_update(work, "feat/only", old_head, new_tree)

    assert patch_id(work, start, old_head, (PAGE,)) == ""
    assert own_changes_unchanged(work, start, old_head, new_head, (PAGE,))


@pytest.mark.parametrize(
    "main_does, kind, resolvable",
    [("delete", "modify/delete", False), ("add", "add/add", True)],
)
def test_only_a_content_or_add_add_conflict_is_resolved_as_docs(standalone, main_does, kind, resolvable):
    work = standalone
    name = PAGE if main_does == "delete" else "wiki/new.md"
    git(work, "switch", "-c", "feat/kind")
    commit_page(work, "docs: branch", "branch\n", name)
    git(work, "switch", DEFAULT)
    if main_does == "delete":
        git(work, "rm", "-q", name)
        git(work, "commit", "-m", "docs: delete")
    else:
        commit_page(work, "docs: add", "main\n", name)
    git(work, "push", "origin", DEFAULT, "feat/kind")

    _, _, tree = merge_standalone(work, "feat/kind")

    assert tree.conflicted == [name]
    assert tree.kinds == {kind}
    assert resolvable_as_docs(tree) is resolvable


def build_solved_differently(root: Path) -> None:
    """A stack a <- b. Main was merged into each, and each solved the same page its own way."""
    new_repos(root)
    work = root / "work"
    ignore_scratch(work)
    commit_page(work, "docs: glossary", page())
    git(work, "switch", "-c", "feat/a")
    commit_page(work, "docs: a", page("- from a"))
    git(work, "switch", "-c", "feat/b")
    commit_file(work, "b.txt", "b\n", "feat: b")
    git(work, "switch", DEFAULT)
    commit_page(work, "docs: main", page("- from main"))
    merge_solving_conflict(work, "feat/a", DEFAULT, SOLVED_BY_A, PAGE)
    merge_solving_conflict(work, "feat/b", DEFAULT, SOLVED_BY_B, PAGE)
    git(work, "push", "origin", DEFAULT, "feat/a", "feat/b")


def test_a_docs_page_solved_two_ways_keeps_the_content_of_both(tmp_path, tmp_path_factory):
    source = template(tmp_path_factory, "solved-differently", build_solved_differently)
    work = copy_repos(source, tmp_path)["work"]
    first = squash_merge(work, "feat/a", "docs: a (#1)")

    b = update_above(work, "feat/b", [first])

    assert b.start is not None and b.new_head is None
    assert b.pages == (PAGE,)
    tree = merge_tree(work, f"--merge-base={b.start}", b.old_head, DEFAULT_REF)
    # the danger: the merge is clean, and it drops the entry that only the default branch holds
    assert not tree.conflicted
    assert content(work, tree.oid, PAGE) == SOLVED_BY_B
    both = page("- from a", "- from main", "- noted while solving a", "- noted while solving b")
    with conflict_worktree(work, b.old_head, tree) as (worktree, _):
        new_head = commit_update(work, "feat/b", b.old_head, resolved_tree(worktree, {PAGE: both}))
    assert content(work, new_head, PAGE) == both
    assert content(work, new_head, "b.txt") == "b\n"
    assert own_changes_unchanged(work, b.start, b.old_head, new_head, b.pages)
    assert_no_worktree(work)


# The docs check of "Resolve a conflict". The mock project brings its own, which fails on one word.

DOCS_CHECK = "scripts/check_docs.py"
FORBIDDEN_WORD = "TBD"
DOCS_CHECK_SOURCE = f"""import sys
from pathlib import Path

bad = [page.as_posix() for page in Path("wiki").rglob("*.md")
       if "{FORBIDDEN_WORD}" in page.read_text(encoding="utf-8")]
for name in bad:
    print(f"{{name}}: holds {FORBIDDEN_WORD}")
sys.exit(1 if bad else 0)
"""


class Resolution(NamedTuple):
    new_head: str
    is_unchanged: bool
    has_marker: bool
    docs_check: subprocess.CompletedProcess


def run_docs_check(folder: Path) -> subprocess.CompletedProcess:
    """The check reads the pages of the current folder, so the folder decides which copy it judges."""
    return subprocess.run([sys.executable, DOCS_CHECK], cwd=folder, capture_output=True, text=True)


def publish_resolved(work: Path, branch: str, files: dict[str, str]) -> Resolution:
    """Resolves in the temporary worktree and pushes only when every check of the resolution passes."""
    start, old_head, tree = merge_standalone(work, branch)
    assert resolvable_as_docs(tree)
    with conflict_worktree(work, old_head, tree) as (worktree, _):
        new_head = commit_update(work, branch, old_head, resolved_tree(worktree, files))
        check = run_docs_check(worktree)
    result = Resolution(
        new_head,
        own_changes_unchanged(work, start, old_head, new_head, tuple(tree.conflicted)),
        has_leftover_marker(work, new_head, tuple(tree.conflicted)),
        check,
    )
    if result.is_unchanged and not result.has_marker and check.returncode == 0:
        push(work, branch, new_head).check_returncode()
    return result


def build_checked_standalone(root: Path) -> None:
    """The standalone requests, in a project whose docs check is on main before the branches start."""
    new_repos(root)
    work = root / "work"
    (work / DOCS_CHECK).parent.mkdir()
    commit_file(work, DOCS_CHECK, DOCS_CHECK_SOURCE, "chore: docs check")
    add_standalone_requests(work)


@pytest.fixture
def checked_standalone(tmp_path, tmp_path_factory):
    source = template(tmp_path_factory, "checked-standalone", build_checked_standalone)
    return copy_repos(source, tmp_path)["work"]


def test_a_failing_docs_check_publishes_nothing_and_leaves_no_worktree(checked_standalone):
    work = checked_standalone
    remote = work.parent / "remote.git"
    before = refs(work), refs(remote), git(work, "status", "--porcelain")
    # the user's own copy passes, so a check that read it instead of the worktree would publish
    assert run_docs_check(work).returncode == 0

    result = publish_resolved(work, "feat/s", {PAGE: page("- from main", "- from s", FORBIDDEN_WORD)})

    assert result.is_unchanged and not result.has_marker, "only the docs check may stop this one"
    assert result.docs_check.returncode == 1
    assert f"{PAGE}: holds {FORBIDDEN_WORD}" in result.docs_check.stdout
    assert (refs(work), refs(remote), git(work, "status", "--porcelain")) == before
    assert_no_worktree(work)


def test_a_passing_docs_check_reads_the_resolved_page_and_is_pushed(checked_standalone):
    work = checked_standalone
    # an unfinished edit of the user: a check that read this copy would fail
    write_file(work, PAGE, page(FORBIDDEN_WORD))
    assert run_docs_check(work).returncode == 1

    result = publish_resolved(work, "feat/s", {PAGE: BOTH})

    assert result.docs_check.returncode == 0, result.docs_check.stdout + result.docs_check.stderr
    assert git(work.parent / "remote.git", "rev-parse", "feat/s") == result.new_head
    assert (work / PAGE).read_text(encoding="utf-8") == page(FORBIDDEN_WORD)
    assert_no_worktree(work)


# Renames. The default branch renames a code file and a docs page that requests above feat/a edit.

GUIDE = BODY.replace("line", "guide")


def build_renames(root: Path) -> None:
    """feat/a is squash-merged, then main renames app.py and the guide, editing one line of the guide."""
    new_repos(root)
    work = root / "work"
    ignore_scratch(work)
    commit_file(work, "app.py", BODY, "chore: app")
    commit_file(work, "util.py", BODY.replace("line", "util"), "chore: util")
    commit_page(work, "docs: guide", GUIDE, "wiki/guide.md")
    git(work, "switch", "-c", "feat/a")
    commit_file(work, "a.txt", "a\n", "feat: a")
    git(work, "switch", "-c", "feat/code", "feat/a")
    commit_file(work, "app.py", lines("2 from code"), "feat: code")
    git(work, "switch", "-c", "feat/page", "feat/a")
    commit_page(work, "docs: page", GUIDE.replace("guide 2\n", "guide 2 from page\n"), "wiki/guide.md")
    git(work, "switch", "-c", "feat/moves", "feat/a")
    git(work, "mv", "util.py", "helpers.py")
    git(work, "commit", "-m", "refactor: move util")
    git(work, "push", "origin", DEFAULT, "feat/a", "feat/code", "feat/page", "feat/moves")
    squash_merge(work, "feat/a", "feat: a (#1)")
    git(work, "mv", "app.py", "core.py")
    git(work, "mv", "wiki/guide.md", "wiki/manual.md")
    commit_page(work, "refactor: rename", GUIDE.replace("guide 2\n", "guide 2 from main\n"), "wiki/manual.md")
    git(work, "push", "origin", DEFAULT)


@pytest.fixture
def renames(tmp_path, tmp_path_factory) -> tuple[Path, Landing]:
    work = copy_repos(template(tmp_path_factory, "renames", build_renames), tmp_path)["work"]
    # the squash of feat/a lies one commit below the rename
    landing = git(work, "rev-parse", "origin/feat/a"), git(work, "rev-parse", f"{DEFAULT_REF}~1")
    return work, Landing(*landing)


def test_a_rename_on_main_of_an_edited_code_file_counts_as_changed(renames):
    work, first = renames

    update = update_above(work, "feat/code", [first])

    # git merges cleanly under the new name, and the check without rename detection still sees it
    assert content(work, update.new_head, "core.py") == lines("2 from code")
    assert not is_unchanged(work, update)


def test_a_rename_on_main_of_a_page_both_sides_edited_is_not_published_without_the_word(renames):
    work, first = renames

    update = update_above(work, "feat/page", [first])
    tree = merge_tree(work, f"--merge-base={update.start}", update.old_head, DEFAULT_REF)

    assert update.new_head is None
    # git names only the new path and calls it a content conflict, so it can pass for a docs conflict
    assert tree.conflicted == ["wiki/manual.md"] and tree.kinds == {"content"}
    both = GUIDE.replace("guide 2\n", "guide 2 from main\nguide 2 from page\n")
    with conflict_worktree(work, update.old_head, tree) as (worktree, _):
        new_tree = resolved_tree(worktree, {"wiki/manual.md": both})
    new_head = commit_update(work, "feat/page", update.old_head, new_tree)
    # the old path is still in the diff before the merge, so leaving out the new one cannot hide it
    assert not own_changes_unchanged(work, update.start, update.old_head, new_head, ("wiki/manual.md",))
    assert_no_worktree(work)


def test_a_rename_in_the_request_of_an_untouched_file_stays_unchanged(renames):
    work, first = renames

    update = update_above(work, "feat/moves", [first])

    assert is_unchanged(work, update)
    assert content(work, update.new_head, "helpers.py") == BODY.replace("line", "util")
