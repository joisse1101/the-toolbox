"""The apply guidance that /jois-init:opsx writes, and this repository's copy of it."""
import re
from pathlib import Path

TOOLKIT = Path(__file__).resolve().parents[1]
OPSX_COMMAND = TOOLKIT / "commands" / "jois-init" / "opsx.md"
TEMPLATES = TOOLKIT / "skills" / "jois-init-docs-templates" / "opsx"
APPLY_TEMPLATE = TEMPLATES / "openspec-opsx-apply-guidance.yml"
ARCHIVE_TEMPLATE = TEMPLATES / "openspec-opsx-archive-guidance.yml"
CONFIG = TOOLKIT.parent / "openspec" / "config.yaml"
BEGIN = "# jois-init:opsx begin (managed by"
END = "# jois-init:opsx end"


def _apply_entries(text):
    """The guidance lines between the first pair of markers (the apply block)."""
    text = text.replace("\r\n", "\n")
    start = text.index(BEGIN)
    body = text[text.index("\n", start) + 1 : text.index(END, start)]
    return [line.strip() for line in body.splitlines() if line.strip()]


def _archive_entries(text):
    """The opsx block under operations.archive.guidance, which follows the line `  archive:`."""
    text = text.replace("\r\n", "\n")
    return _apply_entries(text[text.index("\n  archive:\n") :])


def test_block_is_one_line_per_entry():
    entries = _apply_entries(APPLY_TEMPLATE.read_text(encoding="utf-8"))
    assert len(entries) >= 5
    assert all(re.fullmatch(r'- ".*"', entry) for entry in entries)


def test_block_names_both_agents_and_the_commit_conditions():
    block = "\n".join(_apply_entries(APPLY_TEMPLATE.read_text(encoding="utf-8")))
    assert "task-applier" in block and "test-runner" in block
    assert "main, master or a detached HEAD" in block
    assert "confirmation word" in block and "name a confirmation word" not in block
    assert "Never push" in block
    assert "exit code 0" in block
    assert "Install-Toolkit.ps1" in block


def test_repository_config_holds_the_same_block():
    command = _apply_entries(APPLY_TEMPLATE.read_text(encoding="utf-8"))
    config = _apply_entries(CONFIG.read_text(encoding="utf-8"))
    assert config == command


def test_repository_config_holds_the_same_archive_block():
    template = _apply_entries(ARCHIVE_TEMPLATE.read_text(encoding="utf-8"))
    config = _archive_entries(CONFIG.read_text(encoding="utf-8"))
    assert config == template


def test_config_keeps_rules_and_archive_guidance():
    text = CONFIG.read_text(encoding="utf-8")
    assert "\nrules:\n" in text.replace("\r\n", "\n")
    assert "Follow the jois-git-commit-hygiene rule for the archive commit" in text


def test_command_reads_the_templates_and_holds_no_block():
    text = OPSX_COMMAND.read_text(encoding="utf-8")
    assert not re.search(r"^\s*# jois-init:opsx begin", text, re.MULTILINE)
    assert "openspec-opsx-apply-guidance.yml" in text
    assert "openspec-opsx-archive-guidance.yml" in text
    assert "Install-Toolkit.ps1" in text
