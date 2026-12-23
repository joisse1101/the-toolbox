import re
from pathlib import Path

import pytest

TOOLKIT = Path(__file__).resolve().parents[1]
PR_COMMANDS = ["write-pr.md", "update-pr.md"]

MERGE_HOOK = re.compile(r"-match '([^']+)'")
GLAB_TWIN_PREFIXES = {"gh pr edit": "glab mr update", "gh pr": "glab mr", "gh": "glab"}  # longest first

BLOCKED_CALLS = [
    "gh pr merge 5 -s -d",
    "gh pr create --auto",
    "glab mr merge 5 --squash",
    "glab mr accept 5",
    "glab mr create --auto-merge",
    "glab mr create --when-pipeline-succeeds",
    "glab api -X PUT projects/1/merge_requests/5/merge",
    # a quoted full path, as the hook sees it inside JSON text
    r'\"C:\\Program Files\\glab\\glab.exe\" mr merge 5',
]
ALLOWED_CALLS = [
    "glab mr create --description-file x.md --yes",
    "glab mr list --source-branch b",
    "glab mr update 5 --target-branch main",
    "gh pr list --head b",
]
HOST_TABLE_CALLS = [
    "gh auth status",
    "glab auth status --hostname <host>",
    "gh repo view --json defaultBranchRef -q .defaultBranchRef.name",
    "glab repo view -F json",
    "gh pr list --head <branch> --state open",
    "glab mr list --source-branch <branch>",
    'gh pr create --base <base> --head <branch> --title "<title>" --body-file <path>',
    'glab mr create --target-branch <base> --source-branch <branch> --title "<title>" --description-file <path> --yes',
    "gh pr edit <n> --base <base>",
    "glab mr update <n> --target-branch <base>",
    "gh pr view",
    "glab mr view",
    "gh pr edit <n> --body-file <path>",
    "glab mr update <n> --description-file <path>",
    "gh pr merge <n> -s",
    "glab mr merge <n> --squash",
    "gh pr merge <n> -s -d",
    "glab mr merge <n> --squash --remove-source-branch",
]
OLD_HOOK =r"gh\s+(pr\s+(merge|.*--auto)|api\b.*merge)"


def _text(name):
    return (TOOLKIT / "commands" / "jois-git" / name).read_text(encoding="utf-8")


def _sources_section(name):
    return _text(name).split("### Sources of a bullet", 1)[1].split("\n### Missing verification", 1)[0]


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_an_openspec_change_still_gives_its_tasks_md_results(name):
    sources = _sources_section(name)

    assert "A group whose commits touch an OpenSpec change also reads that change's `tasks.md`." in sources
    assert "Source `tasks.md N.N, result recorded`." in sources


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_author_verification_reads_the_slice_result_files(name):
    sources = _sources_section(name)

    assert "Glob `**/slices/*/validation.md`, `**/slices/*/validation.partial.md` and `**/slices/*/review.md`" in sources
    assert "`Tested commit:` in a validation file, `Reviewed commit:` in `review.md`" in sources


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_slice_results_count_only_for_a_commit_on_this_branch(name):
    sources = _sources_section(name)

    assert "`git merge-base --is-ancestor <commit> HEAD` succeeds" in sources
    assert "`git merge-base --is-ancestor <commit> origin/<base>` fails" in sources


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_out_of_date_slice_results_give_no_bullet(name):
    sources = _sources_section(name)

    assert "lists only paths under `wiki/`" in sources
    assert "tell the user the file is out of date" in sources
    assert "write no bullet from it" in sources


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_an_unvalidated_slice_is_reported_with_its_failing_claims(name):
    sources = _sources_section(name)

    assert "| `validation.md` with `Validated: no` |" in sources
    assert "one sub-bullet per claim that is not `met`" in sources
    assert "never call a slice validated that the file does not" in sources


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_review_bullet_lists_what_was_known_and_not_fixed(name):
    sources = _sources_section(name)

    assert "| `review.md` with `Review: run` |" in sources
    assert "one sub-bullet per line under `## Known, not fixed`" in sources
    assert "| `review.md` with `Review: not run` |" in sources


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_bullets_are_tagged_with_the_slice_file_they_came_from(name):
    tags = _text(name).split("### Sources\n", 1)[1]

    for tag in ["`validation.md`", "`validation.partial.md`", "`review.md`", "`ARCHIVED.md`", "`chat`", "`user`"]:
        assert f"- {tag}" in tags


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_a_reduced_slice_gives_its_evidence_from_archived_md(name):
    sources = _sources_section(name)

    assert "glob `**/slices/*/ARCHIVED.md`" in sources
    assert "| `ARCHIVED.md` |" in sources
    assert "holds no current `validation.md` and no current `review.md`" in sources
    assert "(tested commit, run, claim counts)" in sources
    assert "(status, reviewed commit, fix rounds, checks)" in sources
    assert "Source `ARCHIVED.md`." in sources


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_known_lines_moved_to_the_wiki_are_read_through_their_link(name):
    sources = _sources_section(name)

    assert "`### Known, not fixed` and `### Not fixed by design`" in sources
    assert "one link to a wiki page, written `See [<heading>](<path>#<anchor>)`" in sources
    assert "such as `See [Known limits](<path>#known-limits)`" in sources
    assert "read the lines under the linked heading" in sources
    assert "If the file or heading is missing, write the link as the sub-bullet and say the lines could not be read" in sources


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_a_current_result_file_still_comes_before_archived_md(name):
    sources = _sources_section(name)

    assert "it comes after a current `validation.md` or `review.md`" in sources
    assert "read that file as above and take from `ARCHIVED.md` only what the folder lacks" in sources


