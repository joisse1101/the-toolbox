import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

TOOLKIT = Path(__file__).resolve().parents[1]
TEMPLATES = TOOLKIT / "skills" / "jois-init-docs-templates"
HOOK_TEMPLATE = TEMPLATES / "hooks" / "pre-push"

pytestmark = pytest.mark.skipif(shutil.which("git") is None, reason="git is not installed")

PAGES = {
    "Home.md": "# Home\n\n- [Guide](Glossary.md)\n",
    "_Sidebar.md": "# Contents\n\n- [Guide](Glossary.md)\n",
    "Glossary.md": "# Guide\n\nA page with no links.\n",
}


def _env():
    env = dict(os.environ)
    # The hook needs a Python 3.9 or later on PATH: the one running this test is one.
    env["PATH"] = str(Path(sys.executable).parent) + os.pathsep + env.get("PATH", "")
    env["GIT_TERMINAL_PROMPT"] = "0"
    env["GIT_CONFIG_GLOBAL"] = os.devnull
    return env


def _git(cwd, *args, check=True):
    identity = ["-c", "user.name=testuser", "-c", "user.email=testuser@example.com", "-c", "commit.gpgsign=false"]
    result = subprocess.run(
        ["git", *identity, *args], cwd=cwd, env=_env(), capture_output=True, text=True, check=False
    )
    if check and result.returncode != 0:
        raise AssertionError(f"git {' '.join(args)} failed:\n{result.stdout}\n{result.stderr}")
    return result


def _commit_all(repo, message):
    _git(repo, "add", "--all")
    _git(repo, "commit", "-m", message)


@pytest.fixture
def mock_repo(tmp_path):
    """A repo with clean docs, the checker and the hook installed, and a local bare `origin`."""
    origin = tmp_path / "origin.git"
    _git(tmp_path, "init", "--bare", str(origin))
    repo = tmp_path / "work"
    repo.mkdir()
    _git(repo, "init")
    _git(repo, "symbolic-ref", "HEAD", "refs/heads/main")
    _git(repo, "remote", "add", "origin", str(origin))

    (repo / "scripts").mkdir()
    for name in ("check_docs.py", "build_wiki.py"):
        shutil.copy(TEMPLATES / "scripts" / name, repo / "scripts" / name)
    (repo / "wiki").mkdir()
    for name, text in PAGES.items():
        (repo / "wiki" / name).write_bytes(text.encode("utf-8"))
    _commit_all(repo, "docs: add the wiki and the checker")

    hooks = Path(_git(repo, "rev-parse", "--git-path", "hooks").stdout.strip())
    hooks_dir = hooks if hooks.is_absolute() else repo / hooks
    hooks_dir.mkdir(parents=True, exist_ok=True)
    installed = hooks_dir / "pre-push"
    installed.write_bytes(HOOK_TEMPLATE.read_bytes())
    os.chmod(installed, 0o755)
    return repo, origin


def _origin_has_main(origin):
    return _git(origin, "rev-parse", "--verify", "--quiet", "refs/heads/main", check=False).returncode == 0


def test_push_fails_and_prints_the_problem_when_a_page_links_a_missing_page(mock_repo):
    repo, origin = mock_repo
    (repo / "wiki" / "Glossary.md").write_bytes(b"# Guide\n\nSee [the gap](missing.md).\n")
    _commit_all(repo, "docs: link a page that does not exist")

    result = _git(repo, "push", "origin", "main", check=False)

    assert result.returncode != 0
    assert "missing.md" in result.stdout + result.stderr
    assert "docs check failed" in result.stdout + result.stderr
    assert not _origin_has_main(origin)


def test_push_succeeds_when_the_docs_are_clean(mock_repo):
    repo, origin = mock_repo

    result = _git(repo, "push", "origin", "main", check=False)

    assert result.returncode == 0, result.stdout + result.stderr
    local = _git(repo, "rev-parse", "HEAD").stdout.strip()
    remote = _git(origin, "rev-parse", "refs/heads/main").stdout.strip()
    assert remote == local


def test_push_fails_and_names_no_verify_when_the_checker_is_missing(mock_repo):
    repo, origin = mock_repo
    _git(repo, "rm", "--quiet", "scripts/check_docs.py")
    _commit_all(repo, "chore: remove the checker")

    result = _git(repo, "push", "origin", "main", check=False)

    assert result.returncode != 0
    assert "--no-verify" in result.stdout + result.stderr
    assert not _origin_has_main(origin)


def test_no_verify_lets_the_push_through_when_the_checker_is_missing(mock_repo):
    repo, origin = mock_repo
    _git(repo, "rm", "--quiet", "scripts/check_docs.py")
    _commit_all(repo, "chore: remove the checker")

    result = _git(repo, "push", "--no-verify", "origin", "main", check=False)

    assert result.returncode == 0, result.stdout + result.stderr
    assert _origin_has_main(origin)


def _find_sh():
    found = shutil.which("sh")
    if found:
        return Path(found)
    git_dir = Path(shutil.which("git")).resolve().parent
    for candidate in (git_dir.parent / "usr" / "bin" / "sh.exe", git_dir.parent / "bin" / "sh.exe"):
        if candidate.is_file():
            return candidate
    return None


def test_no_python_3_9_or_later_blocks_the_push_and_names_no_verify(mock_repo, tmp_path):
    sh = _find_sh()
    if sh is None:
        pytest.skip("no sh found to run the hook")
    repo, _origin = mock_repo
    stubs = tmp_path / "stubs"
    stubs.mkdir()
    for name in ("python3", "python", "py"):
        (stubs / name).write_bytes(b"#!/bin/sh\nexit 1\n")
        os.chmod(stubs / name, 0o755)
    env = dict(os.environ)
    env["PATH"] = str(stubs) + os.pathsep + str(Path(shutil.which("git")).resolve().parent)

    result = subprocess.run(
        [str(sh), str(HOOK_TEMPLATE)], cwd=repo, env=env, capture_output=True, text=True, check=False
    )

    assert result.returncode == 1, result.stdout + result.stderr
    assert "no Python 3.9 or later" in result.stderr
    assert "--no-verify" in result.stderr


def test_template_hook_has_lf_endings_and_its_markers():
    data = HOOK_TEMPLATE.read_bytes()
    assert b"\r" not in data
    lines = data.decode("utf-8").split("\n")
    assert lines[0] == "#!/bin/sh"
    assert lines[1] == "# jois-init:docs begin"
    assert lines.count("# jois-init:docs begin") == 1
    assert lines.count("# jois-init:docs end") == 1
    assert lines.index("# jois-init:docs begin") < lines.index("# jois-init:docs end")
