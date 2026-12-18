import re
from pathlib import Path

TOOLKIT = Path(__file__).resolve().parents[1]
COMMAND = TOOLKIT / "commands" / "jois-init" / "docs.md"
TEMPLATES = TOOLKIT / "skills" / "jois-init-docs-templates"
ROUTING_BULLET = "- Add one row per audience folder and per folder directly under `contributing/` as `wiki/` grows."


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
    assert ROUTING_BULLET in block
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
    assert "Without an existing heading, add the block and the starter table at the end of the file" in step
    assert "**A `CLAUDE.md` with its own routing table.**" in step
    assert "Without an existing heading, offer only the heading and bullets between the markers" in step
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


def test_step_6_replaces_an_existing_heading_line_in_place():
    step = _step(6, 7)
    assert "**An existing heading.**" in step
    assert "the first line that is exactly `## Where the docs are`, ignoring trailing spaces, outside fenced code." in step
    assert "the block replaces that line instead of going to the end of the file" in step
    assert "so the file keeps one such heading" in step
    assert "When there is none, the block goes to the end of the file" in step


def test_step_6_keeps_the_section_lines_after_the_table_and_the_own_table_untouched():
    step = _step(6, 7)
    assert "the starter table sits directly below the end marker with one blank line between" in step
    assert "the section's own lines follow the table unchanged" in step
    assert "the existing table and every other line stay as they are" in step
    assert "The question says that the existing heading is replaced by the block" in step


def test_step_6_never_repairs_a_heading_outside_the_markers():
    step = _step(6, 7)
    assert "A re-run never removes a heading that sits outside the markers" in step
    assert "\"Block already matches\" stays `unchanged`" in step
    assert "to remove by hand, and writes nothing for it" in step


def test_files_without_markers_lets_the_routing_block_replace_an_existing_heading():
    section = _section("Files without markers")
    assert "takes the place of an existing `## Where the docs are` heading line (step 6)" in section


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


# Host-aware setup (change host-aware-init-docs)

def _section(heading):
    return _text().split(f"\n## {heading}", 1)[1].split("\n## ", 1)[0]


def _setup_notes(host):
    return _section("Setup notes").split(f"\n### {host}", 1)[1].split("\n### ", 1)[0]


def test_host_section_names_the_url_forms_and_the_classification():
    host = _section("Host")
    assert "`git remote get-url origin`" in host
    assert "`https://<host>/<path>`" in host
    assert "`ssh://git@<host>/<path>`" in host
    assert "`git@<host>:<path>`" in host
    assert "`github.com` means GitHub" in host
    assert "A host name containing `gitlab` means GitLab" in host


def test_host_section_asks_one_question_with_evidence_for_an_unknown_host():
    host = _section("Host")
    assert "Any other host, or no `origin`" in host
    assert "Ask one question: is the project on GitHub or GitLab?" in host
    assert "`.github/workflows/`, `.gitlab/` and `.gitlab-ci.yml`" in host


def test_host_section_writes_only_neutral_parts_without_an_answer():
    host = _section("Host")
    assert "When the question gets no answer" in host
    assert "write only the host-neutral parts" in host
    assert (
        "the checker, the builder, their tests, the starter pages, the docs standard page and the OpenSpec guidance"
        in host
    )
    assert "Skip the workflows, the publisher, the hook and the routing block, and say which parts were skipped" in host


def test_host_section_never_calls_a_host_cli_and_keeps_going_without_origin():
    host = _section("Host")
    assert "Never call `glab`" in host
    assert "A repo with no `origin` still gets the setup" in host


def test_step_1_reports_the_host_and_managed_files_of_the_other_host():
    step = _step(1, 2)
    assert "Read the host, as the Host section says" in step
    assert "report the host" in step
    assert "`.gitlab/merge_request_templates/Default.md` on GitLab" in step
    assert "managed files of the other host" in step
    assert "delete none of them" in step


def test_step_3_writes_the_workflow_on_github_and_no_workflow_on_gitlab():
    step = _step(3, 4)
    assert "On GitHub, ask about `.github/workflows/docs-check.yml`" in step
    assert "On GitLab, write no workflow" in step