def test_both_commands_share_the_same_result_file_section():
    assert _sources_section("write-pr.md") == _sources_section("update-pr.md")


def _host_section(name):
    return _text(name).split("\n## Host\n", 1)[1].split("\n## Steps\n", 1)[0]


def test_both_commands_share_the_same_host_section():
    assert _host_section("write-pr.md") == _host_section("update-pr.md")


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_host_section_comes_right_before_the_steps(name):
    text = _text(name)

    assert text.index("\n## Host\n") < text.index("\n## Steps\n")
    assert "\n## " not in _host_section(name)


@pytest.mark.parametrize("name", PR_COMMANDS)
@pytest.mark.parametrize("call", HOST_TABLE_CALLS)
def test_the_host_section_names_every_call_of_the_mapping_table(name, call):
    assert f"`{call}`" in _host_section(name)


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_host_section_never_shows_description_as_a_flag_to_use(name):
    host = _host_section(name)
    without_file_flag = host.replace("--description-file", "")

    for line in without_file_flag.splitlines():
        if "--description" in line:
            assert "Never" in line, line


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_host_section_names_the_glab_install_folder_and_never_installs(name):
    host = _host_section(name)

    assert r"`C:\Program Files\glab\glab.exe`" in host
    assert "Never install `glab`." in host
    assert "Never add its folder to PATH" in host


def _steps_and_summary(name):
    return _text(name).split("\n## Steps\n", 1)[1].split("\n## PR body template\n", 1)[0].split("\n## Guidelines\n", 1)[0]


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_merge_commands_of_both_hosts_are_named_with_the_branch_rule(name):
    steps = _steps_and_summary(name)

    assert "`glab mr merge <n> --squash --remove-source-branch`" in steps
    assert "`glab mr merge <n> --squash`" in steps
    assert "`gh pr merge <n> -s -d`" in steps
    assert "`gh pr merge <n> -s`" in steps
    assert "without the branch-deleting option" in steps


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_summary_warns_about_delete_source_branch_on_gitlab(name):
    steps = _steps_and_summary(name)

    assert 'untick "Delete source branch"' in steps
    assert "a merge request that another one is based on" in steps or "the merge request that another one is based on" in steps
    assert "any branch the user will reuse" in steps


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_steps_use_the_host_table_not_a_bare_gh_call(name):
    steps = _steps_and_summary(name)

    assert 'the "Create" call' in steps or 'the "Update body" call' in steps
    assert 'the "Change target" call' in steps or "`glab mr update <n> --target-branch <base>`" in steps
    assert "Start with the Host section" in steps
    assert "gh pr create" not in steps


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_summary_retargets_a_stack_with_glab_mr_update(name):
    steps = _steps_and_summary(name)

    assert "glab mr update <n> --target-branch <" in steps


def test_write_pr_keeps_the_branch_of_a_stack_base_on_gitlab():
    steps = _steps_and_summary("write-pr.md")

    assert "`--remove-source-branch=false`" in steps
    assert "is the base of another request of this run" in steps
    assert "Add no `--remove-source-branch` option for any other request" in steps


