from pathlib import Path

import pytest

TOOLKIT = Path(__file__).resolve().parents[1]
SKILL_DIR = TOOLKIT / "skills" / "jois-design"
SKILL = SKILL_DIR / "SKILL.md"


def _text():
    return SKILL.read_text(encoding="utf-8")


def _frontmatter():
    return _text().split("---", 2)[1]


def _value(key):
    line = next(line for line in _frontmatter().splitlines() if line.startswith(f"{key}:"))
    return line.split(":", 1)[1].strip()


def _flat():
    return " ".join(_text().split())


def test_frontmatter_fields():
    assert _value("name") == "jois-design"
    assert 'version: "1.1.0"' in _frontmatter()
    assert 'last_updated: "2026-12-17"' in _frontmatter()


def test_description_says_when_to_use_it_and_names_the_story_skill():
    description = _value("description")
    assert "Design, mock up or redesign screens" in description
    assert "no story backlog" in description
    assert "`jois-story-design`" in description
    assert "Use when" in description


def test_description_and_loop_sentence_name_the_user_checkpoint():
    assert "user checkpoint" in _value("description")
    assert 'until they say "go to review"' in _flat()


def test_allowed_tools_name_both_scripts_and_the_agent_tools():
    tools = [tool.strip() for tool in _value("allowed-tools").split(",")]
    assert tools == [
        "Bash(node *write-design-pointer.mjs*)",
        "Bash(node *ensure-ignored.mjs*)",
        "Agent",
        "SendMessage",
        "AskUserQuestion",
        "Artifact",
        "ArtifactComments",
        "mcp__claude-artifacts__get_artifact",
        "mcp__claude-artifacts__list_artifacts",
        "mcp__claude-artifacts__read_comments",
        "mcp__claude-artifacts__reply_comment",
        "mcp__claude-artifacts__resolve_comment",
        "Read",
        "Grep",
        "Glob",
    ]


@pytest.mark.parametrize("name", ["write-design-pointer.mjs", "ensure-ignored.mjs"])
def test_both_scripts_ship_with_the_skill(name):
    assert (SKILL_DIR / name).is_file()


def test_input_comes_from_the_conversation_and_never_from_a_backlog():
    text = _flat()
    assert "## The design input comes from the conversation" in text
    assert "You never read a story backlog as input" in text
    assert "`jois-story-design` designs the accepted stories of a backlog" in text
    assert "draw nothing, and wait" in text


def test_design_system_and_canvas_are_asked_once_with_the_spec_options():
    text = _flat()
    assert "a second run asks nothing about either" in text
    assert '"None, use the project\'s own tokens"' in text
    assert '"Create one"' in text
    assert "marks the user's default design system" in text
    assert "pick none for the user" in text


def test_the_guard_runs_before_the_first_write_and_tracked_files_stop_the_run():
    text = _flat()
    assert "Before the first write to `designs.json`, run `node <skill folder>/ensure-ignored.mjs designs.json`" in text
    assert "git rm --cached designs.json" in text
    assert "write nothing" in text


def test_the_skill_hands_off_to_the_shared_loop_and_does_not_restate_it():
    text = _flat()
    assert "run the loop in `references/design-loop.md`" in text
    assert "Publish this design?" not in text
    assert "2 rounds" not in text
    assert (SKILL_DIR / "references" / "design-loop.md").is_file()


def test_a_headless_session_publishes_nothing():
    text = _flat()
    assert "a design run needs an interactive session" in text
    assert "publish nothing and stop" in text


def test_the_stop_rule_accepts_the_replacement_tools_and_stops_only_for_neither():
    text = _flat()
    assert "The `mcp__claude-artifacts__*` tools count as the `Artifact` tool" in text
    assert "Stop only when the session has neither" in text


def test_a_failed_read_is_an_early_stop_with_no_next_line():
    text = _flat()
    assert "the loop stopped on a failed read, or the session had neither canvas tool" in text


def test_the_stop_rule_maps_list_and_version_calls():
    text = _flat()
    assert "call `list_artifacts` with the same `type`; `get_artifact` gives the version" in text


def test_the_loop_stops_on_an_unclean_round_and_keeps_the_undo_point():
    loop = " ".join((SKILL_DIR / "references" / "design-loop.md").read_text(encoding="utf-8").split())
    assert "when its report has no `done:` line" in loop
    assert "when `<n>` is lower than the number of artboards it was sent" in loop
    assert "do not resume the designer and do not ask the deletion question" in loop
    assert "Next, and first in every other run, come the canvas name" in loop


def test_the_report_feeds_write_issue_and_ends_with_the_next_step():
    text = _flat()
    assert "the canvas link, the canvas page names and the artboard file names" in text
    assert "End the reply with one line" in text
    assert "/jois-git:write-issue" in text.split("End the reply with one line", 1)[1]
    assert "Never print it at an early stop" in text


def test_the_skill_holds_no_real_link_or_name():
    text = _text()
    assert "https://claude.ai/artifact/<id>" in text
    assert "C:\\Users" not in text
