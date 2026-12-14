"""Reports whether the blocks `/jois-init:opsx` and `/jois-init:docs` manage in a project still match the templates.

Usage: python check_init.py <project folder> <opsx|docs>

Prints one JSON object, `{"command", "status", "blocks": [{"file", "section", "state"}]}`, and exits 0.
A bad argument prints a message on standard error, prints no report and exits non-zero.

Read-only: it writes no file and calls no model or network service. The only commands it runs are the
read-only `git remote get-url origin` and `git rev-parse --git-path hooks`. Standard library only.
The templates are read from the skill folder that holds this `check/` folder, so an installed copy
checks against the templates installed with it. This folder is never copied into a project.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent

COMMANDS = ("opsx", "docs")
NEEDS_FOLDER = {"opsx": "openspec", "docs": "wiki"}

HOST_GITHUB = "github"
HOST_GITLAB = "gitlab"
HOST_UNKNOWN = "unknown"
BOTH_HOSTS = "both"

KIND_WHOLE_FILE = "whole-file"
KIND_SHARED = "shared"

STATUS_NOT_APPLICABLE = "not-applicable"
STATUS_NOT_SET_UP = "not-set-up"
STATUS_OUTDATED = "outdated"
STATUS_UP_TO_DATE = "up-to-date"

STATE_CURRENT = "current"
STATE_STALE = "stale"
STATE_MISSING = "missing"

CONFIG = "openspec/config.yaml"
HOOK_TEMPLATE = "hooks/pre-push"
GIT_TIMEOUT_SECONDS = 10

MARKER_RE = re.compile(r"^[ \t]*(?:#|<!--)[ \t]?jois-init:(docs|opsx) (begin|end)(?!\w)")
KEY_RE = re.compile(r"""^\s*([\w.-]+|"[^"]*"|'[^']*')\s*:\s*(?:#.*)?$""")
HTTPS_HOST_RE = re.compile(r"^[A-Za-z][\w+.-]*://(?:[^@/]*@)?([^/:@]+)")
SCP_HOST_RE = re.compile(r"^(?:[^@/\s]+@)?([^:/\s]+):")


@dataclass(frozen=True)
class Expected:
    """One block a project may hold: its template, command, target, YAML list, host and kind."""

    template: str
    command: str
    target: str
    section: str | None
    host: str
    kind: str


@dataclass(frozen=True)
class Block:
    """A block found in a file: the lines between its markers and the indent of its begin marker."""

    lines: list[str]
    begin_index: int
    indent: str


def _docs(template: str, host: str, kind: str, target: str | None = None, section: str | None = None) -> Expected:
    return Expected(template, "docs", target or template, section, host, kind)


def _opsx(template: str, section: str) -> Expected:
    return Expected(template, "opsx", CONFIG, section, BOTH_HOSTS, KIND_SHARED)


# The table of expected blocks. Every template in the skill that holds a `jois-init:` begin marker line
# has one row here; a toolkit test fails when a marked template has no row or a row names no file.
EXPECTED: tuple[Expected, ...] = (
    _opsx("opsx/openspec-opsx-apply-guidance.yml", "operations.apply.guidance"),
    _opsx("opsx/openspec-opsx-archive-guidance.yml", "operations.archive.guidance"),
    _docs("scripts/check_docs.py", BOTH_HOSTS, KIND_WHOLE_FILE),
    _docs("scripts/build_wiki.py", BOTH_HOSTS, KIND_WHOLE_FILE),
    _docs("scripts/tests/test_check_docs.py", BOTH_HOSTS, KIND_WHOLE_FILE),
    _docs("scripts/tests/test_build_wiki.py", BOTH_HOSTS, KIND_WHOLE_FILE),
    _docs("scripts/publish_wiki.py", HOST_GITLAB, KIND_WHOLE_FILE),
    _docs("scripts/tests/test_publish_wiki.py", HOST_GITLAB, KIND_WHOLE_FILE),
    _docs("workflows/docs-check.yml", HOST_GITHUB, KIND_WHOLE_FILE, target=".github/workflows/docs-check.yml"),
    _docs("workflows/wiki-publish.yml", HOST_GITHUB, KIND_WHOLE_FILE, target=".github/workflows/wiki-publish.yml"),
    # The hook target is the hooks folder git names, so it is resolved at run time (see HOOK_TEMPLATE).
    _docs(HOOK_TEMPLATE, HOST_GITLAB, KIND_WHOLE_FILE),
    _docs("claude-md-routing.md", HOST_GITHUB, KIND_SHARED, target="CLAUDE.md"),
    _docs("claude-md-routing-gitlab.md", HOST_GITLAB, KIND_SHARED, target="CLAUDE.md"),
    _docs("wiki/Writing-The-Docs.md", BOTH_HOSTS, KIND_SHARED),
    _docs("openspec-proposal-rules.yml", BOTH_HOSTS, KIND_SHARED, target=CONFIG, section="rules.proposal"),
    _docs("openspec-tasks-rules.yml", BOTH_HOSTS, KIND_SHARED, target=CONFIG, section="rules.tasks"),
    _docs("openspec-apply-guidance.yml", BOTH_HOSTS, KIND_SHARED, target=CONFIG, section="operations.apply.guidance"),
    _docs("openspec-archive-guidance.yml", BOTH_HOSTS, KIND_SHARED, target=CONFIG, section="operations.archive.guidance"),
)