def test_update_pr_refreshes_a_gitlab_request_from_a_file():
    host = _host_section("update-pr.md")

    assert "`glab mr update <n> --description-file <path>`" in host
    assert "`glab mr update <n> --target-branch <base>`" in host
    assert 'the "Update body" call' in _steps_and_summary("update-pr.md")


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_gitlab_wording_is_stated_once_in_the_host_section(name):
    host = _host_section(name)

    assert 'call the item a "merge request" and number it `!<n>`' in host
    assert "On GitHub, keep \"PR\" and `#<n>`" in host


def _frontmatter(name):
    return _text(name).split("---\n", 2)[1]


def _hook_expression(name):
    return MERGE_HOOK.search(_frontmatter(name)).group(1)


def _allowed_tools(name):
    line = next(l for l in _frontmatter(name).splitlines() if l.startswith("allowed-tools:"))
    return re.findall(r"Bash\(([^)]*)\)", line)


def _glab_twin(entry):
    for prefix, twin in GLAB_TWIN_PREFIXES.items():
        if entry.startswith(prefix) and entry[len(prefix)] in " :":
            return twin + entry[len(prefix):]
    raise AssertionError(entry)


@pytest.mark.parametrize("name", PR_COMMANDS)
@pytest.mark.parametrize("call", BLOCKED_CALLS)
def test_the_hook_blocks_every_way_to_merge(name, call):
    assert re.search(_hook_expression(name), call, re.IGNORECASE)


@pytest.mark.parametrize("name", PR_COMMANDS)
@pytest.mark.parametrize("call", ALLOWED_CALLS)
def test_the_hook_lets_the_ordinary_calls_through(name, call):
    assert not re.search(_hook_expression(name), call, re.IGNORECASE)


def test_both_commands_carry_the_same_hook_expression():
    assert _hook_expression("write-pr.md") == _hook_expression("update-pr.md")


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_every_gh_entry_has_a_glab_twin(name):
    entries = _allowed_tools(name)

    for entry in [e for e in entries if e.startswith("gh ")]:
        assert _glab_twin(entry) in entries, f"{entry} has no glab twin"


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_no_allowed_tool_merges(name):
    for entry in _allowed_tools(name):
        assert not re.search(_hook_expression(name), entry, re.IGNORECASE), entry


def test_the_old_hook_expression_misses_the_glab_calls():
    glab_calls = [c for c in BLOCKED_CALLS if "glab" in c]
    missed = [c for c in glab_calls if not re.search(OLD_HOOK, c, re.IGNORECASE)]

    assert missed == glab_calls


def _body_section(name):
    return _text(name).split("\n## PR body template\n", 1)[1].split("\n## Author Verification\n", 1)[0]


def test_write_pr_and_update_pr_can_be_started_by_the_run_command():
    assert "disable-model-invocation" not in _frontmatter("write-pr.md")
    assert "disable-model-invocation" not in _frontmatter("update-pr.md")
    assert "Reply with <word> to do this" in _text("update-pr.md")
    assert "update-pr never merges" in _frontmatter("update-pr.md")


def test_write_pr_description_says_when_claude_may_start_it():
    description = next(l for l in _frontmatter("write-pr.md").splitlines() if l.startswith("description:"))

    assert "only when the user asks" in description
    assert "/jois-code:run" in description


def test_write_pr_still_waits_for_the_confirmation_word_before_any_push():
    text = _text("write-pr.md")

    assert "- Never push or create anything before the user types the confirmation word." in text
    assert "Reply with <word> to open these PRs" in text


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_body_template_has_a_scope_subsection_from_the_slice_document(name):
    body = _body_section(name)

    assert "### Scope\n" in body
    assert "**In scope:**" in body
    assert "**Out of scope:**" in body
    assert "`UC-<slice>.md`" in body
    assert "that no `Verify:` line of the slice's `tasks.md` names" in body
    assert "`## Open questions`" in body
    assert "the `AC id` of each row of its Acceptance criteria table" in body


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_a_reduced_slice_lists_story_titles_only_in_scope(name):
    body = _body_section(name)

    assert "list only the story Titles that `ARCHIVED.md` records" in body
    assert "write no out-of-scope list" in body


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_body_template_lists_decisions_made_without_review(name):
    body = _body_section(name)

    assert "### Decisions made without review\n" in body
    assert "`<stage>: <question> | <options> | <choice> | <reason>`" in body
    assert "one bullet per entry" in body
    assert "Omit the subsection when no slice has an entry in either place" in body


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_a_reduced_slice_gives_its_scope_and_decisions_from_archived_md(name):
    body = _body_section(name)

    assert "copy the **In scope** and **Out of scope** lists of the `## Scope` section of `ARCHIVED.md`" in body
    assert "for a folder that holds `ARCHIVED.md` and no `decisions.md`" in body
    assert "`## Decisions made without review` heading of `ARCHIVED.md`" in body


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_a_reduced_slice_gives_its_test_commands_from_archived_md(name):
    steps = _text(name).split("\n### How to Test This PR\n", 1)[1].split("\n### Sources\n", 1)[0]

    assert "When the slice folder holds no `validation.md`, the `### Commands and pages` list" in steps


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_currency_rule_ignores_deleted_working_files_but_not_edited_ones(name):
    sources = _sources_section(name)

    assert (
        "deletions of the slice's own working files and `designs/` copies, "
        "as `git diff --name-only --diff-filter=D <commit> HEAD` lists them"
    ) in sources
    assert "An edit to a `designs/` copy or to a working file other than `tasks.md` is a change." in sources


