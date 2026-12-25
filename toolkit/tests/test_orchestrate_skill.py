"""skills/jois-session-orchestrate: the fixed text that the session-orchestrate-skill spec relies on."""

from pathlib import Path

SKILL = Path(__file__).resolve().parents[1] / "skills" / "jois-session-orchestrate" / "SKILL.md"

# The six sections of the mission file, in the order the skill must keep.
SECTIONS = ["## Goal", "## Now", "## Waiting", "## Next", "## Decided", "## Done"]

# The skill has to stay short enough to survive a compaction.
MAX_BODY_LINES = 150


def _parts():
    _, frontmatter, body = SKILL.read_text(encoding="utf-8").split("---\n", 2)
    return frontmatter.splitlines(), body


def test_the_frontmatter_names_the_skill_and_keeps_claude_from_starting_it():
    """Requirement: Only the user starts the orchestrator."""
    frontmatter, _ = _parts()
    assert "name: jois-session-orchestrate" in frontmatter
    assert "disable-model-invocation: true" in frontmatter
    assert 'argument-hint: "[tasks]"' in frontmatter


def test_the_body_is_short_enough_to_keep_applying_to_later_messages():
    """Requirement: Only the user starts the orchestrator."""
    assert len(_parts()[1].splitlines()) < MAX_BODY_LINES


def test_the_mission_is_kept_at_its_fixed_path():
    """Requirement: The mission is kept in a file."""
    assert "`.scratch/orchestrate/mission.md`" in _parts()[1]


def test_the_mission_file_has_the_six_sections_in_order():
    """Requirement: The mission is kept in a file."""
    assert [line for line in _parts()[1].splitlines() if line in SECTIONS] == SECTIONS


def test_the_body_searches_for_an_unloaded_tool_before_calling_it_missing():
    """Requirement: The skill works without a session tool."""
    assert "before you call it missing, search your on-demand tools" in _parts()[1]


def test_the_body_does_a_task_itself_only_when_told_to_do_it_here():
    """Requirement: The main session does no task itself."""
    assert '**"Do it here" is the one exception.**' in _parts()[1]


def test_the_body_puts_a_named_skill_in_the_brief_and_does_not_run_it():
    """Requirement: The main session does no task itself."""
    assert "**Do not run a skill or command that a task names.**" in _parts()[1]


def test_the_body_lets_only_one_session_write_to_a_shared_thing():
    """Requirement: One writer for a shared thing."""
    assert "Only one running session writes to the same shared thing" in _parts()[1]
