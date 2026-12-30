"""skills/jois-session-status: the fixed text that the session-status-report spec relies on."""

from pathlib import Path

SKILL = Path(__file__).resolve().parents[1] / "skills" / "jois-session-status" / "SKILL.md"

# The parts of the report, in the order the spec fixes.
PARTS = ["**Goal**", "**Needs you**", "**Sub-sessions**", "**Slices**", "**Planning**", "**OpenSpec changes**", "**Next step**"]

# The skill loads at each use, so it has to stay short.
MAX_BODY_LINES = 70


def _parts():
    _, frontmatter, body = SKILL.read_text(encoding="utf-8").split("---\n", 2)
    return frontmatter.splitlines(), body


def test_the_frontmatter_keeps_claude_from_starting_the_skill():
    """Requirement: Only the user starts the report."""
    frontmatter, _ = _parts()
    assert "name: jois-session-status" in frontmatter
    assert "disable-model-invocation: true" in frontmatter
    assert 'argument-hint: "[names]"' in frontmatter


def test_the_parts_of_the_report_stand_in_order():
    """Requirement: The report has fixed parts in a fixed order."""
    lines = _parts()[1].splitlines()
    found = [part for line in lines for part in PARTS if line.split(". ", 1)[-1].startswith(part)]
    assert found == PARTS


def test_the_body_covers_the_project_when_the_names_of_the_session_are_unknown():
    """Requirement: The report covers this session."""
    assert "say that the report covers the whole project" in _parts()[1]


def test_the_body_forbids_an_agent_and_opening_a_file():
    """Requirement: The facts come from a script."""
    assert "Start no agent, open no file" in _parts()[1]


def test_the_only_allowed_tool_is_the_script():
    """Requirement: The report changes nothing."""
    assert "allowed-tools: Bash(node *read-status.mjs*)" in _parts()[0]


def test_the_body_follows_git_on_a_conflict():
    """Requirement: Git wins over the conversation."""
    assert "show the script's state and name the difference in one line" in _parts()[1]


def test_the_body_names_a_missing_source_and_does_not_guess():
    """Requirement: Missing sources are named."""
    assert "Say in one line which source could not be read and why" in _parts()[1]
    assert "never guess" in _parts()[1]


def test_the_body_moves_next_to_an_agreed_order():
    """Requirement: Planning shows what is planned and what is next."""
    assert "agreed order, move `next` to the first open item of that order" in _parts()[1]


def test_the_body_is_short():
    """Requirement: The facts come from a script."""
    assert len(_parts()[1].splitlines()) < MAX_BODY_LINES
