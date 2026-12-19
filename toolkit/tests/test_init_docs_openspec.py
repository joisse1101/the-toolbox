"""The four OpenSpec templates that /jois-init:docs writes into openspec/config.yaml."""
import re
from pathlib import Path

import pytest

TEMPLATES = Path(__file__).resolve().parents[1] / "skills" / "jois-init-docs-templates"
BEGIN = "# jois-init:docs begin (managed by /jois-init:docs; edits here are overwritten)"
END = "# jois-init:docs end"

# template file -> indent of its list in openspec/config.yaml
INDENTS = {
    "openspec-proposal-rules.yml": 4,
    "openspec-tasks-rules.yml": 4,
    "openspec-apply-guidance.yml": 6,
    "openspec-archive-guidance.yml": 6,
}


def _read(name):
    return (TEMPLATES / name).read_text(encoding="utf-8").replace("\r\n", "\n")


def _lines(name):
    return [line for line in _read(name).split("\n") if line.strip()]


def _entries(name):
    return _lines(name)[1:-1]


@pytest.mark.parametrize("name", INDENTS)
def test_markers_appear_once_each(name):
    text = _read(name)
    assert text.count("jois-init:docs begin") == 1
    assert text.count("jois-init:docs end") == 1
    lines = _lines(name)
    assert lines[0].strip() == BEGIN
    assert lines[-1].strip() == END


@pytest.mark.parametrize("name", INDENTS)
def test_every_entry_is_one_quoted_line(name):
    entries = _entries(name)
    assert entries
    assert all(re.fullmatch(r'- ".*"', entry.strip()) for entry in entries)


@pytest.mark.parametrize("name,indent", INDENTS.items())
def test_every_line_has_the_indent_of_its_list(name, indent):
    pattern = re.compile(" " * indent + r"\S")
    assert all(pattern.match(line) for line in _lines(name))


def test_file_ends_with_a_newline():
    assert all(_read(name).endswith("\n") for name in INDENTS)


def test_proposal_rule_asks_for_the_wiki_pages_list():
    text = "\n".join(_entries("openspec-proposal-rules.yml"))
    for phrase in ("Impact section", "Wiki pages", "added", "modified", "removed",
                   "Wiki pages: none", "wiki/_Sidebar.md", "wiki/Home.md", "CLAUDE.md"):
        assert phrase in text


def test_proposal_rule_places_pages_by_the_standard():
    text = "\n".join(_entries("openspec-proposal-rules.yml"))
    assert "Sorting section" in text
    assert "wiki/Writing-The-Docs.md" in text
    assert "only when that section exists" in text


def test_tasks_rule_names_the_folder_navigation():
    text = "\n".join(_entries("openspec-tasks-rules.yml"))
    assert "A new folder gets its sidebar group, its heading in wiki/Home.md" in text
    assert "where the routing rule needs one, its row in the routing table in CLAUDE.md" in text


def test_older_change_path_and_apply_line_name_the_place_in_the_tree():
    archive = "\n".join(_entries("openspec-archive-guidance.yml"))
    assert "Sorting section of wiki/Writing-The-Docs.md says, only when that section exists" in archive
    assert "a new folder also gets its sidebar group, its heading in wiki/Home.md" in archive
    assert "where the routing rule needs one" in archive
    apply = "\n".join(_entries("openspec-apply-guidance.yml"))
    assert "the page's place in the tree" in apply
    assert "Sorting section" in apply


def test_tasks_rule_places_docs_tasks_before_the_final_test_task():
    text = "\n".join(_entries("openspec-tasks-rules.yml"))
    assert "any final test or integration-check task" in text
    assert "python scripts/check_docs.py" in text
    assert "the docs check" in text
    assert "wiki/_Sidebar.md" in text and "wiki/Home.md" in text and "CLAUDE.md" in text
    for phrase in ("added", "modified", "removed"):
        assert phrase in text


def test_apply_guidance_holds_the_how_of_a_docs_task():
    text = "\n".join(_entries("openspec-apply-guidance.yml"))
    assert "## Current design" in text
    assert "wiki/Writing-The-Docs.md" in text
    assert "When wiki/Writing-The-Docs.md exists" in text
    assert "## Sources" in text


