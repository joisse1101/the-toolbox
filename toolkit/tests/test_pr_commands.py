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