def test_step_3_pins_the_gitlab_hook_rules():
    step = _step(3, 4)
    assert "The template is `hooks/pre-push`" in step
    assert "the folder that `git rev-parse --git-path hooks` names" in step
    assert "Write it with LF line endings" in step
    assert "even when the installed template copy has CRLF" in step
    assert "run `chmod +x` on it" in step
    assert "`git config --get core.hooksPath`" in step
    assert "write nothing, show the line to add" in step
    assert "never replace it and never append to it" in step
    assert "`python scripts/check_docs.py || exit 1`" in step
    assert "before any `exec` line of that hook" in step
    assert "use `python3` where `python` is not Python 3" in step
    assert "report `skipped`" in step
    assert "follow the Markers section" in step
    assert "Skip the hook when step 2 was refused" in step


def test_step_3_offers_to_remove_the_legacy_pr_line_on_its_own_question():
    step = _step(3, 4)
    assert "**The old PR line.**" in step
    assert "`.github/pull_request_template.md` on GitHub" in step
    assert "`.gitlab/merge_request_templates/Default.md` on GitLab" in step
    assert "show its removal as a diff and ask on its own question" in step
    assert "removes the begin marker line, the end marker line and the lines between them" in step
    assert "When only blank lines remain, delete the file" in step
    assert "Report `PR line: removed`" in step
    assert "Report `PR line: kept (legacy)`" in step
    assert "On an unknown host, ask nothing" in step
    assert "A PR template of the other host is never touched" in step
    assert "`/jois-git:write-pr`" in step
    assert "pr-checklist-line" not in _text()


def test_step_8_reads_back_a_pr_template_with_a_removed_block():
    step = _text().split("\n8. **", 1)[1].split("\n9. **", 1)[0]
    assert "Read a PR template that had its old block removed back too" in step


def test_step_5_writes_the_publish_workflow_on_github_and_the_publisher_on_gitlab():
    step = _step(5, 6)
    assert "On GitHub, ask first. Then write `.github/workflows/wiki-publish.yml`" in step
    assert "Ask once per file about `scripts/publish_wiki.py` and `scripts/tests/test_publish_wiki.py`" in step
    assert "so skip it when step 2 was refused" in step
    assert "Never run a real publish from this command" in step


def test_step_6_uses_the_gitlab_routing_template_on_gitlab():
    step = _step(6, 7)
    assert "`claude-md-routing.md` on GitHub and from `claude-md-routing-gitlab.md` on GitLab" in step


def test_step_9_names_the_unchecked_first_publish_for_the_host():
    step = _text().split("\n9. **", 1)[1].split("\n## ", 1)[0]
    assert "say the first real publish is unchecked: it runs only on GitHub" in step
    assert "say the first real publish to the GitLab wiki is unchecked until someone runs the publisher" in step


def test_step_9_names_the_contributing_command_without_drafting_the_pages():
    step = _text().split("\n9. **", 1)[1].split("\n## ", 1)[0]
    assert "when `wiki/` holds no folder named `contributing` in any letter case, name `/jois-init:contributing` in one line" in step
    assert "it drafts the setup, testing and repository-layout pages, each after its own yes" in step
    assert "This command does not draft them" in step
    assert step.index("state the setup notes of the host") < step.index("`/jois-init:contributing`")
    assert step.index("`/jois-init:contributing`") < step.index("the other host's managed files")


def test_report_lists_the_fields_per_host():
    text = _text()
    assert "host: github | checker: added | builder: added | workflows: added | CLAUDE.md routing" in text
    assert (
        "host: gitlab | checker: added | builder: added | publisher: added | pre-push hook: added | CLAUDE.md routing"
        in text
    )
    gitlab_line = next(line for line in text.splitlines() if line.strip().startswith("host: gitlab"))
    assert "workflows" not in gitlab_line
    assert "`host: unknown`" in text
    report_lines = [line for line in text.splitlines() if line.strip().startswith("host: ")]
    assert len(report_lines) == 3
    assert not any("PR line" in line for line in report_lines)
    assert "`PR line` (only when step 3 found an old block" in text
    assert "`removed` or `kept (legacy)`" in text
    assert "`publisher` (GitLab only)" in text
    assert "`pre-push hook` (GitLab only)" in text


