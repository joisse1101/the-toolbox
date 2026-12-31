"""Runs the wait scripts of land.md in bash against a stub gh or glab."""

import os
import re
import shutil
import subprocess
import sys
import time
from dataclasses import dataclass
from pathlib import Path

import pytest

LAND = Path(__file__).resolve().parents[1] / "commands" / "jois-git" / "land.md"
END_TIMEOUT = 90  # seconds; a safety net, far above the 30 polls of a loaded Windows machine
WAITING_POLLS = 3
STOPPED = 99
# Stands in for `sleep`, so no process starts for it. It also ends a wait that has to be ended: killing
# the process tree can miss a Git Bash child on Windows, which would leave the loop running.
FAKE_SLEEP = f'sleep() {{ [ ! -e "$STUB_DIR/stop" ] && [ "$SECONDS" -lt {END_TIMEOUT} ] || exit {STOPPED}; }}\n'
HOSTS = ["github", "gitlab"]


def _find_bash():
    if sys.platform != "win32":
        return shutil.which("bash")
    # plain `bash` resolves to WSL on Windows, so take the one that ships with git
    git = shutil.which("git")
    if git is None:
        return None
    for parent in Path(git).resolve().parents[1:3]:
        candidate = parent / "bin" / "bash.exe"
        if candidate.is_file():
            return str(candidate)
    return None


BASH = _find_bash()
pytestmark = pytest.mark.skipif(BASH is None, reason="no bash found (on Windows: Git Bash)")


def _script(host):
    watch = LAND.read_text(encoding="utf-8").split("\n## Watch\n", 1)[1].split("\n## Resolve a conflict\n", 1)[0]
    blocks = re.findall(r"```bash\n(.*?)```", watch, re.DOTALL)
    call = {"github": "gh pr list", "gitlab": "mr list"}[host]
    return next(b for b in blocks if call in b)


def _listing(host, *numbers):
    """A stub reply that prints these open requests the way the host's call does."""
    if host == "github":
        return "".join(f"echo {n}\n" for n in numbers)
    link = "https://gitlab.example.com/mock/app/-/merge_requests"
    items = ",".join(f'{{"id":{900 + n},"iid":{n},"title":"mock","web_url":"{link}/{n}"}}' for n in numbers)
    return f"echo '[{items}]'\n"


def _failure(text="error: HTTP 502"):
    return f"echo '{text}'\nexit 1\n"


@dataclass
class Stub:
    """A fake gh and glab. `replies[i]` answers poll i, `default` answers every other one."""

    folder: Path

    def write(self, default, replies=None, name="bin"):
        bin_dir = self.folder / name
        bin_dir.mkdir(parents=True, exist_ok=True)
        for number, reply in {"": default, **(replies or {})}.items():
            (self.folder / f"reply{number}").write_text(reply, encoding="utf-8", newline="\n")
        program = (
            "#!/bin/sh\n"
            # built-ins only: every extra process costs time on Windows
            'echo poll >> "$STUB_DIR/calls"\n'
            "n=0\n"
            'while read -r _; do n=$((n + 1)); done < "$STUB_DIR/calls"\n'
            'if [ -f "$STUB_DIR/reply$n" ]; then . "$STUB_DIR/reply$n"; else . "$STUB_DIR/reply"; fi\n'
        )
        for tool in ("gh", "glab"):
            path = bin_dir / tool
            path.write_text(program, encoding="utf-8", newline="\n")
            path.chmod(0o755)
        return bin_dir

    def polls(self):
        calls = self.folder / "calls"
        return len(calls.read_text(encoding="utf-8").split()) if calls.exists() else 0

    def start(self, host, numbers="52 56", glab="glab"):
        script = _script(host)
        assert "sleep 60" in script
        for placeholder, value in {"<numbers>": numbers, "<user>": "testuser", "<glab>": glab}.items():
            script = script.replace(placeholder, value)
        # set inside bash, so that no real gh or glab can come first
        script = 'PATH="$(cd "$STUB_DIR/bin" && pwd):$PATH"\n' + FAKE_SLEEP + script
        env = {
            **os.environ,
            "STUB_DIR": self.folder.as_posix(),
            "GH_CONFIG_DIR": str(self.folder / "gh-config"),
            "GLAB_CONFIG_DIR": str(self.folder / "glab-config"),
        }
        return subprocess.Popen(
            [BASH, "-c", script],
            cwd=self.folder,
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )


