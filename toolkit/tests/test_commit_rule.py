import re
from pathlib import Path

TOOLKIT = Path(__file__).resolve().parents[1]
RULE = TOOLKIT / "rules" / "jois-git-commit-hygiene.md"
TEMPLATES = TOOLKIT / "skills" / "jois-init-docs-templates" / "opsx"
APPLY_BLOCK = TEMPLATES / "openspec-opsx-apply-guidance.yml"
ARCHIVE_BLOCK = TEMPLATES / "openspec-opsx-archive-guidance.yml"


def _section(text, header):
    body = text.split(f"## {header}\n", 1)[1]
    return body.split("\n## ", 1)[0]


def test_rule_names_a_push_as_needing_the_word():
    push = _section(RULE.read_text(encoding="utf-8"), "Push")
    assert "`git push` needs the user's confirmation word, in every flow" in push


def test_push_section_names_land_with_range_diff_and_lease():
    push = _section(RULE.read_text(encoding="utf-8"), "Push")
    assert "`/jois-git:land`" in push
    assert "`git range-diff`" in push
    assert "`--force-with-lease`" in push


def test_push_section_names_no_other_command():
    push = _section(RULE.read_text(encoding="utf-8"), "Push")
    commands = set(re.findall(r"`/jois-[a-z]+:[a-z-]+`", push))
    assert commands == {"`/jois-git:land`"}


def test_push_section_says_every_other_push_needs_the_word():
    push = _section(RULE.read_text(encoding="utf-8"), "Push")
    assert "Every other push needs the word" in push


def test_rule_apply_clause_is_general_and_never_pushes():
    text = RULE.read_text(encoding="utf-8")
    assert "## One exception" not in text
    clause = _section(text, "Apply flows")
    assert "never pushes" in clause
    assert "opsx:apply" not in clause


def test_rule_names_three_cases_and_no_other_command():
    clause = _section(RULE.read_text(encoding="utf-8"), "Apply flows")
    assert "`/jois-code:apply`" in clause
    assert "`/jois-code:archive`" in clause
    assert "`opsx:archive` started by `/jois-code:run`" in clause
    assert "A manual `/opsx:archive` still needs the word" in clause
    assert "No other command and no direct request shares this" in clause
    assert "never pushes" in clause


def test_apply_guidance_commits_and_does_not_stop():
    apply_block = APPLY_BLOCK.read_text(encoding="utf-8")
    assert "Commit a finished concern without asking for a confirmation word" in apply_block
    assert "Never push" in apply_block
    assert "end the turn" not in apply_block
    assert "name a confirmation word" not in apply_block


def test_archive_guidance_stops_by_hand_and_commits_in_run_mode():
    archive_block = ARCHIVE_BLOCK.read_text(encoding="utf-8")
    assert "name a confirmation word, and end the turn" in archive_block
    assert "ends with the word run" in archive_block
    assert "without a confirmation word, only on a branch other than main or master" in archive_block
    assert "Never push" in archive_block
    assert "main, master or a detached HEAD follow the confirmation-word path" in archive_block