def test_setup_notes_are_split_into_github_and_gitlab_lists():
    github = _setup_notes("GitHub")
    assert "State these four facts" in github
    assert "(Settings, Features, Wikis)" in github
    assert "Git cannot clone an empty wiki" in github
    assert "(Settings, Actions, General, Workflow permissions)" in github
    assert "Publishing deletes every wiki page that is not in `wiki/`" in github
    gitlab = _setup_notes("GitLab")
    assert "(Settings, General, Visibility, Wiki)" in gitlab
    assert "can push to the wiki: a fine-grained token with the wiki create, read, update and delete permissions" in gitlab
    assert "`write_repository` scope from an account with a role such as Developer" in gitlab
    assert "a saved git login" in gitlab
    assert "Publish by hand from the default branch after a merge, with `python scripts/publish_wiki.py`" in gitlab
    assert "`--out DIR`" in gitlab
    assert "Install the hook once in each clone" in gitlab
    assert "The hook checks the working tree, so an uncommitted fix passes it" in gitlab
    assert "Publishing deletes every wiki page that is not in `wiki/`" in gitlab


def test_rules_make_the_hooks_folder_an_exception_to_writing_only_inside_the_project():
    rules = _rules()
    assert "Write only inside this project." in rules
    assert "The one exception is the git hooks folder" in rules
    assert "In a worktree it is the main checkout's shared `.git/hooks`" in rules
    assert "it counts as inside the project" in rules


def test_allowed_tools_cover_the_hook_commands():
    allowed = next(
        line for line in _frontmatter().splitlines() if line.startswith("allowed-tools:")
    )
    assert "Bash(git rev-parse:*)" in allowed
    assert "Bash(git config --get:*)" in allowed
    assert "Bash(chmod +x:*)" in allowed


def test_description_names_both_hosts():
    description = next(
        line for line in _frontmatter().splitlines() if line.startswith("description:")
    )
    assert "GitHub" in description
    assert "GitLab" in description


def test_step_headings_keep_their_numbers_one_to_nine():
    numbers = re.findall(r"^(\d+)\. \*\*", _text(), flags=re.MULTILINE)
    assert numbers == [str(n) for n in range(1, 10)]


# Task 3.1: the GitLab routing template

def _routing_parts(name):
    lines = (TEMPLATES / name).read_text(encoding="utf-8").splitlines()
    begin = lines.index("<!-- jois-init:docs begin -->")
    end = lines.index("<!-- jois-init:docs end -->")
    return lines[begin:end + 1], lines[end + 1:]


def test_gitlab_routing_template_has_the_same_table_and_different_bullets():
    github_block, github_table = _routing_parts("claude-md-routing.md")
    gitlab_block, gitlab_table = _routing_parts("claude-md-routing-gitlab.md")
    assert gitlab_table == github_table
    assert gitlab_block != github_block
    assert gitlab_block[:2] == github_block[:2]
    assert "- The GitLab wiki is a one-way copy. Never edit it; the next publish overwrites it." in gitlab_block
    assert not any("GitHub" in line for line in gitlab_block)
    assert any("`python scripts/publish_wiki.py`" in line for line in gitlab_block)
    assert any("pre-push hook" in line and "`python scripts/check_docs.py`" in line for line in gitlab_block)
    assert ROUTING_BULLET in gitlab_block
    assert not any(line.startswith("|") for line in gitlab_block)


def test_routing_templates_ask_for_a_row_per_audience_and_contributor_folder():
    for name in ("claude-md-routing.md", "claude-md-routing-gitlab.md"):
        text = (TEMPLATES / name).read_text(encoding="utf-8")
        assert ROUTING_BULLET in text
        assert "per topic folder" not in text


def test_command_still_recognises_the_old_routing_bullet_for_replacement():
    assert "the old line `Add one row per topic folder as `wiki/` grows.`" in _text()


# Task 2.1: the Sorting section of the standard page

def _standard_page():
    return (TEMPLATES / "wiki" / "Writing-The-Docs.md").read_text(encoding="utf-8")


def _sorting_section():
    return _standard_page().split("\n## Sorting the pages", 1)[1].split("\n## Readability rules", 1)[0]


def test_sorting_section_names_the_root_pages_the_audience_folders_and_the_rules():
    section = _sorting_section()
    for name in ("`Home.md`", "`_Sidebar.md`", "`Glossary.md`", "`Writing-The-Docs.md`"):
        assert name in section
    assert "`user-guide/` and `contributing/`" in section
    assert "lowercase words joined by `-`" in section
    assert "one row for each audience folder that holds a page, and one for each folder directly under `contributing/`" in section
    assert "A page's folder, its sidebar group and its Home heading always match." in section
    assert "No page sits deeper than three folders." in section


