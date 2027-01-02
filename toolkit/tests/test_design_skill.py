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


def _tools():
    return [tool.strip() for tool in _value("allowed-tools").split(",")]


def _loop():
    return " ".join((SKILL_DIR / "references" / "design-loop.md").read_text(encoding="utf-8").split())


def test_frontmatter_fields():
    assert _value("name") == "jois-design"
    assert 'version: "2.0.0"' in _frontmatter()
    assert 'last_updated: "2027-01-01"' in _frontmatter()


def test_description_says_when_to_use_it_and_names_the_story_skill():
    description = _value("description")
    assert "Design, mock up or redesign screens" in description
    assert "FigCraft" in description
    assert "no story backlog" in description
    assert "`jois-story-design`" in description
    assert "Use when" in description


def test_description_and_loop_sentence_name_the_user_checkpoint():
    description = _value("description")
    assert "user checkpoint" in description
    assert "look and correct" in description
    assert "up to 3 rounds" in description
    assert "one question asks about deleting artboards" in description
    assert 'until they say "go to review"' in _flat()


def test_allowed_tools_name_the_scripts_the_agent_tools_and_figcraft():
    assert _tools() == [
        "Bash(node *write-design-pointer.mjs*)",
        "Bash(node *ensure-ignored.mjs*)",
        "Bash(node *connect.mjs*)",
        "Bash(sha256sum *)",
        "Bash(cp *)",
        "Bash(mkdir -p *)",
        "Agent",
        "SendMessage",
        "AskUserQuestion",
        "mcp__figcraft__open_file",
        "mcp__figcraft__run_command",
        "Read",
        "Grep",
        "Glob",
    ]


def test_comments_are_read_with_figcraft_and_no_claude_canvas_tool_is_named():
    assert "mcp__figcraft__run_command" in _tools()
    assert "`mcp__figcraft__run_command` is for `comment.list` only" in _flat()
    for name in ("Artifact", "mcp__claude-artifacts__"):
        assert name not in _text()


@pytest.mark.parametrize("name", ["write-design-pointer.mjs", "ensure-ignored.mjs"])
def test_both_scripts_ship_with_the_skill(name):
    assert (SKILL_DIR / name).is_file()


def test_input_comes_from_the_conversation_and_never_from_a_backlog():
    text = _flat()
    assert "## The design input comes from the conversation" in text
    assert "You never read a story backlog as input" in text
    assert "`jois-story-design` designs the accepted stories of a backlog" in text
    assert "draw nothing, and wait" in text


def test_the_connection_is_checked_before_any_question():
    text = _flat()
    check = text.index('"Before the first question" in `references/design-loop.md` first, before any question')
    assert check < text.index("ask **one** `AskUserQuestion`")
    assert "say how to connect FigCraft (the setup of `jois-figcraft-convert`), draw nothing and stop" in text
    assert "needs a user who can answer, draw nothing and stop" in text
    assert "## Before the first question" in _loop()


def test_one_question_offers_the_files_or_a_new_one_and_nothing_about_the_design_system():
    text = _flat()
    assert "a second run asks nothing about the file or the design system" in text
    assert "ask **one** `AskUserQuestion` which file to use" in text
    assert "connect.mjs --where" in text
    assert "proposed as `app-pages.figcraft`" in text
    assert "mkdir -p" in text
    assert "Ask nothing about the design system: it is the page `Design system`" in text
    assert "use the project's own tokens and say so" in text


def test_an_old_canvas_names_the_converter_and_is_not_drawn_on():
    text = _flat()
    old = text.split("**An old claude.ai canvas.**", 1)[1].split("**No file named.**", 1)[0]
    assert "naming `jois-figcraft-convert`" in old
    assert "Draw nothing on the old canvas" in old
    assert "under the same canvas name" in old.replace("**", "")
    assert "When the user declines, start a new file under another name" in old


def test_the_guard_runs_before_the_first_write_and_tracked_files_stop_the_run():
    text = _flat()
    assert "Before the first write to `designs.json`, run `node <skill folder>/ensure-ignored.mjs designs.json`" in text
    assert "git rm --cached designs.json" in text
    assert "write nothing" in text
    assert "The design file itself is never committed by this skill" in text


def test_the_skill_hands_off_to_the_shared_loop_and_does_not_restate_it():
    text = _flat()
    assert "run the loop in `references/design-loop.md`" in text
    assert "Publish this design?" not in text
    assert "2 rounds" not in text
    assert (SKILL_DIR / "references" / "design-loop.md").is_file()


def test_the_loop_stops_on_an_unclean_round_and_keeps_the_undo_copy():
    loop = _loop()
    assert "when its report has no `done:` line" in loop
    assert "when `<n>` is lower than the number of artboards it was sent" in loop
    assert "do not resume the designer and do not ask the deletion question" in loop
    assert "Next, and first in every other run, come the canvas name" in loop
    assert "copy the file to `.scratch/design-undo/" in loop


def test_the_report_feeds_write_issue_and_ends_with_the_next_step():
    text = _flat()
    assert "the file's path, the page names and the artboard names" in text
    assert "End the reply with one line" in text
    assert "`Next: run /jois-git:write-issue to write the issue for this design.`" in text
    assert "Never print it at an early stop" in text
    assert "a check before the first question failed" in text


def test_the_skill_holds_no_real_link_or_name():
    text = _text()
    assert "claude.ai/" not in text
    assert "C:\\Users" not in text
