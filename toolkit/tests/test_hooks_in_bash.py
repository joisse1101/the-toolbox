"""Runs the hooks of the commands and agents the way Claude Code does: bash first, then PowerShell.

Every call below is only text that a hook reads on standard input. Nothing runs the command it names.
"""

import json
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import NamedTuple

import pytest

from bash_finder import find_bash

TOOLKIT = Path(__file__).resolve().parents[1]
PREFIX = 'powershell -NoProfile -Command "'
# prints what bash hands to PowerShell, so no PowerShell has to start
FAKE_POWERSHELL = "powershell() { printf '%s' \"${@: -1}\"; }\n"
WORKERS = 4
TIMEOUT = 120  # seconds; a safety net for a loaded Windows machine

BASH = find_bash()
needs_bash = pytest.mark.skipif(BASH is None, reason="no bash found (on Windows: Git Bash)")
needs_powershell = pytest.mark.skipif(shutil.which("powershell") is None, reason="powershell is not on PATH")


class Call(NamedTuple):
    tool_input: dict
    blocked: bool


def blocked(command):
    return Call({"command": command}, True)


def allowed(command):
    return Call({"command": command}, False)


def blocked_file(file_path):
    return Call({"file_path": file_path}, True)


def allowed_file(file_path):
    return Call({"file_path": file_path}, False)


MERGE_CALLS = [
    blocked("gh pr merge 5"),
    blocked('"C:\\Program Files\\glab\\glab.exe" mr merge 5'),
    allowed("gh pr view 5"),
]
AGENT_CALLS = [blocked("git push origin mock"), blocked("rm -rf mock"), allowed("git status")]
BROWSER_CALLS = [
    *AGENT_CALLS,
    blocked("playwright-cli open http://127.0.0.1:8000/"),
    blocked("playwright-cli -s=mock open http://127.0.0.1:8000/"),
    blocked("playwright-cli --session mock open http://127.0.0.1:8000/"),
    blocked("npx --no -- playwright-cli open http://127.0.0.1:8000/"),
    blocked("playwright-cli open --config mock.json http://127.0.0.1:8000/"),
    blocked("playwright-cli open --config mock/headless-shell.json --browser=msedge http://127.0.0.1:8000/"),
    blocked("playwright-cli attach mock"),
    blocked("PLAYWRIGHT_MCP_BROWSER=msedge playwright-cli open --config mock/headless-shell.json mock.html"),
    blocked("echo mock\nplaywright-cli open http://127.0.0.1:8000/"),
    allowed("playwright-cli open --config ~/.claude/commands/jois-code/headless-shell.json mock.html"),
    allowed('npx --no -- playwright-cli open --config mock/headless-shell.json "http://127.0.0.1/?a=1&b=2"'),
    allowed("playwright-cli --version"),
    allowed("playwright-cli click e1"),
    allowed('playwright-cli eval "() => document.title"'),
    allowed("playwright-cli resize 390 844"),
    allowed("playwright-cli close"),
]
SLICE_CALLS = [
    blocked("git push origin mock"),
    blocked("node write-freeze.mjs mock-app"),
    allowed("node write-diagram.mjs mock-app --check"),
]
SCRATCH_CALLS = [blocked_file("mock/tasks.md"), allowed_file(".scratch/plan/mock/tasks.md")]

# A new hook needs an entry here, with a call it blocks and a call it allows.
CALLS = {
    "agents/code-validator.md Bash": BROWSER_CALLS,
    "agents/jois-worker.md Bash": [blocked("git commit -m mock"), blocked("gh pr view 1"), allowed("git status")],
    "agents/slice-drafter.md Bash": SLICE_CALLS,
    "agents/slice-drafter.md Write|Edit": SCRATCH_CALLS,
    "agents/slice-reader.md Bash": SLICE_CALLS,
    "agents/slice-reader.md Write|Edit": SCRATCH_CALLS,
    "agents/slice-verifier.md Bash": SLICE_CALLS,
    "agents/task-applier.md Bash": AGENT_CALLS,
    "agents/task-applier.md Edit|Write": [
        blocked_file("openspec/changes/mock/tasks.md"),
        blocked_file("C:\\mock\\slices\\mock\\tasks.md"),
        allowed_file("openspec/changes/mock/design.md"),
    ],
    "agents/test-runner.md Bash": AGENT_CALLS,
    "agents/ui-designer.md Bash": AGENT_CALLS,
    "agents/ui-reviewer.md Bash": BROWSER_CALLS,
    "commands/jois-code/triage.md Bash": [blocked("gh pr merge 5"), allowed("gh pr view 5")],
    "commands/jois-git/land.md Bash": [
        *MERGE_CALLS,
        blocked('git -C "my folder" push --force'),
        allowed("git -C sub push origin mock"),
    ],
    "commands/jois-git/update-pr.md Bash": MERGE_CALLS,
    "commands/jois-git/write-pr.md Bash": MERGE_CALLS,
    "commands/jois-git/write-release.md Bash": [
        blocked("gh release delete v1.2.0"),
        blocked('"C:\\Program Files\\glab\\glab.exe" release delete v1.2.0'),
        allowed("gh pr view 5"),
    ],
}


