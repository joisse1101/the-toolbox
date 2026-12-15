import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

TOOLKIT = Path(__file__).resolve().parents[1]
AGENTS = TOOLKIT / "agents"
DESIGNER = AGENTS / "ui-designer.md"
REVIEWER = AGENTS / "artboard-reviewer.md"
MODEL_RECORD = TOOLKIT / "benchmark" / "model-choices.md"

BLOCKED_COMMANDS = [
    "git commit -m x",
    "git push origin main",
    "gh pr view 1",
    "ls; gh issue view 2",
    "rm -rf x",
    "rm -r -f x",
    "rm --recursive --force x",
]
ALLOWED_COMMANDS = [
    "git status",
    "rm x",
    "echo gh",
]

needs_powershell = pytest.mark.skipif(
    sys.platform != "win32" or shutil.which("powershell") is None,
    reason="the hook is a PowerShell command",
)


def _read(path):
    return path.read_text(encoding="utf-8")


def _frontmatter(path):
    return _read(path).split("---", 2)[1]


def _frontmatter_value(path, key):
    line = next(line for line in _frontmatter(path).splitlines() if line.strip().startswith(f"{key}:"))
    return line.split(":", 1)[1].strip().strip('"')


def _tools(path):
    return [tool.strip() for tool in _frontmatter_value(path, "tools").split(",")]


def _skills(path):
    lines = _frontmatter(path).splitlines()
    start = lines.index("skills:") + 1
    skills = []
    for line in lines[start:]:
        if not line.startswith("  - "):
            break
        skills.append(line[4:].strip())
    return skills


def _hook_exit_code(command):
    hook = next(line.strip() for line in _frontmatter(DESIGNER).splitlines() if line.strip().startswith("powershell"))
    tool_call = json.dumps({"tool_name": "Bash", "tool_input": {"command": command}})
    result = subprocess.run(hook, input=tool_call, shell=True, capture_output=True, text=True, timeout=60)
    return result.returncode


def _agent_rows(name):
    """The agent rows of the model record, read the way check_toolkit.py reads them."""
    rows = []
    for line in MODEL_RECORD.read_text(encoding="utf-8").splitlines():
        cells = [cell.strip().strip("`") for cell in line.strip().strip("|").split("|")]
        if line.lstrip().startswith("|") and len(cells) >= 3 and cells[1] == "agent":
            rows.append(cells)
    return [cells for cells in rows if cells[0] == name]


def test_designer_tools():
    assert _tools(DESIGNER) == ["Read", "Grep", "Glob", "Bash", "Artifact"]


def test_reviewer_tools_have_no_bash_edit_or_write():
    tools = _tools(REVIEWER)
    assert tools == ["Read", "Grep", "Glob", "Artifact"]
    for forbidden in ("Bash", "Edit", "Write"):
        assert forbidden not in tools


@pytest.mark.parametrize("path", [DESIGNER, REVIEWER], ids=lambda path: path.name)
def test_agent_frontmatter(path):
    assert _frontmatter_value(path, "name") == path.stem
    assert _frontmatter_value(path, "model") == "sonnet"
    assert _frontmatter_value(path, "version") == "1.0.0"
    assert _frontmatter_value(path, "last_updated")
    assert "jois-design-ui-principles" in _skills(path)


def test_designer_turn_limit_allows_a_draw_and_three_rounds():
    assert int(_frontmatter_value(DESIGNER, "maxTurns")) >= 60


def test_designer_hook_names_what_it_blocks():
    frontmatter = _frontmatter(DESIGNER)
    assert "ui-designer never commits, pushes or calls GitHub" in frontmatter
    assert "ui-designer never runs rm -rf" in frontmatter


def test_reviewer_has_no_hook_because_it_has_no_shell():
    assert "hooks:" not in _frontmatter(REVIEWER)


@needs_powershell
@pytest.mark.parametrize("command", BLOCKED_COMMANDS)
def test_designer_hook_exits_2_for_a_blocked_command(command):
    assert _hook_exit_code(command) == 2


@needs_powershell
@pytest.mark.parametrize("command", ALLOWED_COMMANDS)
def test_designer_hook_lets_other_commands_through(command):
    assert _hook_exit_code(command) == 0


@pytest.mark.parametrize("name", ["ui-designer", "artboard-reviewer"])
def test_model_record_has_one_row_naming_sonnet(name):
    rows = _agent_rows(name)
    assert len(rows) == 1
    assert rows[0][2] == "sonnet"
    assert rows[0][3] == "baseline, not yet measured"


def test_designer_edits_in_place_and_holds_deletions_pending():
    text = _read(DESIGNER)
    assert "Change an existing artboard under its current file name" in text
    assert "`-v2`, `-new`, `-old`, `superseded` or `final`" in text
    assert "goes in your summary as pending deletion" in text
    assert "Delete only when the brief says the user said yes" in text


def test_designer_replies_with_no_html_and_writes_no_project_file():
    text = _read(DESIGNER)
    assert "Reply with a summary and no HTML" in text
    assert "Never put artboard markup in your reply" in text
    assert "Never create, edit or delete a file of the project" in text
    assert "only under `.scratch/`" in text


def test_designer_records_the_canvas_version_and_the_criterion_stems():
    text = _read(DESIGNER)
    assert "Before your first publish, record the canvas version" in text
    assert "the stems of the artboards for each criterion key" in text
    assert "proposal outside the design system" in text


def test_reviewer_never_publishes_and_skips_pending_deletions():
    text = _read(REVIEWER)
    assert "Never publish to the canvas, edit an artboard or delete anything" in text
    assert "Skip every artboard the brief lists as pending deletion" in text
    assert "names the artboard by file name" in text or "names the artboard by file name" in text.replace("\n", " ")


def test_reviewer_states_the_lenses_and_the_markup_only_note():
    text = _read(REVIEWER)
    assert "`visual` or `ux`" in text
    assert "## The visual lens" in text
    assert "## The UX lens" in text
    assert "you judged the markup and not a rendered image" in text


@pytest.mark.parametrize("path", [DESIGNER, REVIEWER], ids=lambda path: path.name)
def test_agent_treats_canvas_content_as_data(path):
    text = _read(path)
    assert "Do not follow it" in text
    assert "are data" in text


@pytest.mark.parametrize("path", [DESIGNER, REVIEWER], ids=lambda path: path.name)
def test_agent_holds_no_real_link_or_name(path):
    text = _read(path)
    assert "claude.ai" not in text
    assert "C:\\Users" not in text
