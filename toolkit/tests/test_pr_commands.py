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

    assert "Glob `**/slices/**/validation.md`, `**/slices/**/validation.partial.md` and `**/slices/**/review.md`" in sources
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

    assert "glob `**/slices/**/ARCHIVED.md`" in sources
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


@pytest.mark.parametrize("name", ["write-pr.md", "update-pr.md", "land.md"])
def test_each_pr_command_description_names_both_hosts(name):
    description = next(l for l in _frontmatter(name).splitlines() if l.startswith("description:"))

    assert "GitHub" in description
    assert "GitLab merge request" in description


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
    return _text(name).split("\n## Unarchived work\n", 1)[1].split("\n## Sync with the default branch\n", 1)[0]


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
    assert "`/jois-git:land` restacks a stack, one PR after each merge" in _step("update-pr.md", 3, 4)
    assert "`/jois-git:land` restacks a stack, one PR after each merge" in _step("update-pr.md", 8, 9)
    assert "`git rebase --onto origin/<default> <old-base> <branch>`" in text


def test_update_pr_restacks_only_after_the_base_pr_merged_and_its_branch_is_left():
    restack = _step("update-pr.md", 3, 4)

    assert "shows a merged PR into the default branch" in restack
    assert "`git ls-remote --heads origin <old-base-branch>` still finds the branch" in restack
    assert "A base that has an open PR, or no PR, is left alone." in restack


def test_update_pr_finds_the_old_base_by_the_shared_section_from_the_merged_prs():
    restack = _step("update-pr.md", 3, 4)

    assert (
        '`gh pr list --author "@me" --state merged --limit 30 --json number,headRefName,baseRefName,headRefOid,mergeCommit`'
    ) in restack
    assert "`squash_commit_sha` and `merge_commit_sha`" in restack
    assert "find `<old-base>` by the Old base section" in restack
    assert "When the branch holds its merge commit, there is no rebase." in restack


def test_update_pr_offers_no_restack_without_a_certain_old_base():
    restack = _step("update-pr.md", 3, 4)

    assert (
        "offer no restack, change nothing, ask for the last commit of the merged PR and end the turn"
    ) in restack
    assert "When the user names a commit, use it as `<old-base>`" in restack


def test_update_pr_counts_the_commits_and_size_of_a_restack_from_the_old_base():
    reading = _step("update-pr.md", 4, 5)

    assert '`git log --reverse --format="%h %s" <old-base>..HEAD`' in reading
    assert "`git diff --numstat <old-base>..HEAD`" in reading
    assert "Read every `origin/<base>` in the later steps and sections" in reading


def test_update_pr_presents_the_restack_in_order_and_names_the_old_base():
    presenting = _step("update-pr.md", 8, 9)
    restack = next(line for line in presenting.splitlines() if "The restack, if any:" in line)

    assert restack.index("git rebase --onto") < restack.index('"Change target"') < restack.index("--force-with-lease")
    assert "the old base commit `<old-base>` with its subject, and how it was found" in presenting


def test_update_pr_changes_the_base_before_the_lease_push():
    applying = _step("update-pr.md", 9, 10)

    rebase = applying.index("`git rebase --onto origin/<default> <old-base> <branch>`")
    retarget = applying.index('run the "Change target" call to `<default>`')
    push = applying.index("`git push --force-with-lease=<branch>:<old-head> origin <branch>`")
    assert rebase < retarget < push
    assert "When it fails, do not push: put the branch back" in applying


def test_update_pr_puts_the_base_and_the_branch_back_when_the_push_fails():
    applying = _step("update-pr.md", 9, 10)

    assert 'When the push fails, run "Change target" back to `<old-base-branch>`, put the branch back' in applying
    assert "When the call back fails too, report that as well." in applying
    assert "`git branch -f <branch> <head-before>`" in applying
    assert "git switch:*" in _allowed_tools("update-pr.md")


def test_update_pr_aborts_a_conflicting_rebase_before_any_base_change():
    applying = _step("update-pr.md", 9, 10)
    conflict = next(line for line in applying.splitlines() if "On a conflict" in line)

    assert "`git rebase --abort`, leave the branch as it was, report the conflict and stop" in conflict
    assert applying.index(conflict) < applying.index('"Change target"')