def _hooks_of(path):
    """(matcher, command) of each hook in the frontmatter, with a folded command joined into one line."""
    lines = path.read_text(encoding="utf-8").split("---", 2)[1].splitlines()
    matcher = ""
    for number, line in enumerate(lines):
        key, _, value = line.strip().removeprefix("- ").partition(":")
        value = value.strip()
        if key == "matcher":
            matcher = value
        if key != "command":
            continue
        if value.startswith((">", "|")):
            indent = len(line) - len(line.lstrip())
            body = []
            for following in lines[number + 1 :]:
                if following.strip() and len(following) - len(following.lstrip()) <= indent:
                    break
                body.append(following.strip())
            value = " ".join(body).strip()
        yield matcher, value


def _find_hooks():
    hooks = {}
    for folder in ("commands", "agents"):
        for path in sorted((TOOLKIT / folder).rglob("*.md")):
            for matcher, command in _hooks_of(path):
                name = f"{path.relative_to(TOOLKIT).as_posix()} {matcher}"
                # a second hook for one matcher would hide the first from the tests
                while name in hooks:
                    name += " again"
                hooks[name] = command
    return hooks


HOOKS = _find_hooks()
CASES = [(name, number) for name in HOOKS for number in range(len(CALLS.get(name, [])))]


def test_hooks_are_found():
    assert HOOKS


@pytest.mark.parametrize("name", sorted({*HOOKS, *CALLS}))
def test_every_hook_has_a_blocked_and_an_allowed_call(name):
    assert name in HOOKS, f"{name} has calls in CALLS but no hook"
    assert {call.blocked for call in CALLS.get(name, [])} == {True, False}, f"give {name} its calls in CALLS"


def _write_script(path, text):
    """Bash reads the script from a file: on Windows a `-c` argument loses backslashes before bash sees it."""
    path.write_bytes(text.encode("utf-8"))
    return path.as_posix()


@needs_bash
@pytest.mark.parametrize("name", HOOKS)
def test_bash_hands_the_hook_over_unchanged(name, tmp_path):
    hook = HOOKS[name]
    assert hook.startswith(PREFIX) and hook.endswith('"'), f"{name}: write the hook as {PREFIX}...\""

    script = _write_script(tmp_path / "hook.sh", FAKE_POWERSHELL + hook)
    result = subprocess.run([BASH, script], capture_output=True, timeout=TIMEOUT)

    assert result.stdout.decode("utf-8") == hook[len(PREFIX) : -1], f"bash changes the hook of {name}"


def _run_hook(case, script, cwd):
    name, number = case
    tool_call = json.dumps({"cwd": str(cwd), "tool_input": CALLS[name][number].tool_input})
    return subprocess.run(
        [BASH, script],
        input=tool_call.encode("utf-8"),
        cwd=cwd,
        capture_output=True,
        timeout=TIMEOUT,
    )


@pytest.fixture(scope="session")
def hook_runs(tmp_path_factory):
    """Every call, run once and a few at a time, because each PowerShell start takes about a second."""
    cwd = tmp_path_factory.mktemp("hook-runs")
    scripts = {name: _write_script(cwd / f"hook{number}.sh", hook) for number, (name, hook) in enumerate(HOOKS.items())}
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        return dict(zip(CASES, pool.map(lambda case: _run_hook(case, scripts[case[0]], cwd), CASES)))


@needs_bash
@needs_powershell
@pytest.mark.parametrize("name,number", CASES)
def test_hook_blocks_or_allows_the_call(hook_runs, name, number):
    call = CALLS[name][number]
    result = hook_runs[name, number]
    error = result.stderr.decode("utf-8", errors="replace")

    if call.blocked:
        # a hook that PowerShell cannot parse also fails, so ask for its own exit code and message
        assert result.returncode == 2, f"{name} lets {call.tool_input} through: {error}"
        assert Path(name.split()[0]).stem in error
    else:
        assert result.returncode == 0, f"{name} blocks {call.tool_input}: {error}"