def _read_text(path: Path) -> str | None:
    """The file's text with LF line endings, or None when it is not a readable file."""
    if not path.is_file():
        return None
    try:
        return path.read_bytes().decode("utf-8", errors="replace").replace("\r\n", "\n")
    except OSError:
        return None


def _git(project: Path, *args: str) -> str | None:
    """Output of a read-only git query run in the project, or None when it fails."""
    env = {**os.environ, "GIT_TERMINAL_PROMPT": "0", "GIT_OPTIONAL_LOCKS": "0"}
    try:
        done = subprocess.run(
            ["git", "-C", str(project), *args],
            capture_output=True,
            text=True,
            stdin=subprocess.DEVNULL,
            env=env,
            timeout=GIT_TIMEOUT_SECONDS,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    if done.returncode != 0:
        return None
    return done.stdout.strip() or None


def classify_host(url: str | None) -> str:
    """The host rules of `/jois-init:docs`: github.com is GitHub, a name containing gitlab is GitLab."""
    if not url:
        return HOST_UNKNOWN
    match = HTTPS_HOST_RE.match(url) or SCP_HOST_RE.match(url)
    if not match:
        return HOST_UNKNOWN
    name = match.group(1).lower()
    if name == "github.com":
        return HOST_GITHUB
    if "gitlab" in name:
        return HOST_GITLAB
    return HOST_UNKNOWN


def find_blocks(text: str, command: str) -> list[Block]:
    """The blocks of one command: lines strictly between a begin marker line and the next end marker line."""
    lines = text.split("\n")
    blocks: list[Block] = []
    index = 0
    while index < len(lines):
        match = MARKER_RE.match(lines[index])
        if not (match and match.group(1) == command and match.group(2) == "begin"):
            index += 1
            continue
        end = _next_end(lines, index, command)
        if end is None:
            index += 1
            continue
        indent = lines[index][: len(lines[index]) - len(lines[index].lstrip(" \t"))]
        blocks.append(Block(lines[index + 1 : end], index, indent))
        index = end + 1
    return blocks


def _next_end(lines: list[str], begin: int, command: str) -> int | None:
    for index in range(begin + 1, len(lines)):
        match = MARKER_RE.match(lines[index])
        if match and match.group(1) == command and match.group(2) == "end":
            return index
    return None


def has_begin_marker(text: str, command: str) -> bool:
    for line in text.split("\n"):
        match = MARKER_RE.match(line)
        if match and match.group(1) == command and match.group(2) == "begin":
            return True
    return False


def normalise(lines: list[str]) -> list[str]:
    """Drop trailing blank lines and the indent common to the non-blank lines; blank lines become empty."""
    kept = [line if line.strip() else "" for line in lines]
    while kept and not kept[-1]:
        kept.pop()
    indents = [len(line) - len(line.lstrip(" \t")) for line in kept if line]
    common = min(indents, default=0)
    return [line[common:] for line in kept]


def yaml_section(lines: list[str], begin_index: int) -> str | None:
    """The dotted keys of the mappings that hold the line at begin_index, found from earlier lines."""
    keys: list[str] = []
    limit = len(lines[begin_index]) - len(lines[begin_index].lstrip(" \t"))
    for index in range(begin_index - 1, -1, -1):
        line = lines[index]
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or stripped.startswith("- ") or stripped == "-":
            continue
        indent = len(line) - len(line.lstrip(" \t"))
        key = KEY_RE.match(line)
        if indent < limit and key:
            keys.append(key.group(1).strip("\"'"))
            limit = indent
            if indent == 0:
                break
    return ".".join(reversed(keys)) if keys else None


def _template_block(entry: Expected) -> list[str]:
    path = SKILL_DIR / entry.template
    text = _read_text(path)
    if text is None:
        raise FileNotFoundError(f"template not found: {entry.template}")
    blocks = find_blocks(text, entry.command)
    if not blocks:
        raise ValueError(f"template has no {entry.command} markers: {entry.template}")
    return normalise(blocks[0].lines)


def _entry_state(entry: Expected, text: str | None) -> str:
    """The state of one expected block in the target file's text (None when the file is absent)."""
    missing = STATE_STALE if entry.kind == KIND_WHOLE_FILE and text is not None else STATE_MISSING
    if text is None:
        return STATE_MISSING
    blocks = find_blocks(text, entry.command)
    if entry.section is not None:
        lines = text.split("\n")
        blocks = [block for block in blocks if yaml_section(lines, block.begin_index) == entry.section]
    if not blocks:
        return missing
    return STATE_CURRENT if normalise(blocks[0].lines) == _template_block(entry) else STATE_STALE


def _hook_target(project: Path) -> str | None:
    """The hook file as git prints its folder: relative to the project when git prints a relative path."""
    folder = _git(project, "rev-parse", "--git-path", "hooks")
    return f"{folder.replace(chr(92), '/')}/pre-push" if folder else None


def _resolve(project: Path, target: str) -> Path:
    return Path(target) if Path(target).is_absolute() else project / target


def _expected_blocks(project: Path, command: str, host: str) -> list[tuple[Expected, str]]:
    """The entries to check, each with the target path to report, after the host and presence rules."""
    config_exists = (project / CONFIG).is_file()
    chosen: list[tuple[Expected, str]] = []
    for entry in EXPECTED:
        if entry.command != command:
            continue
        if entry.host != BOTH_HOSTS and entry.host != host:
            continue
        target = _hook_target(project) if entry.template == HOOK_TEMPLATE else entry.target
        if target is None:
            continue
        in_config = entry.target == CONFIG
        if command == "docs" and in_config and not config_exists:
            continue
        if entry.kind == KIND_WHOLE_FILE and not _resolve(project, target).is_file():
            continue
        chosen.append((entry, target))
    return chosen


def build_report(project: Path, command: str) -> dict[str, object]:
    if not (project / NEEDS_FOLDER[command]).is_dir():
        return {"command": command, "status": STATUS_NOT_APPLICABLE, "blocks": []}
    host = HOST_UNKNOWN
    if command == "docs":
        host = classify_host(_git(project, "remote", "get-url", "origin"))
    blocks: list[dict[str, object]] = []
    any_marker = False
    for entry, target in _expected_blocks(project, command, host):
        text = _read_text(_resolve(project, target))
        any_marker = any_marker or (text is not None and has_begin_marker(text, command))
        blocks.append({"file": target, "section": entry.section, "state": _entry_state(entry, text)})
    return {"command": command, "status": _status(blocks, any_marker), "blocks": blocks}


def _status(blocks: list[dict[str, object]], any_marker: bool) -> str:
    if not any_marker:
        return STATUS_NOT_SET_UP
    if any(block["state"] != STATE_CURRENT for block in blocks):
        return STATUS_OUTDATED
    return STATUS_UP_TO_DATE


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Check a project's jois-init blocks against the templates.")
    parser.add_argument("project", type=Path, help="the project folder")
    parser.add_argument("command", choices=COMMANDS, help="the init command whose blocks to check")
    args = parser.parse_args(argv)
    if not args.project.is_dir():
        parser.error(f"project folder not found: {args.project}")
    print(json.dumps(build_report(args.project, args.command), indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