def test_update_pr_names_the_old_base_branch_apart_from_the_old_base_commit():
    summary = _step("update-pr.md", 10, 11)

    assert "`git push origin --delete <old-base-branch>`" in summary
    assert "<old-base>" not in summary
    assert "- Never delete the old base branch." in _text("update-pr.md")


def test_update_pr_never_reopens_a_pr_that_its_deleted_base_closed():
    check = _step("update-pr.md", 1, 2)

    assert "closed by the host when its base branch was deleted" in check
    assert "say it cannot be reopened and to use `/jois-git:write-pr`, then stop" in check


def test_write_pr_bases_an_independent_group_on_the_default_branch():
    grouping = _step("write-pr.md", 3, 4)
    opening = _step("write-pr.md", 8, 9)

    assert "depends on no other group is based on `<base>` directly" in grouping
    assert "Only a group that depends on another group is based on the group before it" in grouping
    assert "depends on no other group is never retried on another group's branch" in opening


def test_write_pr_summary_points_to_land_for_the_restack():
    summary = _text("write-pr.md").split("\n## Final summary\n", 1)[1].split("\n## Guidelines\n", 1)[0]

    assert "`/jois-git:land` restacks it after a base PR merges" in summary


def _verification_section(name):
    return _text(name).split("\n## Author Verification\n", 1)[1]


def test_both_commands_share_the_same_author_verification_section():
    assert _verification_section("write-pr.md") == _verification_section("update-pr.md")


def _stack_mode():
    return _text("write-pr.md").split("\n## Stack mode\n", 1)[1].split("\n## Final summary\n", 1)[0]


def test_stack_mode_sits_between_the_steps_and_the_final_summary():
    text = _text("write-pr.md")

    assert text.index("\n## Steps\n") < text.index("\n## Stack mode\n") < text.index("\n## Final summary\n")


def test_stack_mode_opens_one_pr_per_branch_and_never_groups_cuts_or_renames():
    stack = _stack_mode()

    assert "Open one PR for each branch of a stack, with the branches as they are." in stack
    assert "Do not group commits by concern, and create or rename no branch." in stack
    assert "`stack <branch> ...` takes the named branches." in stack
    assert "`stack` with no names takes the current branch and every unmerged local branch whose tip it contains." in stack
    assert "A branch that holds more than one concern still gets one PR." in stack
    assert "Say in the presentation that it mixes concerns." in stack
    assert "when a named branch does not exist or is the default branch" in stack


def test_stack_mode_is_offered_on_a_stacked_branch_before_the_open_pr_stop():
    check = _step("write-pr.md", 1, 2)

    assert "first see whether it contains another unmerged local branch" in check
    assert "ask once with AskUserQuestion, and create nothing before the answer" in check
    assert '"Keep the branches as a stack (Recommended)"' in check
    assert "If it contains none, ask no question about a stack." in check
    assert "With the argument `stack`, follow the Stack mode section in place of steps 1 to 3." in check
    assert check.index("AskUserQuestion") < check.index("If it shows a PR, report it and stop.")


def test_stack_mode_bases_each_pr_on_the_branch_below_it():
    stack = _stack_mode()

    for command in [
        '`git for-each-ref --format="%(refname:short)" refs/heads`',
        "`git merge-base --is-ancestor <branch> origin/<base>` fails",
        "`git merge-base --is-ancestor <other> <branch>` succeeds",
        "`git rev-list --count origin/<base>..<other>`",
    ]:
        assert command in stack
    assert "is not the last head commit of a merged request" in stack
    assert "The local `<base>` is never a member of a stack." in stack
    assert "With none, the base is the default branch." in stack
    assert "they cannot be ordered. Name both and stop." in stack
    assert "A base that was not named and has no open PR is added to the stack" in stack
    assert "Show each one as added." in stack
    assert 'is marked "any order"' in stack


def test_stack_mode_reuses_a_branch_that_has_an_open_pr():
    stack = _stack_mode()

    assert "A branch with an open PR gets no second PR. It is a base only" in stack
    assert "differs from `git rev-parse origin/<branch>`, hold back it and everything above it" in stack
    assert "`/jois-git:update-pr`" in stack
    assert "An open PR on one branch does not stop the command." in stack


