"""Real-git helpers that the land tests share: the mock stack and the old-base rules.

Everything lives under pytest's temporary folders: a bare remote and a stack of three commits with a squash
merge of the base commit on the remote's default branch. No test touches a network or a real host.
"""

import shutil
import subprocess
from pathlib import Path
from typing import NamedTuple

import pytest

DEFAULT = "main"
# Ten lines, so an edit of one line still looks like the same commit to range-diff.
BODY = "".join(f"line {i}\n" for i in range(10))


def git(cwd: Path, *args: str) -> str:
    result = subprocess.run(
        ["git", *args], cwd=cwd, check=True, capture_output=True, text=True
    )
    return result.stdout.strip()


def write_file(repo: Path, name: str, content: str) -> None:
    # LF on every platform, because the test repos set core.autocrlf=false
    (repo / name).write_text(content, encoding="utf-8", newline="\n")


def commit_file(repo: Path, name: str, content: str, message: str) -> str:
    write_file(repo, name, content)
    git(repo, "add", name)
    git(repo, "commit", "-m", message)
    return git(repo, "rev-parse", "HEAD")


# written to each repo's config file in one go, because every git call is slow on Windows
CONFIG = (
    "[user]\n\tname = alice\n\temail = alice@example.com\n"
    "[commit]\n\tgpgsign = false\n"
    "[core]\n\tautocrlf = false\n"
)


def configure(repo: Path) -> None:
    with (repo / ".git" / "config").open("a", encoding="utf-8", newline="\n") as config:
        config.write(CONFIG)


def clone(remote: Path, path: Path) -> Path:
    git(path.parent, "clone", "--config", "core.autocrlf=false", str(remote), str(path))
    configure(path)
    return path


def new_repos(root: Path) -> None:
    """A bare remote and a work repo whose default branch holds one pushed commit."""
    remote = root / "remote.git"
    git(root, "init", "--bare", "-b", DEFAULT, str(remote))
    work = root / "work"
    git(root, "init", "-b", DEFAULT, str(work))
    configure(work)
    git(work, "remote", "add", "origin", str(remote))
    commit_file(work, "readme.txt", "start\n", "chore: start")
    git(work, "push", "origin", DEFAULT)


_templates: dict[str, Path] = {}


def template(factory: pytest.TempPathFactory, name: str, build) -> Path:
    """The repos that `build` makes, built once per session. A test only ever reads them."""
    if name not in _templates:
        root = factory.mktemp(f"template-{name}")
        build(root)
        _templates[name] = root
    return _templates[name]


def copy_repos(source: Path, target: Path) -> dict:
    """A test's own copy of template repos, with the work repo pointed at the copied remote."""
    shutil.copytree(source, target, dirs_exist_ok=True)
    repos = {"work": target / "work", "remote": target / "remote.git", "tmp": target}
    git(repos["work"], "remote", "set-url", "origin", str(repos["remote"]))
    return repos


def build_stack(root: Path) -> None:
    new_repos(root)
    work = root / "work"
    for branch, name, content in (("feat/a", "a.txt", "a\n"), ("feat/b", "b.txt", BODY),
                                  ("feat/c", "c.txt", "c\n")):
        git(work, "switch", "-c", branch)
        commit_file(work, name, content, f"feat: {branch[-1]}")
    git(work, "push", "origin", "feat/a", "feat/b", "feat/c")

    # Squash-merge feat/a on the remote: new commit, so feat/a is never its ancestor.
    git(work, "switch", DEFAULT)
    git(work, "merge", "--squash", "feat/a")
    git(work, "commit", "-m", "feat: a (#1)")
    git(work, "push", "origin", DEFAULT)


@pytest.fixture
def stack(tmp_path, tmp_path_factory):
    """A remote with a published three-commit stack, one branch per commit."""
    return copy_repos(template(tmp_path_factory, "stack", build_stack), tmp_path)


# old base: the rules of the `## Old base` section of land.md and update-pr.md


class Landing(NamedTuple):
    last_head: str
    merge_commit: str


def is_ancestor(work: Path, ancestor: str, descendant: str) -> bool:
    return subprocess.run(
        ["git", "merge-base", "--is-ancestor", ancestor, descendant], cwd=work
    ).returncode == 0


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


def squash_merge(work: Path, branch: str, subject: str) -> Landing:
    last_head = git(work, "rev-parse", branch)
    git(work, "switch", DEFAULT)
    git(work, "merge", "--squash", branch)
    git(work, "commit", "-m", subject)
    git(work, "push", "origin", DEFAULT)
    return Landing(last_head, git(work, "rev-parse", "HEAD"))