def test_both_commands_share_the_same_body_template_section():
    assert _body_section("write-pr.md") == _body_section("update-pr.md")


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_currency_rule_allows_the_slices_own_archive_files(name):
    assert "lists only paths under `wiki/` or the slice's own `ARCHIVED.md`, `source.json` and `tasks.md`" in _text(name)


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_currency_rule_also_allows_the_root_claude_md_only(name):
    text = _text(name)
    assert "or the root `CLAUDE.md` (a `CLAUDE.md` in a subfolder is a change), because none of these changes the code" in text


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_archive_removes_the_working_files_and_the_pr_bullet_keeps_the_question(name):
    text = _text(name)
    assert "`/jois-code:archive` removes this local file when it runs" in text
    assert "Archive removes the result files when it runs" in text
    assert "cleanup mode" not in text
    assert "with the stage, the question, the choice and the reason" in text


def _step(name, number, next_number):
    steps = _text(name).split("\n## Steps\n", 1)[1].split("\n## ", 1)[0]
    return steps.split(f"\n{number}. **", 1)[1].split(f"\n{next_number}. **", 1)[0]


def _unarchived_section(name):
    return _text(name).split("\n## Unarchived work\n", 1)[1].split("\n## Host\n", 1)[0]


def test_both_commands_share_the_same_unarchived_work_section():
    assert _unarchived_section("write-pr.md") == _unarchived_section("update-pr.md")


@pytest.mark.parametrize("name,step", [("write-pr.md", 2), ("update-pr.md", 4)])
def test_each_command_checks_for_unarchived_work_after_reading_the_commits(name, step):
    assert "run the Unarchived work section" in _step(name, step, step + 1)


@pytest.mark.parametrize("name,step", [("write-pr.md", 7), ("update-pr.md", 8)])
def test_each_presentation_shows_the_unarchived_warning_lines(name, step):
    assert "warning lines of the Unarchived work section" in _step(name, step, step + 1)


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_each_command_may_start_a_stage_and_ask_about_it(name):
    line = next(l for l in _frontmatter(name).splitlines() if l.startswith("allowed-tools:"))
    tools = [t.strip() for t in line.split(":", 1)[1].split(", ")]

    assert "Skill" in tools
    assert "AskUserQuestion" in tools


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_unarchived_work_offers_both_answers_and_keeps_the_confirmation_word(name):
    section = _unarchived_section(name)

    assert '"Archive first (Recommended)"' in section
    assert '"Go on without archiving"' in section
    assert "this command still waits for its confirmation word before any push" in section


def test_update_pr_points_to_land_and_restacks_one_branch():
    text = _text("update-pr.md")

    assert "disable-model-invocation" not in _frontmatter("update-pr.md")
    assert "`/jois-git:land` restacks a whole stack" in _step("update-pr.md", 3, 4)
    assert "`/jois-git:land` restacks the PRs above this one" in _step("update-pr.md", 8, 9)
    assert "`git rebase --onto origin/<default> <old-base> <branch>`" in text


def test_write_pr_bases_an_independent_group_on_the_default_branch():
    grouping = _step("write-pr.md", 3, 4)
    opening = _step("write-pr.md", 8, 9)

    assert "depends on no other group is based on `<base>` directly" in grouping
    assert "Only a group that depends on another group is based on the group before it" in grouping
    assert "depends on no other group is never retried on another group's branch" in opening


def test_write_pr_summary_points_to_land_for_the_restack():
    summary = _text("write-pr.md").split("\n## Final summary\n", 1)[1].split("\n## Guidelines\n", 1)[0]

    assert "`/jois-git:land` restacks it after a base PR merges" in summary