def test_stack_mode_holds_back_a_branch_that_is_not_ready_and_those_above_it():
    stack = _stack_mode()

    assert "A branch that is held back gets no PR, and neither does any branch above it." in stack
    assert "Name each with the reason." in stack
    assert "`git log -1 --format=%s <branch>` holds the word `wip`" in stack
    assert "**Secret scan:** step 4 blocks it." in stack
    assert "ask once with AskUserQuestion, naming every such branch and its work" in stack
    assert '"Hold them back, with the branches above them"' in stack
    assert "Stack mode never starts an archive" in stack


def test_stack_mode_reads_the_evidence_from_each_branch():
    stack = _stack_mode()

    for rule in [
        "read every commit and file from that tip",
        "`origin/<base>..HEAD` becomes `<base ref>..<branch>`",
        "`git ls-tree -r --name-only <branch>`",
        "`git show <tip>:<path>`, never from the checked-out files",
        "Git Bash on Windows rewrites `feat/a:.plans/x` as a file path",
        "when `git diff --name-only <base ref>...<branch>` touches its folder",
        "A PR lists no slice or change that only its base holds.",
        "A result file that git ignores is read from the worktree that has the branch checked out",
        "Note `<tip>`, the commit id that `git rev-parse <branch>` prints, before anything changes a branch",
    ]:
        assert rule in stack


def test_stack_mode_attributes_a_wholly_ignored_slice_folder_by_its_recorded_commit():
    assert (
        "A slice folder that git ignores as a whole is never touched by a diff. "
        "Such a slice belongs to the PR whose `<base ref>..<branch>` holds the commit its result file records."
    ) in _stack_mode()


def _stack_part(heading):
    return _stack_mode().split(f"\n### {heading}\n", 1)[1].split("\n### ", 1)[0]


def test_one_word_opens_the_whole_stack_and_nothing_happens_before_it():
    presenting = _stack_part("Presenting the stack")

    assert "Show everything in one message" in presenting
    assert "columns order, head, base, size and warnings" in presenting
    assert "Name one confirmation word for the whole stack" in presenting
    assert "Before that word, push nothing and create nothing." in presenting
    assert "show the whole stack again with a new word" in presenting


def test_stack_mode_pushes_and_creates_lowest_first_without_a_switch():
    opening = _stack_part("Opening the stack")

    assert "starts only after the word" in opening
    assert "one branch at a time, the lowest first" in opening
    assert "`git push -u origin <branch>`, with no switch" in opening
    assert 'the "Create" call' in opening
    assert "`--remove-source-branch=false` to each request that another one is based on" in opening


def test_an_unpublished_branch_is_marked_and_moved_only_when_never_pushed():
    moving = _stack_part("Moving a branch")

    assert "whose target was the default branch" in moving
    assert "`git merge-base --is-ancestor <commit> origin/<base>` fails" in moving
    assert "`git fetch origin <commit>` once" in moving
    assert "`git ls-remote --heads origin <branch>` prints nothing" in moving
    assert "`git branch -r --contains <oldest>` lists nothing" in moving
    assert "Never force-push it here." in moving
    assert "`git push --force-with-lease origin <branch>`" in moving
    assert "Name the worktree and hold back the whole stack." in moving


def test_a_stack_moves_before_the_presentation_also_when_only_the_default_branch_moved():
    moving = _stack_part("Moving a branch")

    assert "Stack mode moves branches before it presents the stack" in moving
    assert "`git merge-base --is-ancestor origin/<base> <branch>` fails" in moving
    assert "`<old-base>` is `git merge-base <branch> origin/<base>`" in moving
    assert "`git status --porcelain --untracked-files=no`" in moving
    assert "Finish every read of Reading each branch." in moving
    assert "moves too, so that it stays on its stack" in moving


