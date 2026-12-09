import re
from pathlib import Path

TOOLKIT = Path(__file__).resolve().parents[1]
COMMAND = TOOLKIT / "commands" / "jois-init" / "docs.md"
TEMPLATES = TOOLKIT / "skills" / "jois-init-docs-templates"


def _text():
    return COMMAND.read_text(encoding="utf-8")


def _frontmatter():
    return _text().split("---", 2)[1]


def _step(number, next_number):
    text = _text()
    return text.split(f"\n{number}. **", 1)[1].split(f"\n{next_number}. **", 1)[0]


def _markers():
    return _text().split("\n## Markers", 1)[1].split("\n## ", 1)[0]


def _rules():
    return _text().split("\n## Rules", 1)[1].split("\n## ", 1)[0]


# Task 2.1: the template

def test_template_keeps_the_heading_and_bullets_between_the_markers_and_the_table_below():
    lines = (TEMPLATES / "claude-md-routing.md").read_text(encoding="utf-8").splitlines()
    begin = lines.index("<!-- jois-init:docs begin -->")
    end = lines.index("<!-- jois-init:docs end -->")
    assert lines[begin + 1] == "## Where the docs are"
    block = lines[begin + 1:end]
    assert "- Add one row per topic folder as `wiki/` grows." in block
    assert not any(line.startswith("|") for line in block)
    below = lines[end + 1:]
    assert [line for line in below if line] == [
        "| If you work on | Read first |",
        "| --- | --- |",
        "| Anything (start here) | [Home](wiki/Home.md) |",
    ]
    assert below[0] == ""


# Task 2.2: the repo-owned exceptions

def test_markers_section_lists_the_routing_table_as_repo_owned():
    markers = _markers()
    assert "The `CLAUDE.md` routing table is the exception" in markers
    assert "It is repo-owned, so it carries no markers" in markers
    assert "sits directly below the routing block's end marker" in markers
    assert "A re-run never compares it with the template and never changes its rows" in markers


def test_rules_section_names_the_routing_table_next_to_the_starter_pages():
    rules = _rules()
    assert "`wiki/Home.md` and `wiki/_Sidebar.md` carry no markers" in rules
    assert "The `CLAUDE.md` routing table is repo-owned in the same way" in rules
    assert "a re-run never changes its rows" in rules


def test_files_without_markers_says_the_routing_section_brings_its_table():
    section = _text().split("\n## Files without markers", 1)[1].split("\n## ", 1)[0]
    assert "also brings its starter table, unless the file already has a routing table" in section


# Task 2.3: step 6

def test_step_6_names_the_three_cases():
    step = _step(6, 7)
    assert "**A fresh section.**" in step
    assert "Add the block and the starter table at the end of the file" in step
    assert "**A `CLAUDE.md` with its own routing table.**" in step
    assert "Offer only the heading and bullets between the markers" in step
    assert "Add no second table and leave the existing table as it is" in step
    assert "**A block that still holds a table.**" in step
    assert "Migrate it as one diff with one question" in step


def test_step_6_creates_the_file_with_the_block_and_the_starter_table():
    step = _step(6, 7)
    assert "**No root `CLAUDE.md`.** Create it with the routing section: the block and the starter table" in step
    assert "Ask separately" in step


def test_step_6_finds_the_outside_table_by_its_links_like_archive():
    step = _step(6, 7)
    assert "**Finding a routing table outside the markers.**" in step
    assert "the first markdown table, outside fenced code and outside the markers" in step
    assert "a row linking a page under `wiki/<folder>/`" in step
    assert "`check_docs.py` and the archive command use" in step


def test_step_6_moves_hand_lines_above_the_heading_above_the_begin_marker():
    step = _step(6, 7)
    assert "Hand lines above the heading" in step
    assert "the line `## Where the docs are`" in step
    assert "move, word for word, to directly above the begin marker" in step


def test_step_6_moves_the_table_below_the_end_marker_word_for_word():
    step = _step(6, 7)
    assert "The table moves, word for word, to directly below the end marker" in step
    assert "keeps every row and every hand-written line" in step


def test_step_6_merges_the_inside_rows_into_an_outside_table():
    step = _step(6, 7)
    assert "The merge into an outside table" in step
    assert "append to it each row of the inside table whose links the outside table lacks" in step
    assert "after the outside table's last row, in the outside table's column style" in step
    assert "remove the inside table, header and separator included" in step
    assert "Never drop a row because it looks redundant" in step


def test_step_6_says_hand_lines_would_be_lost_when_the_heading_is_missing():
    step = _step(6, 7)
    assert "When the heading `## Where the docs are` cannot be found" in step
    assert "every other line between the markers would be lost" in step
    assert "so the user can decline" in step


def test_step_6_reports_replaced_after_a_yes_and_skipped_declined_after_a_no():
    step = _step(6, 7)
    assert "A yes writes the file and reports `replaced`" in step
    assert "A no leaves the file as it is and reports `skipped (declined)`" in step
    assert "Report `unchanged`" in step


def test_report_line_keeps_the_claude_md_routing_field_and_its_values():
    text = _text()
    assert "CLAUDE.md routing: skipped" in text
    assert "Each field takes one value: `added`, `replaced`, `unchanged`, `skipped` or `skipped (declined)`" in text


# Step 8 and step 4

def test_read_back_does_not_expect_markers_around_the_table_and_checks_a_migration():
    step = _step(8, 9)
    assert "The routing table carries no markers, so the read-back does not look for any around it" in step
    assert "every row and every hand-written line of the old file is still there" in step


def test_step_4_leaves_the_routing_rows_to_the_repo():
    step = _step(4, 5)
    assert "the routing table, which the repo owns" in step
    assert "never changes the rows of a routing table" in step


# Task 2.5: the version

def test_command_is_versioned_for_the_migration():
    frontmatter = _frontmatter()
    assert re.search(r'version: "1\.5\.0"', frontmatter)
    assert 'last_updated: "2026-12-09"' in frontmatter
    skill = (TEMPLATES / "SKILL.md").read_text(encoding="utf-8")
    assert 'version: "1.3.0"' in skill
    assert 'last_updated: "2026-12-09"' in skill