def _end(stub, process):
    """The exit code and output of a wait, which is told to stop when it does not end by itself."""
    try:
        output, _ = process.communicate(timeout=END_TIMEOUT)
    except subprocess.TimeoutExpired:
        (stub.folder / "stop").touch()
        output, _ = process.communicate(timeout=END_TIMEOUT)
    return process.returncode, output.strip()


def _assert_keeps_waiting(stub, process):
    deadline = time.monotonic() + END_TIMEOUT
    while stub.polls() < WAITING_POLLS and process.poll() is None and time.monotonic() < deadline:
        time.sleep(0.05)
    (stub.folder / "stop").touch()

    assert _end(stub, process) == (STOPPED, "")
    assert stub.polls() >= WAITING_POLLS


@pytest.fixture
def stub(tmp_path):
    return Stub(tmp_path)


@pytest.mark.parametrize("host", HOSTS)
def test_wait_ends_with_the_number_when_a_request_leaves_the_list(stub, host):
    stub.write(_listing(host, 56), {1: _listing(host, 52, 56)})

    code, output = _end(stub, stub.start(host))

    assert (code, output) == (0, "left the open list: 52")
    assert stub.polls() == 2


@pytest.mark.parametrize("host", HOSTS)
def test_wait_ends_when_the_list_is_empty(stub, host):
    stub.write(_listing(host))

    assert _end(stub, stub.start(host)) == (0, "left the open list: 52")


@pytest.mark.parametrize("host", HOSTS)
def test_wait_goes_on_while_the_list_is_unchanged(stub, host):
    stub.write(_listing(host, 52, 56))

    _assert_keeps_waiting(stub, stub.start(host))


@pytest.mark.parametrize("host", HOSTS)
def test_wait_goes_on_after_one_failed_read_and_a_good_one(stub, host):
    stub.write(_listing(host, 52, 56), {1: _failure()})

    _assert_keeps_waiting(stub, stub.start(host))


@pytest.mark.parametrize("host", HOSTS)
def test_wait_ends_with_the_last_error_after_30_failed_reads(stub, host):
    stub.write(_failure(), {30: _failure("error: last one")})

    assert _end(stub, stub.start(host)) == (1, "host not reached: error: last one")
    assert stub.polls() == 30


def test_a_good_read_resets_the_count_of_failed_reads(stub):
    stub.write(_failure(), {16: _listing("github", 52), 32: _listing("github")})

    assert _end(stub, stub.start("github", numbers="52")) == (0, "left the open list: 52")
    assert stub.polls() == 32


def test_gitlab_wait_runs_a_glab_path_with_spaces(stub):
    stub.write(_failure())  # the glab on PATH must not be the one that answers
    elsewhere = stub.folder / "Program Files"
    elsewhere.mkdir()
    glab = elsewhere / "glab"
    glab.write_text(f"#!/bin/sh\n{_listing('gitlab', 56)}", encoding="utf-8", newline="\n")
    glab.chmod(0o755)

    assert _end(stub, stub.start("gitlab", glab=glab.as_posix())) == (0, "left the open list: 52")


def test_gitlab_milestone_with_the_same_number_does_not_hide_a_merge(stub):
    milestone = '"milestone":{"id":7,"iid":52,"web_url":"https://gitlab.example.com/mock/app/-/milestones/52"}'
    stub.write(_listing("gitlab", 56).replace('"title":"mock"', f'"title":"mock",{milestone}'))

    assert _end(stub, stub.start("gitlab")) == (0, "left the open list: 52")


def test_gitlab_reply_without_request_links_is_a_failed_read_and_not_a_merge(stub):
    stub.write("echo '[{\"number\":52}]'\n")

    code, output = _end(stub, stub.start("gitlab"))

    assert code == 1
    assert output.startswith("host not reached:")