def test_a_stack_with_a_pushed_open_or_stranding_branch_is_left_with_a_warning():
    moving = _stack_part("Moving a branch")

    for rule in [
        "Leave the whole stack as it is when one of these holds.",
        "A branch of it has an open PR. Name `/jois-git:update-pr`.",
        "A branch of it is on the remote",
        "`git rev-list --merges origin/<base>..<branch>`",
        "A local branch outside the stack is built on one of its branches",
        "still open its PRs",
    ]:
        assert rule in moving


def test_a_move_keeps_changed_pairs_and_restores_the_old_tip_otherwise():
    moving = _stack_part("Moving a branch")

    assert "`git rebase --onto origin/<base> <old-base> <branch>`" in moving
    assert "`git rebase --abort`" in moving
    assert "every pair is `=` or `!`, none is `<` or `>`" in moving
    assert "that number is at least 1" in moving
    assert "Name each commit of a `!` pair" in moving
    assert "`git branch -f <branch> <old tip>`" in moving
    assert "`git rebase --onto <branch below> <old tip below> <branch>`" in moving


def test_only_the_top_branches_of_a_stack_are_tested_and_the_start_is_restored():
    testing = _stack_part("Testing the stack")

    for rule in [
        "Run tests on top branches only, as Missing verification says",
        "`git diff --name-only origin/<base>...<branch>`",
        "In a stack that was not moved, a top branch with usable verification gets no run.",
        "switch back to the starting branch",
        "A failed run stops the command before the confirmation word.",
        "Do not ask what the user ran for a lower branch whose top branch was tested.",
    ]:
        assert rule in testing


def test_stack_bodies_name_the_tested_branch_and_what_ran_before_a_move():
    testing = _stack_part("Testing the stack")

    assert "The documented tests ran on <top branch>" in testing
    assert "are from before the move" in testing
    assert "The move changed the content of <commits>." in testing
    assert "unchanged" not in testing


def test_opening_a_stack_only_pushes_and_creates():
    opening = _stack_part("Opening the stack")

    assert "It only pushes and creates." in opening
    assert "git rebase" not in opening


def test_a_failed_step_stops_the_stack_above_it_and_a_rerun_continues():
    failing = _stack_part("When a step fails")

    assert "opens nothing above that branch" in failing
    assert "Branches that are not above it go on." in failing
    assert "lists the PRs opened and the branches not opened" in failing
    assert "A branch with an open PR is reused." in failing
    assert "A branch that was pushed and has no PR just gets its PR." in failing


def test_the_grouping_and_opening_steps_exempt_stack_mode():
    assert "Not in stack mode, which keeps one PR per branch." in _step("write-pr.md", 3, 4)
    assert "Stack mode opens as its Opening the stack subsection says instead." in _step("write-pr.md", 8, 9)


@pytest.mark.parametrize(
    "entry",
    [
        "git for-each-ref:*", "git rev-list:*", "git ls-tree:*", "git show:*", "git worktree list:*",
        "git rebase:*", "git range-diff:*", "git cat-file:*",
    ],
)
def test_write_pr_allows_the_git_commands_of_stack_mode(entry):
    assert entry in _allowed_tools("write-pr.md")


def _sync_section(name):
    return _text(name).split("\n## Sync with the default branch\n", 1)[1].split("\n## Host\n", 1)[0]


def test_both_commands_share_the_same_sync_section():
    assert _sync_section("write-pr.md") == _sync_section("update-pr.md")


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_sync_section_sits_between_unarchived_work_and_host(name):
    text = _text(name)

    assert (
        text.index("\n## Unarchived work\n")
        < text.index("\n## Sync with the default branch\n")
        < text.index("\n## Host\n")
    )


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_sync_checks_run_in_order(name):
    section = _sync_section(name)

    positions = [
        section.index(part)
        for part in [
            "`git merge-base --is-ancestor origin/<default> HEAD`",
            "\n### Leaving the branch alone\n",
            "`git status --porcelain --untracked-files=no`",
            "\n### Finding the old base\n",
            "`git rebase --onto origin/<default> <old-base> <branch>`",
            "`git rebase --abort`",
        ]
    ]
    assert positions == sorted(positions)


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_sync_leaves_some_branches_alone_with_a_warning(name):
    section = _sync_section(name)

    for rule in [
        "The current branch is `<default>`.",
        "`git rev-list --merges origin/<default>..HEAD` prints a commit",
        '`git branch --contains HEAD --format="%(refname:short)"`',
        "`/jois-git:write-pr stack`",
        "`gh pr list --base <branch> --state open --json number,headRefName`",
        "`glab mr list --target-branch <branch> -F json`",
        "In `/jois-git:write-pr` only: the branch is on the remote.",
    ]:
        assert rule in section


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_sync_stops_on_a_conflict_without_a_pr_or_a_word(name):
    section = _sync_section(name)

    assert "`git diff --name-only --diff-filter=U`" in section
    assert "REBASE_HEAD" in section
    assert "Never resolve the conflict." in section
    assert "Present no PR, name no confirmation word and end." in section


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_the_sync_never_pushes_and_names_how_to_put_the_branch_back(name):
    section = _sync_section(name)

    assert "git push" not in section
    assert "`git branch -f <branch> <old tip>`" in section
    assert "Never stash, commit or discard them." in section
    assert "already holds each change of the branch" in section