def test_apply_guidance_names_the_contributor_page_as_a_page_with_archive_blocks():
    text = "\n".join(_entries("openspec-apply-guidance.yml"))
    assert "a contributor page" in text
    assert "design.md" in text
    assert "flat topic page" in text
    assert "after its reference tables" in text


def test_archive_guidance_checks_and_archives_nothing_on_a_failure():
    text = "\n".join(_entries("openspec-archive-guidance.yml"))
    for phrase in ("Wiki pages", "added", "modified", "removed", "tasks.md",
                   "python scripts/check_docs.py", "Wiki pages: none", "could not confirm"):
        assert phrase in text
    assert "archive nothing" in text
    assert "run apply again" in text


def test_archive_older_change_path_names_the_navigation_edits():
    text = "\n".join(_entries("openspec-archive-guidance.yml"))
    for phrase in ("wiki/_Sidebar.md", "wiki/Home.md", "CLAUDE.md", "wiki/Writing-The-Docs.md",
                   "## Current design", "python scripts/check_docs.py"):
        assert phrase in text


def test_archive_does_not_own_the_current_design_rule():
    entries = _entries("openspec-archive-guidance.yml")
    owning = [e for e in entries if "## Current design" in e]
    assert len(owning) == 1
    assert "Wiki pages heading" in owning[0] and "apply guidance" in owning[0]
    assert any("## Current design" in e and "Superseded by" in e
               for e in _entries("openspec-apply-guidance.yml"))


def test_apply_guidance_allows_the_docs_check_between_groups():
    entries = _entries("openspec-apply-guidance.yml")
    assert entries[-1].strip().startswith("- \"A docs task's Verify line runs the docs check")
    text = entries[-1]
    assert "python scripts/check_docs.py" in text
    assert "the docs task's own group" in text
    assert "The docs check is not a test run" in text
    assert "no test between groups" in text


def test_docs_tasks_carry_the_docs_task_label_in_both_templates():
    tasks = "\n".join(_entries("openspec-tasks-rules.yml"))
    archive = "\n".join(_entries("openspec-archive-guidance.yml"))
    assert "Start a docs task with Docs task: and name each page with added, modified or removed" in tasks
    assert "every task in tasks.md that starts with Docs task: is ticked" in archive


CONFIG = Path(__file__).resolve().parents[2] / "openspec" / "config.yaml"

# template file -> key path of its list in openspec/config.yaml
CONFIG_PATHS = {
    "openspec-proposal-rules.yml": "rules.proposal",
    "openspec-tasks-rules.yml": "rules.tasks",
    "openspec-apply-guidance.yml": "operations.apply.guidance",
    "openspec-archive-guidance.yml": "operations.archive.guidance",
}
KEY_LINE = re.compile(r"(\s*)([A-Za-z_-]+):\s*$")


def _config_blocks():
    """The lines of each jois-init:docs block of the config, by the key path of its list.

    The four blocks share the same marker text, so the parent keys tell them apart.
    PyYAML is not a dependency of the toolkit, so the keys are read from the line indents.
    """
    keys = []  # (indent, key) of the open parent keys
    blocks = {}
    current = None
    text = CONFIG.read_text(encoding="utf-8").replace("\r\n", "\n")
    for line in text.split("\n"):
        stripped = line.strip()
        if stripped == BEGIN:
            path = ".".join(key for _, key in keys)
            assert path not in blocks, f"two docs blocks under {path}"
            current = blocks[path] = []
        if current is not None and stripped:
            current.append(stripped)
        if stripped == END:
            current = None
        if current is None and stripped and not stripped.startswith(("#", "-")):
            match = KEY_LINE.fullmatch(line)
            if match:
                indent = len(match.group(1))
                while keys and keys[-1][0] >= indent:
                    keys.pop()
                keys.append((indent, match.group(2)))
    return blocks


@pytest.mark.parametrize("name,path", CONFIG_PATHS.items())
def test_repository_config_block_equals_its_template(name, path):
    blocks = _config_blocks()
    assert path in blocks
    assert blocks[path] == [line.strip() for line in _lines(name)]


def test_hand_written_test_entry_stays_first_in_the_tasks_rules():
    text = CONFIG.read_text(encoding="utf-8").replace("\r\n", "\n")
    after_key = text.split("\n  tasks:\n", 1)[1]
    first = next(line for line in after_key.split("\n") if line.strip())
    assert first.strip().startswith('- "End the last group with one task that runs')