def test_sorting_section_has_a_sidebar_and_a_home_example():
    section = _sorting_section()
    assert "**User guide**" in section
    assert "## Contributing" in section


def test_standard_page_has_one_user_page_and_one_contributor_page_per_topic():
    text = _standard_page()
    assert "A topic has one user page and one contributor page" in text
    assert "grouped another way" not in text
    assert "`## Using`" not in text
    page = text.split("- **Contributor page**", 1)[1].split("\n- **", 1)[0]
    assert "`## Current design`" in page
    assert "`archive:` comment lines" in page


# The versions

def test_command_is_versioned_for_the_openspec_planning_rules():
    frontmatter = _frontmatter()
    assert re.search(r'version: "1\.11\.1"', frontmatter)
    assert 'last_updated: "2026-12-14"' in frontmatter
    skill = (TEMPLATES / "SKILL.md").read_text(encoding="utf-8")
    assert 'version: "1.9.2"' in skill
    assert 'last_updated: "2026-12-14"' in skill


def test_whole_file_question_names_the_lost_edits_and_the_ownership_line():
    section = _section("Files without markers")
    assert "the question says that the file has no markers" in section.lower()
    assert "names the repo's own edits by a short summary of the diff" in section
    assert "a yes replaces the file and loses those edits" in section
    assert "When a line in the file states that the repo owns it, the question names that line" in section


def test_step_2_points_the_per_file_question_at_the_files_without_markers_section():
    assert 'as the Rules say in the section "Files without markers"' in _step(2, 3)


def test_publish_workflow_finds_the_last_bot_publish_as_fixed_text():
    template = TEMPLATES / "workflows" / "wiki-publish.yml"
    assert '--fixed-strings --author="$bot"' in template.read_text(encoding="utf-8")


def test_repo_publish_workflow_equals_the_template_ignoring_line_endings():
    template = TEMPLATES / "workflows" / "wiki-publish.yml"
    repo = TOOLKIT.parent / ".github" / "workflows" / "wiki-publish.yml"
    assert template.read_text(encoding="utf-8").splitlines() == repo.read_text(encoding="utf-8").splitlines()


# Found by the live run (task 5.1)

def test_added_sections_keep_the_target_line_ending():
    section = _text().split("\n## Files without markers", 1)[1].split("\n## ", 1)[0]
    assert "write it in the target file's line ending (LF or CRLF), so the file never mixes the two" in section


def test_step_3_says_a_failing_check_keeps_pushes_blocked():
    step = _step(3, 4)
    assert "The hook blocks every push while the check fails" in step
    assert "say that pushes stay blocked until it passes" in step


# The docs standard page (change add-docs-standard-page)

PAGE = "Writing-The-Docs.md"


def _report_lines():
    return [line.strip() for line in _text().splitlines() if line.strip().startswith("host: ")]


def test_all_three_report_lines_end_with_the_docs_standard_field():
    lines = _report_lines()
    assert len(lines) == 3
    for line in lines:
        assert line.endswith("| OpenSpec guidance: skipped | docs standard: added")
    assert [line.split(" | ")[0] for line in lines] == ["host: github", "host: gitlab", "host: unknown"]


def test_report_field_list_explains_the_docs_standard_field():
    text = _text()
    assert "`docs standard`: `wiki/Writing-The-Docs.md` and its two link appends" in text
    assert "separate from `builder`, which keeps covering the starter Home and sidebar" in text
    assert "When the page is `unchanged` and a link append was added, report `added`" in text
    assert "`page=added, links=skipped (declined)`" in text
    assert "Start from the value of the page itself" in text
    assert "does not depend on the host" in text


def test_rules_and_markers_name_the_page_and_its_repo_owned_conventions_section():
    for section in (_rules(), _markers()):
        assert PAGE in section
        assert "`## This project's conventions` section of `wiki/Writing-The-Docs.md`" in section
        assert "carries no markers" in section
        assert "never changes it" in section
    assert "sits directly below the end marker" in _markers()
    assert "never compares it with the template" in _markers()


