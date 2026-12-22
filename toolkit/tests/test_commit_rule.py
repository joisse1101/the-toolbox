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


def test_rule_commits_without_a_word():
    text = RULE.read_text(encoding="utf-8")
    assert "## Apply flows" not in text
    assert "reply with <word> to commit" not in text
    section = _section(text, "Commit without asking")
    assert "without asking for a confirmation word" in section
    assert "Stage by explicit path" in section
    assert "Print the short hash and the message after each commit" in section
    assert "\"commit this\"" in section


def test_rule_creates_a_feature_branch_on_a_protected_branch():
    section = _section(RULE.read_text(encoding="utf-8"), "Branch")
    assert "`main`, `master`, a detached HEAD or an unreadable branch name" in section
    assert "`git switch -c <type>/<kebab-subject>`" in section
    assert "Add a number when the name exists" in section


def test_rule_never_rewrites_a_commit_a_remote_branch_holds():
    section = _section(RULE.read_text(encoding="utf-8"), "Pushed history")
    assert "Never amend, rebase or reset" in section
    assert "`git branch -r --contains <commit>`" in section


def test_push_section_still_needs_the_word_for_every_push():
    push = _section(RULE.read_text(encoding="utf-8"), "Push")
    assert "as for a commit" not in push
    assert "confirmation word" in push
    assert "Every other push needs the word" in push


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
