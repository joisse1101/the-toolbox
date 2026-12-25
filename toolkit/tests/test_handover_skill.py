"""skills/jois-session-handover: what Claude Code and the save_handover MCP tool rely on in it."""

from pathlib import Path

import pytest

SKILL = Path(__file__).resolve().parents[1] / "skills" / "jois-session-handover" / "SKILL.md"

# The five sections of a handover, in the order the skill must keep.
SECTIONS = ["## Goal", "## Done", "## Open decisions", "## Next step", "## Files touched"]


def _parts():
    _, frontmatter, body = SKILL.read_text(encoding="utf-8").split("---\n", 2)
    return frontmatter.splitlines(), body


def test_the_frontmatter_names_the_skill_and_keeps_claude_from_starting_it():
    frontmatter, _ = _parts()
    assert "name: jois-session-handover" in frontmatter
    assert "disable-model-invocation: true" in frontmatter
    assert any(line.startswith("argument-hint:") for line in frontmatter)


@pytest.mark.parametrize(
    "name", ["${CLAUDE_SESSION_ID}", "$ARGUMENTS", "save_handover", "`session_id`", "`file_name`", "`note`", "MEMORY.md"]
)
def test_the_body_uses_the_session_id_the_note_and_the_tool(name):
    assert name in _parts()[1]


def test_the_handover_file_has_the_five_sections_in_order():
    assert [line for line in _parts()[1].splitlines() if line in SECTIONS] == SECTIONS


def test_the_file_name_and_length_fit_what_save_handover_accepts():
    body = _parts()[1]
    assert "`handover-<slug>-<first 8 characters of the session id>.md`" in body
    assert "under 8000 characters" in body


def test_the_skill_names_itself_only_by_its_own_command():
    text = SKILL.read_text(encoding="utf-8")
    assert "/handover" not in text


def test_the_name_line_of_the_handover_file_reads_as_one_yaml_value():
    """Requirement: The handover file has a fixed form."""
    [line] = [line for line in _parts()[1].splitlines() if line.startswith("name:")]
    value = line.removeprefix("name:").strip()
    is_quoted = len(value) > 1 and value.startswith('"') and value.endswith('"')
    assert is_quoted or ": " not in value


def test_the_body_searches_for_an_unloaded_tool_before_calling_it_missing():
    """Requirement: The handover is saved to the Ledger."""
    assert "before you call it missing, search your on-demand tools" in _parts()[1]


def test_the_body_says_the_command_allows_the_two_files_outside_the_project():
    """Requirement: The skill touches nothing else."""
    permission = (
        "The user's command allows finding the memory folder and writing these two files, "
        "and nothing else outside the project."
    )
    assert permission in _parts()[1]