def test_rules_make_the_link_appends_the_one_change_to_an_existing_home_or_sidebar():
    rules = _rules()
    assert "The one change a re-run may make to an existing Home or sidebar" in rules
    assert "one appended link line to `Writing-The-Docs.md`, after its own yes" in rules


def test_step_4_offers_the_page_on_its_own_question_after_the_starter_pages():
    step = _step(4, 5)
    assert step.count("**The docs standard page.**") == 1
    assert "Ask on its own question, after the starter pages" in step
    assert "Say that the two link questions for Home and the sidebar follow" in step
    assert "The template is `wiki/Writing-The-Docs.md`" in step
    assert "When it exists, follow the Markers section" in step
    assert "so write it on an unknown host too" in step
    assert step.index("**The docs standard page.**") > step.index("each only when it is missing")


def test_step_4_skips_the_page_and_the_link_questions_when_the_checker_was_refused():
    step = _step(4, 5)
    assert "Skip this step if step 2 was refused" in step
    assert "That covers the docs standard page and its link questions too" in step


def test_step_4_asks_one_link_question_per_file_that_does_not_link_the_page():
    step = _step(4, 5)
    assert step.count("**The link appends.**") == 1
    assert "Ask one question per file" in step
    assert "A link counts as present when any line links `Writing-The-Docs.md`" in step
    assert "just wrote from the template already holds the link, so it gets no question" in step
    assert "If the page was declined and does not exist, ask no link question" in step
    assert "Append one line and change no other line" in step
    assert "Show the append as a diff" in step
    assert "Write it in the file's own line ending" in step


def test_step_4_places_the_home_link_after_the_contributing_links_or_the_last_link():
    step = _step(4, 5)
    home_line = (
        "- [Writing the docs](Writing-The-Docs.md): "
        "page kinds, audience, readability rules, glossary and certainty labels"
    )
    assert f"The Home line is `{home_line}`" in step
    assert "after the last link line of the `## Contributing` section" in step
    assert "a `##` heading whose text starts with `Contributing`, in any letter case" in step
    assert "Without that heading, put it after the last link line of the file" in step
    assert "When that section holds no link line, put it directly under the heading" in step
    assert "gets the line before its closing comment, or at its end when it has none" in step


def test_step_4_writes_the_sidebar_line_as_a_top_level_link():
    step = _step(4, 5)
    assert "The sidebar line is a top-level link" in step
    assert "even when the sidebar ends in an indented group" in step
    assert "Give it a purpose only when the sidebar's top-level links have one" in step


def test_step_4_says_the_check_keeps_failing_after_a_declined_link():
    step = _step(4, 5)
    assert "After a no, say that the check keeps failing until the link is added by hand" in step
    assert "on GitLab that pushes stay blocked" in step


def test_step_4_runs_the_checker_after_the_link_writes():
    step = _step(4, 5)
    assert step.index("run `python scripts/check_docs.py`") > step.index("**The link appends.**")


def test_step_8_reads_the_page_back_and_checks_its_markers_once_each():
    step = _step(8, 9)
    assert "Read `wiki/Writing-The-Docs.md` back too" in step
    assert "begin and end marker lines appear once each" in step
    assert "Read a Home or sidebar that got a link append back" in step


def test_template_glossary_section_says_archive_adds_lexicon_terms_and_never_changes_an_entry():
    page = (TEMPLATES / "wiki" / PAGE).read_text(encoding="utf-8")
    section = page.split("\n## Glossary\n", 1)[1].split("\n## ", 1)[0]
    assert "`/jois-code:archive` adds an entry for each term of the data folder's lexicon" in section
    assert "never changes an entry that exists" in section
    assert "so you can edit any entry by hand" in section


def test_description_mentions_the_docs_standard_page():
    description = next(
        line for line in _frontmatter().splitlines() if line.startswith("description:")
    )
    assert "docs standard page" in description


# OpenSpec planning rules (change plan-wiki-pages-in-opsx)

def _step_7():
    return _step(7, 8)


def test_step_7_writes_the_four_blocks_as_one_write_with_one_question():
    step = _step_7()
    assert "**The four blocks are one write.**" in step
    assert "**The four blocks are one write.** Ask once. The templates" in step
    assert "the archive check needs the planning rules" in step
    assert "like step 4 of `/jois-init:opsx`, which writes two blocks on one question" in step
    assert "Show one diff (`git diff openspec/config.yaml`) for all four and ask once before keeping it" in step
    assert "A no restores the file as it was before the blocks were written, and reports `skipped (declined)`" in step
    assert "The old archive block then stays, because it works on its own" in step