@pytest.mark.parametrize("name,step", [("write-pr.md", 2), ("update-pr.md", 4)])
def test_each_command_syncs_right_after_unarchived_work_and_reads_again(name, step):
    reading = _step(name, step, step + 1)

    assert reading.index("run the Unarchived work section") < reading.index("run the Sync with the default branch section")
    assert "After a rebase, run the `git log` and `git diff --numstat` of this step again" in reading


@pytest.mark.parametrize("name,step", [("write-pr.md", 7), ("update-pr.md", 8)])
def test_each_presentation_shows_the_sync_result_and_both_tips(name, step):
    presenting = _step(name, step, step + 1)
    line = next(l for l in presenting.splitlines() if "Sync with the default branch section" in l)

    for part in ["up to date line", "warning", "the old tip", "the new tip", "put the branch back"]:
        assert part in line


def test_update_pr_does_not_sync_a_restack_or_a_pr_on_another_base():
    reading = _step("update-pr.md", 4, 5)

    assert "does not apply when step 3's restack applies, or when the PR's base branch is not the default branch" in reading


def test_update_pr_allows_the_git_commands_of_its_own_rebase():
    allowed = _allowed_tools("update-pr.md")

    assert "git reflog show:*" in allowed
    assert "git range-diff:*" in allowed


def _missing_section(name):
    return _text(name).split("\n### Missing verification\n", 1)[1].split("\n### How to Test This PR\n", 1)[0]


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_missing_tests_run_without_asking_and_always_after_a_rebase(name):
    section = _missing_section(name)

    for rule in [
        "The documented tests run for a group that has none, without asking.",
        "they run for every group that needs tests, whatever any source recorded",
        "An earlier run in the conversation is then out of date.",
        "says that it ran before the rebase",
        "gets no test run",
        "Copy it as written with no added flags.",
        "Give each the longest timeout the shell tool allows.",
        "only when neither writes files the other reads",
    ]:
        assert rule in section


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_changed_or_missing_dependencies_are_installed_inside_the_project(name):
    section = _missing_section(name)

    assert "`git diff --name-only <old tip>...origin/<default>` lists a lock file or requirements file" in section
    assert "The dependencies of a tested directory are missing." in section
    assert "inside the project folder only. Never install anything global." in section


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_a_failed_run_stops_before_the_word_until_the_user_says_go_on(name):
    section = _missing_section(name)

    for rule in [
        "A failed run or install stops the command before the confirmation word.",
        "Present no PR, name no confirmation word and end the turn.",
        "Change no code.",
        "When the branch was rebased, name `<old tip>` and how to put the branch back",
        "Go on after a failure only when the user says so.",
        "Do not run the failed command again, unless the user asks for it.",
        "A timed-out or unreadable run does not block the PR.",
    ]:
        assert rule in section


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_a_group_left_without_a_result_is_asked_about_once(name):
    section = _missing_section(name)

    assert "After the runs, ask once, in plain text" in section
    assert "Every group that needs tests and still has no bullet with a result." in section


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_a_run_from_before_a_rebase_gives_no_bullet(name):
    assert "If the branch was rebased after the run, tell the user the run is out of date" in _sources_section(name)


