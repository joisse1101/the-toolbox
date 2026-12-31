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


def test_push_section_lets_land_push_an_unchanged_update_without_force():
    push = _section(RULE.read_text(encoding="utf-8"), "Push")
    assert "`/jois-git:land` pushes without the word only when" in push
    assert "the request's own changes unchanged" in push
    assert "the push is not a force-push" in push


def test_push_section_lets_land_push_a_resolved_docs_conflict_but_not_a_code_conflict():
    push = _section(RULE.read_text(encoding="utf-8"), "Push")
    assert "resolved a conflict in docs pages only" in push
    assert "the request's own changes in every other file are unchanged" in push
    assert "a conflict in any other file needs the word" in push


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


def test_one_concern_section_commits_the_split_and_presents_nothing():
    section = _section(RULE.read_text(encoding="utf-8"), "One concern per commit")
    assert "Present" not in section
    assert "presenting" not in section
    assert "Commit the first concern" in section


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


def test_checks_section_allows_the_wip_commit_of_a_blocked_change():
    section = _section(RULE.read_text(encoding="utf-8"), "Checks and message")
    assert "`/jois-code:run-changes` makes for a blocked change" in section
    assert "`/jois-code:run changes`" not in section
    assert "change's own branch, `feat/<change>`" in section
    assert "`chore(<change>): wip, run stopped at <stage>`" in section


def test_checks_section_allows_the_wip_commit_of_a_blocked_slice():
    section = _section(RULE.read_text(encoding="utf-8"), "Checks and message")
    assert "`/jois-code:run-slices` for a blocked slice" in section
    assert "slice's own branch, `feat/<slice>`" in section
    assert "with the slice's name for a slice" in section
    assert "Never push it from the run" in section


def test_apply_guidance_commits_and_does_not_stop():
    apply_block = APPLY_BLOCK.read_text(encoding="utf-8")
    assert "Commit a finished concern without asking for a confirmation word" in apply_block
    assert "Never push" in apply_block
    assert "end the turn" not in apply_block
    assert "name a confirmation word" not in apply_block
    assert "confirmation-word path" not in apply_block
    assert "commit nothing and say which file" in apply_block
    assert "creates a feature branch" in apply_block


def test_archive_guidance_commits_without_a_word_in_every_mode():
    archive_block = ARCHIVE_BLOCK.read_text(encoding="utf-8")
    assert "commit without asking for a confirmation word" in archive_block
    assert "name a confirmation word" not in archive_block
    assert "end the turn" not in archive_block
    assert "confirmation-word path" not in archive_block
    assert "creates a feature branch" in archive_block
    assert "Never push" in archive_block


def test_archive_guidance_run_mode_only_answers_and_syncs():
    archive_block = ARCHIVE_BLOCK.read_text(encoding="utf-8")
    assert "ends with the word run" in archive_block
    assert "answer which change with the name from the argument and sync the delta specs without asking" in archive_block
    assert "leave the question about syncing the specs to the user" in archive_block


def test_pushed_history_lets_update_pr_rebase_locally_but_not_push_without_the_word():
    section = _section(RULE.read_text(encoding="utf-8"), "Pushed history")
    assert "`/jois-git:update-pr` may rebase the branch of its own PR locally." in section
    assert "Pushing it still needs the word." in section