def test_step_7_names_the_four_templates_and_their_lists():
    step = _step_7()
    assert "`openspec-proposal-rules.yml` into the list `rules.proposal`" in step
    assert "`openspec-tasks-rules.yml` into the list `rules.tasks`" in step
    assert "`openspec-apply-guidance.yml` into the `guidance:` list of `operations.apply`" in step
    assert "`openspec-archive-guidance.yml` into the `guidance:` list of `operations.archive`" in step
    for name in (
        "openspec-proposal-rules.yml",
        "openspec-tasks-rules.yml",
        "openspec-apply-guidance.yml",
        "openspec-archive-guidance.yml",
    ):
        assert step.count(name) == 1
        assert (TEMPLATES / name).is_file()


def test_step_7_places_the_blocks_by_list_and_keeps_the_project_entries():
    step = _step_7()
    assert "identify a block by the list that holds it" in step
    assert "Create `rules:` before `operations:`" in step
    assert "no uncommented top-level `rules:` key" in step
    assert "The stock config has a commented example, and it does not count" in step
    assert "Append each block at the end of its list, after the project's own entries" in step
    assert "Indent each block to match its list" in step
    assert "four spaces for a rules list and six for a guidance list" in step
    assert "Skip a list that is not a block list" in step
    assert "flow style" in step
    assert "Never rewrite it" in step


def test_step_7_checks_that_the_yaml_parses_and_restores_the_file():
    step = _step_7()
    assert "run `openspec list`, or `openspec status`" in step
    assert "Restore the file, report `skipped` and say it was restored" in step
    allowed = next(line for line in _frontmatter().splitlines() if line.startswith("allowed-tools:"))
    assert "Bash(openspec list:*)" in allowed
    assert "Bash(openspec status:*)" in allowed


def test_step_7_offers_hand_written_archive_lines_for_removal_after_the_blocks_are_accepted():
    step = _step_7()
    assert "**Hand-written docs lines come first.**" not in step
    assert step.index("**The four blocks are one write.**") < step.index("**The write.**")
    assert step.index("A no restores the file as it was before the blocks were written") < step.index("**Hand-written docs lines come after a yes.**")
    assert "After the user keeps the four blocks, look for entries outside every marker block that name `wiki/`" in step
    assert "After a no to the four blocks, ask no removal question, because the hand line is then the project's only docs guidance besides the old block" in step
    assert "In `operations.archive.guidance`, show each such entry and ask on its own question whether to remove it" in step
    assert "A no keeps it, and say that it may repeat or contradict the managed lines" in step
    assert "In `rules.proposal` and `rules.tasks`, only name each such entry in the findings and change nothing" in step
    assert "Never look inside a `jois-init:opsx` block" in step
    assert "Never touch the `jois-init:opsx` blocks" in step


def test_markers_section_allows_the_one_hand_line_exception():
    markers = _markers()
    assert "Keep every line outside the markers as it is. The one exception is a hand-written `wiki/` entry in `operations.archive.guidance`, removed only after its own yes (step 7)." in markers


def test_markers_section_tells_the_four_openspec_blocks_apart_by_their_list():
    markers = _markers()
    assert "The four OpenSpec blocks in `openspec/config.yaml` share one marker text" in markers
    assert "by the list that holds each, never by the marker alone" in markers


def test_files_without_markers_says_the_openspec_section_is_four_blocks():
    section = _section("Files without markers")
    assert "The OpenSpec section template is four blocks, one per list, written as step 7 says" in section
    assert "A YAML block is the exception to the blank line: it goes at the end of its list with no blank line" in section


def test_step_8_checks_the_openspec_markers_once_per_list():
    step = _step(8, 9)
    assert "check the markers once per list" in step
    assert "each of the four lists holds one begin and one end marker line of its docs block" in step


def test_step_9_defines_the_mixed_openspec_guidance_value():
    step = _text().split("\n9. **", 1)[1].split("\n## ", 1)[0]
    assert "`OpenSpec guidance` covers all four blocks of step 7" in step
    assert "It is `replaced` when any block was replaced, otherwise `added` when any block was added, otherwise `unchanged`" in step
    assert "name the list and say its block was not written" in step