@pytest.mark.parametrize("name,step", [("write-pr.md", 5), ("update-pr.md", 5)])
def test_each_command_runs_the_documented_tests_in_step_five(name, step):
    gathering = _step(name, step, step + 1)

    assert "then the documented tests, which run without asking" in gathering
    assert "the documented tests run whatever the other sources record" in gathering


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_no_text_offers_a_test_run(name):
    lowered = _text(name).lower()

    for phrase in ["offer to run", "run offer", "offered command", "declining an offer"]:
        assert phrase not in lowered


def test_update_pr_goes_on_past_remote_commits_only_for_its_own_rebase():
    reading = _step("update-pr.md", 2, 3)

    assert "`git rev-parse origin/<branch>`" in reading
    assert "Go on only when the PR's base branch is the default branch and both of these hold" in reading
    assert "`git reflog show --format=%H <branch>` lists `<old-head>`" in reading
    assert "`git range-diff <remote-base>..<old-head> <local-base>..HEAD` shows no `<` pair" in reading
    assert "`git merge-base origin/<default> <old-head>`" in reading
    assert "`git merge-base origin/<default> HEAD`" in reading
    assert "Otherwise say so, name the commits, and stop." in reading


def test_update_pr_presents_the_force_push_with_its_range_diff():
    presenting = _step("update-pr.md", 8, 9)
    line = next(l for l in presenting.splitlines() if "force-push of a rebased branch" in l)

    assert "`git push --force-with-lease=<branch>:<old-head> origin <branch>`" in line
    assert "`git range-diff`" in line
    assert "A rebased branch is something to push." in presenting


def test_update_pr_pushes_a_rebased_branch_with_the_noted_lease_before_the_body():
    applying = _step("update-pr.md", 9, 10)
    rebased = applying.split("Rebased branch, with no restack:", 1)[1].split("No restack, no rebased branch", 1)[0]

    assert "`git push --force-with-lease=<branch>:<old-head> origin <branch>`" in rebased
    assert "Run no `git fetch` before it." in rebased
    assert "force nothing, do not edit the PR and stop" in rebased
    assert applying.index("Rebased branch, with no restack:") < applying.index("- Body:")


def test_update_pr_tests_an_earlier_rebase_that_has_no_result_since():
    gathering = _step("update-pr.md", 5, 6)

    assert "only a run in this conversation since that rebase counts" in gathering
    assert "the documented tests run as Missing verification says" in gathering


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_a_rewritten_commit_is_matched_to_an_unchanged_copy(name):
    sources = _sources_section(name)

    for rule in [
        "When the first command fails, look for the commit's copy",
        '`git log -1 --format="%ae|%at|%s" <commit>`',
        '`git log --format="%H|%ae|%at|%s" origin/<base>..HEAD`',
        "With none or several, there is no copy.",
        "`git range-diff <commit>~<n>..<commit> <copy>~<n>..<copy>`",
        "the output has `<n>` pairs and every one is `=`",
        "A copy takes the place of the recorded commit in both checks",
        "names the recorded commit and says that the validation ran before the rebase",
        "the record is out of date because the rebase changed the lines around it",
        "bullets go to the group that holds that commit, or its copy",
    ]:
        assert rule in sources


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_unarchived_work_counts_a_copy_but_compares_the_recorded_commits(name):
    section = _unarchived_section(name)

    assert "A commit's copy counts too" in section
    assert "Compare the recorded commits as written, never their copies." in section


@pytest.mark.parametrize("name", PR_COMMANDS)
def test_a_long_run_is_waited_for_and_only_a_cut_off_run_counts_as_timed_out(name):
    section = _missing_section(name)

    for rule in [
        "that the shell moved to the background, is waited for until it ends.",
        "Do not poll it, and start no second copy.",
        "Then read its full output and its exit code.",
        "Until every run has ended, present no PR, name no confirmation word, and switch, rebase and push nothing.",
        "A run counts as timed out only when it was cut off before it ended.",
    ]:
        assert rule in section


def test_stack_mode_never_switches_while_a_run_is_going():
    assert "Never switch the branch while a run is still going" in _stack_part("Testing the stack")
