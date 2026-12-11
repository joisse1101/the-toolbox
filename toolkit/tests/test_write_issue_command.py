import re
from pathlib import Path

TOOLKIT = Path(__file__).resolve().parents[1]
NAME = "write-issue.md"

# Built from parts so this file holds no claude.ai link itself.
LINK_NEEDLES = ["claude" + ".ai/artifact", "https://claude" + ".ai", "http://claude" + ".ai"]


def _text():
    return (TOOLKIT / "commands" / "jois-git" / NAME).read_text(encoding="utf-8")


def _frontmatter():
    return _text().split("---\n", 2)[1]


def _allowed_line():
    return next(l for l in _frontmatter().splitlines() if l.startswith("allowed-tools:"))


def _template(name):
    """Return the markdown code block of one template under "Issue templates"."""
    section = _text().split("\n## Issue templates\n", 1)[1]
    body = section.split(f"\n### {name}\n", 1)[1]
    return body.split("```markdown\n", 1)[1].split("```", 1)[0]


def _template_description(name):
    """Return the lines between a template heading and its code block."""
    section = _text().split("\n## Issue templates\n", 1)[1]
    return section.split(f"\n### {name}\n", 1)[1].split("```markdown\n", 1)[0]


def _design_block():
    feature = _template("Feature")
    return feature.split("### Design / Visuals\n", 1)[1].split("\n### ", 1)[0]


def test_front_matter_is_manual_only_and_versioned():
    front = _frontmatter()

    assert "disable-model-invocation: true" in front
    assert re.search(r'metadata:\n  version: "\d+\.\d+\.\d+"\n  last_updated: "\d{4}-\d{2}-\d{2}"', front)


def test_allowed_tools_hold_no_artifact_and_no_edit_tool():
    entries = [e.strip() for e in _allowed_line().removeprefix("allowed-tools:").split(",")]
    names = {re.sub(r"\(.*", "", e) for e in entries}

    assert "Artifact" not in names
    assert not names & {"Edit", "Write", "MultiEdit", "NotebookEdit"}


def test_task_template_lists_design_visuals_as_optional():
    description = _template_description("Task")
    template = _template("Task")

    assert re.search(r"^- Optional: Design / Visuals", description, re.MULTILINE)
    assert "### Design / Visuals\n[Optional." in template


def test_feature_design_block_holds_the_source_of_truth_statement():
    block = _design_block()

    assert "The artboards are the source of truth." in block
    assert "follow the board and report the difference" in block
    assert "the deviation is recorded" in block


def test_feature_design_block_ends_with_the_ui_reviewer_line():
    last_line = _design_block().strip().splitlines()[-1]

    assert "run the `ui-reviewer` agent" in last_line


def test_the_how_to_check_line_names_no_skill():
    last_line = _design_block().strip().splitlines()[-1]

    assert "skill" not in last_line.lower()
    assert "jois-" not in last_line


def test_the_design_block_example_uses_only_mock_names():
    block = _design_block()
    artifact = re.search(r"^Artifact: (\S+)", block, re.MULTILINE).group(1)
    pages = re.findall(r"^\| (\S+) \|", block, re.MULTILINE)
    files = re.findall(r"`([^`]+\.dc\.html)`", block)

    assert artifact.startswith("mock-")
    assert all(p.startswith("mock-") for p in pages if p not in ("Page", "---"))
    assert files and all(f.startswith("mock-") for f in files)


def test_the_file_holds_no_claude_ai_link():
    text = _text()

    for needle in LINK_NEEDLES:
        assert needle not in text, needle


def test_the_bug_template_has_no_design_section():
    bug = _template("Bug")
    description = _template_description("Bug")

    assert "Design" not in bug
    assert "Design" not in description
