"""The block check of the jois-init-docs-templates skill, run on mock projects built from the real templates."""
import importlib.util
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import pytest

SKILL = Path(__file__).resolve().parents[1] / "skills" / "jois-init-docs-templates"
SCRIPT = SKILL / "check" / "check_init.py"

_spec = importlib.util.spec_from_file_location("check_init", SCRIPT)
check_init = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = check_init
_spec.loader.exec_module(check_init)

GITHUB = "git@github.com:example/app.git"
GITLAB = "https://gitlab.example.com/team/app.git"
CONFIG = "openspec/config.yaml"

# YAML list -> template, for the docs blocks and the opsx blocks of openspec/config.yaml
DOCS_LISTS = {
    "rules.proposal": "openspec-proposal-rules.yml",
    "rules.tasks": "openspec-tasks-rules.yml",
    "operations.apply.guidance": "openspec-apply-guidance.yml",
    "operations.archive.guidance": "openspec-archive-guidance.yml",
}
OPSX_LISTS = {
    "operations.apply.guidance": "opsx/openspec-opsx-apply-guidance.yml",
    "operations.archive.guidance": "opsx/openspec-opsx-archive-guidance.yml",
}


def _git(project, *args):
    subprocess.run(["git", "-C", str(project), *args], check=True, capture_output=True)


def _run(project, command, env=None):
    return subprocess.run(
        [sys.executable, str(SCRIPT), str(project), command], capture_output=True, text=True, check=False, env=env
    )


def _report(project, command, env=None):
    done = _run(project, command, env)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


def _state(report, file, section=None):
    states = [b["state"] for b in report["blocks"] if b["file"] == file and b["section"] == section]
    assert len(states) == 1, f"{file} {section}: {report['blocks']}"
    return states[0]


def _files(report):
    return {b["file"] for b in report["blocks"]}


def _template(name):
    return (SKILL / name).read_bytes().decode("utf-8").replace("\r\n", "\n")


def _indent(text, spaces):
    pad = " " * spaces
    return "".join(pad + line if line.strip() else line for line in text.splitlines(keepends=True))


def _edit(path, change):
    path.write_bytes(change(path.read_bytes().decode("utf-8")).encode("utf-8"))


def _config(lists):
    """A config.yaml whose four lists each hold one hand-written entry followed by the given blocks."""
    parts = ["schema: spec-driven\n", "rules:\n"]
    for key in ("rules.proposal", "rules.tasks"):
        parts += [f"  {key.split('.')[1]}:\n", '    - "own rule"\n', *lists.get(key, [])]
    parts.append("operations:\n")
    for key in ("operations.apply.guidance", "operations.archive.guidance"):
        parts += [f"  {key.split('.')[1]}:\n", "    guidance:\n", '      - "own guidance"\n', *lists.get(key, [])]
    return "".join(parts)


def _blocks(opsx=True, docs=True):
    lists = {}
    for key, name in OPSX_LISTS.items():
        lists.setdefault(key, []).extend([_template(name)] if opsx else [])
    for key, name in DOCS_LISTS.items():
        lists.setdefault(key, []).extend([_template(name)] if docs else [])
    return lists


def _write_config(project, lists):
    path = project / CONFIG
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(_config(lists), encoding="utf-8", newline="\n")


def _repo(root, origin=GITHUB):
    root.mkdir(parents=True, exist_ok=True)
    _git(root, "init", "-q")
    if origin:
        _git(root, "remote", "add", "origin", origin)
    return root


def _docs_project(root, host="github", origin=None, opsx=True):
    """A project set up from the current templates for the host, as /jois-init:docs leaves it."""
    _repo(root, origin if origin is not None else {"github": GITHUB, "gitlab": GITLAB}[host])
    for entry in check_init.EXPECTED:
        if entry.command != "docs" or entry.target == CONFIG or entry.host not in ("both", host):
            continue
        target = root / ".git" / "hooks" / "pre-push" if entry.template == check_init.HOOK_TEMPLATE else root / entry.target
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes((SKILL / entry.template).read_bytes())
    (root / "wiki" / "Home.md").write_text("# Home\n", encoding="utf-8")
    _write_config(root, _blocks(opsx=opsx))
    return root


def _opsx_project(root):
    _repo(root)
    _write_config(root, _blocks(docs=False))
    return root


def _snapshot(root):
    entries = {}
    for folder, dirs, files in os.walk(root):
        for name in dirs:
            entries[os.path.relpath(os.path.join(folder, name), root)] = None
        for name in files:
            path = os.path.join(folder, name)
            entries[os.path.relpath(path, root)] = Path(path).read_bytes()
    return entries


# --- statuses -------------------------------------------------------------------------------------


@pytest.mark.parametrize("host", ["github", "gitlab"])
def test_up_to_date_after_a_setup_from_the_current_templates(tmp_path, host):
    _docs_project(tmp_path, host)
    report = _report(tmp_path, "docs")
    assert report["command"] == "docs"
    assert report["status"] == "up-to-date"
    assert {b["state"] for b in report["blocks"]} == {"current"}


def test_opsx_report_lists_both_guidance_lists(tmp_path):
    _docs_project(tmp_path)
    report = _report(tmp_path, "opsx")
    assert report["command"] == "opsx"
    assert report["status"] == "up-to-date"
    assert report["blocks"] == [
        {"file": CONFIG, "section": "operations.apply.guidance", "state": "current"},
        {"file": CONFIG, "section": "operations.archive.guidance", "state": "current"},
    ]


def test_whole_file_entry_has_a_null_section(tmp_path):
    _docs_project(tmp_path)
    entry = next(b for b in _report(tmp_path, "docs")["blocks"] if b["file"] == "scripts/check_docs.py")
    assert entry["section"] is None


def test_docs_without_a_wiki_folder_is_not_applicable(tmp_path):
    _repo(tmp_path)
    assert _report(tmp_path, "docs") == {"command": "docs", "status": "not-applicable", "blocks": []}


def test_opsx_without_an_openspec_folder_is_not_applicable(tmp_path):
    _repo(tmp_path)
    assert _report(tmp_path, "opsx") == {"command": "opsx", "status": "not-applicable", "blocks": []}


def test_opsx_config_without_markers_is_not_set_up(tmp_path):
    _repo(tmp_path)
    (tmp_path / "openspec").mkdir()
    _write_config(tmp_path, _blocks(opsx=False, docs=False))
    assert _report(tmp_path, "opsx")["status"] == "not-set-up"


def test_docs_project_without_any_docs_marker_is_not_set_up(tmp_path):
    _repo(tmp_path)
    (tmp_path / "wiki").mkdir()
    (tmp_path / "wiki" / "Home.md").write_text("# Home\n", encoding="utf-8")
    (tmp_path / "scripts").mkdir()
    (tmp_path / "scripts" / "check_docs.py").write_text("print('mine')\n", encoding="utf-8")
    assert _report(tmp_path, "docs")["status"] == "not-set-up"


def test_one_opsx_block_current_and_one_changed_is_outdated(tmp_path):
    _docs_project(tmp_path)
    _edit(tmp_path / CONFIG, lambda t: t.replace("Follow the jois-git-commit-hygiene", "Follow the jois-git-commit-hygieneX", 1))
    report = _report(tmp_path, "opsx")
    assert report["status"] == "outdated"
    assert _state(report, CONFIG, "operations.apply.guidance") == "current"
    assert _state(report, CONFIG, "operations.archive.guidance") == "stale"


# --- block states ---------------------------------------------------------------------------------


def test_edited_word_between_markers_is_stale(tmp_path):
    _docs_project(tmp_path)
    _edit(tmp_path / "scripts" / "check_docs.py", lambda t: t.replace("import ", "import  ", 1))
    report = _report(tmp_path, "docs")
    assert _state(report, "scripts/check_docs.py") == "stale"
    assert report["status"] == "outdated"


def test_standard_page_without_markers_is_missing(tmp_path):
    _docs_project(tmp_path)
    (tmp_path / "wiki" / "Writing-The-Docs.md").write_text("# Writing the docs\n", encoding="utf-8")
    assert _state(_report(tmp_path, "docs"), "wiki/Writing-The-Docs.md") == "missing"


def test_standard_page_that_does_not_exist_is_missing(tmp_path):
    _docs_project(tmp_path)
    (tmp_path / "wiki" / "Writing-The-Docs.md").unlink()
    report = _report(tmp_path, "docs")
    assert _state(report, "wiki/Writing-The-Docs.md") == "missing"
    assert report["status"] == "outdated"


def test_marker_text_in_the_middle_of_a_line_is_not_a_marker(tmp_path):
    _docs_project(tmp_path)
    page = tmp_path / "wiki" / "Writing-The-Docs.md"
    page.write_text('note = "<!-- jois-init:docs begin -->"\nx = "<!-- jois-init:docs end -->"\n', encoding="utf-8")
    assert _state(_report(tmp_path, "docs"), "wiki/Writing-The-Docs.md") == "missing"


def test_begin_marker_without_an_end_marker_is_no_block(tmp_path):
    _docs_project(tmp_path)
    page = tmp_path / "wiki" / "Writing-The-Docs.md"
    page.write_text("<!-- jois-init:docs begin -->\n# Writing the docs\n", encoding="utf-8")
    assert _state(_report(tmp_path, "docs"), "wiki/Writing-The-Docs.md") == "missing"


# --- line endings and indent ----------------------------------------------------------------------


def test_crlf_copy_of_a_block_is_current(tmp_path):
    _docs_project(tmp_path)
    script = tmp_path / "scripts" / "check_docs.py"
    script.write_bytes(_template("scripts/check_docs.py").replace("\n", "\r\n").encode("utf-8"))
    assert _state(_report(tmp_path, "docs"), "scripts/check_docs.py") == "current"


def test_opsx_block_indented_deeper_than_its_template_is_current(tmp_path):
    _repo(tmp_path)
    lists = {key: [_indent(_template(name), 2)] for key, name in OPSX_LISTS.items()}
    _write_config(tmp_path, lists)
    assert _report(tmp_path, "opsx")["status"] == "up-to-date"


def test_one_line_indented_differently_inside_a_block_is_stale(tmp_path):
    _repo(tmp_path)
    changed = _template(OPSX_LISTS["operations.apply.guidance"]).splitlines(keepends=True)
    changed[1] = "  " + changed[1]
    lists = {
        "operations.apply.guidance": ["".join(changed)],
        "operations.archive.guidance": [_template(OPSX_LISTS["operations.archive.guidance"])],
    }
    _write_config(tmp_path, lists)
    report = _report(tmp_path, "opsx")
    assert _state(report, CONFIG, "operations.apply.guidance") == "stale"
    assert report["status"] == "outdated"


# --- blocks that share a marker -------------------------------------------------------------------


def test_each_command_checks_only_its_own_block_of_a_shared_list(tmp_path):
    _docs_project(tmp_path)
    _edit(
        tmp_path / CONFIG,
        lambda t: t.replace("When a docs task changes a design", "When a docs task changes a designs", 1),
    )
    assert _state(_report(tmp_path, "opsx"), CONFIG, "operations.apply.guidance") == "current"
    docs = _report(tmp_path, "docs")
    assert _state(docs, CONFIG, "operations.apply.guidance") == "stale"
    assert _state(docs, CONFIG, "operations.archive.guidance") == "current"


def test_docs_block_in_the_wrong_list_leaves_its_own_list_missing(tmp_path):
    _docs_project(tmp_path)
    lists = _blocks()
    lists["rules.tasks"].insert(0, lists["rules.proposal"].pop(0))
    _write_config(tmp_path, lists)
    report = _report(tmp_path, "docs")
    assert _state(report, CONFIG, "rules.proposal") == "missing"
    assert report["status"] == "outdated"


# --- host -----------------------------------------------------------------------------------------


@pytest.mark.parametrize("origin", [GITHUB, "https://github.com/example/app.git", "ssh://git@github.com/example/app.git"])
def test_github_projects_check_the_github_files(tmp_path, origin):
    _docs_project(tmp_path, "github", origin=origin)
    files = _files(_report(tmp_path, "docs"))
    assert {"CLAUDE.md", ".github/workflows/docs-check.yml", ".github/workflows/wiki-publish.yml"} <= files
    assert "scripts/publish_wiki.py" not in files


@pytest.mark.parametrize(
    "origin", [GITLAB, "ssh://git@gitlab.example.com/team/app.git", "git@gitlab.example.com:team/app.git"]
)
def test_gitlab_projects_check_the_gitlab_files(tmp_path, origin):
    _docs_project(tmp_path, "gitlab", origin=origin)
    report = _report(tmp_path, "docs")
    files = _files(report)
    assert {"CLAUDE.md", "scripts/publish_wiki.py", "scripts/tests/test_publish_wiki.py"} <= files
    assert ".github/workflows/docs-check.yml" not in files
    assert report["status"] == "up-to-date"


def test_gitlab_routing_block_is_checked_against_the_gitlab_template(tmp_path):
    _docs_project(tmp_path, "gitlab")
    (tmp_path / "CLAUDE.md").write_bytes((SKILL / "claude-md-routing.md").read_bytes())
    assert _state(_report(tmp_path, "docs"), "CLAUDE.md") == "stale"


def test_gitlab_hook_is_read_from_the_hooks_folder_git_names(tmp_path):
    _docs_project(tmp_path, "gitlab")
    report = _report(tmp_path, "docs")
    assert _state(report, ".git/hooks/pre-push") == "current"
    (tmp_path / ".git" / "hooks" / "pre-push").write_text("#!/bin/sh\nexit 0\n", encoding="utf-8")
    assert _state(_report(tmp_path, "docs"), ".git/hooks/pre-push") == "stale"


@pytest.mark.parametrize("origin", [None, "https://code.example.com/team/app.git"])
def test_unknown_host_holds_only_the_host_neutral_entries(tmp_path, origin):
    _docs_project(tmp_path, "github")
    _git(tmp_path, "remote", "remove", "origin")
    if origin:
        _git(tmp_path, "remote", "add", "origin", origin)
    report = _report(tmp_path, "docs")
    files = _files(report)
    assert files == {
        "scripts/check_docs.py",
        "scripts/build_wiki.py",
        "scripts/tests/test_check_docs.py",
        "scripts/tests/test_build_wiki.py",
        "wiki/Writing-The-Docs.md",
        CONFIG,
    }
    assert report["status"] == "up-to-date"


def test_docs_report_covers_the_standard_page_and_lists_nothing_from_migrate(tmp_path):
    _docs_project(tmp_path, "github")
    files = _files(_report(tmp_path, "docs"))
    assert "wiki/Writing-The-Docs.md" in files
    assert not any(name.startswith("migrate/") or "sort_wiki" in name for name in files)


def test_a_project_that_is_not_a_git_repository_still_gets_a_report(tmp_path):
    (tmp_path / "wiki").mkdir()
    (tmp_path / "wiki" / "Writing-The-Docs.md").write_bytes((SKILL / "wiki" / "Writing-The-Docs.md").read_bytes())
    outside_git = {**os.environ, "GIT_CEILING_DIRECTORIES": str(tmp_path.parent)}  # tmp_path sits inside this repo
    report = _report(tmp_path, "docs", outside_git)
    assert _files(report) == {"wiki/Writing-The-Docs.md"}
    assert report["status"] == "up-to-date"


# --- whole-file templates -------------------------------------------------------------------------


def test_declined_workflow_is_left_out_of_the_report(tmp_path):
    _docs_project(tmp_path)
    (tmp_path / ".github" / "workflows" / "wiki-publish.yml").unlink()
    report = _report(tmp_path, "docs")
    assert ".github/workflows/wiki-publish.yml" not in _files(report)
    assert report["status"] == "up-to-date"


def test_script_without_markers_is_stale(tmp_path):
    _docs_project(tmp_path)
    (tmp_path / "scripts" / "check_docs.py").write_text("print('my own checker')\n", encoding="utf-8")
    report = _report(tmp_path, "docs")
    assert _state(report, "scripts/check_docs.py") == "stale"
    assert report["status"] == "outdated"


def test_docs_project_without_openspec_has_no_config_entry(tmp_path):
    _docs_project(tmp_path)
    (tmp_path / CONFIG).unlink()
    report = _report(tmp_path, "docs")
    assert CONFIG not in _files(report)
    assert report["status"] == "up-to-date"


# --- text outside the markers ---------------------------------------------------------------------


def test_rows_added_below_the_routing_block_leave_it_current(tmp_path):
    _docs_project(tmp_path)
    _edit(tmp_path / "CLAUDE.md", lambda t: t.rstrip("\n") + "\n| Billing | [Billing](wiki/billing/Overview.md) |\n")
    assert _state(_report(tmp_path, "docs"), "CLAUDE.md") == "current"


def test_text_outside_every_marker_never_changes_the_result(tmp_path):
    _docs_project(tmp_path)
    _edit(tmp_path / "scripts" / "check_docs.py", lambda t: "# hand-written line\n" + t + "\n# trailing note\n")
    assert _report(tmp_path, "docs")["status"] == "up-to-date"


def test_old_routing_layout_with_the_table_inside_is_stale(tmp_path):
    _docs_project(tmp_path)
    old = _template("claude-md-routing.md").replace("<!-- jois-init:docs end -->\n", "") + "<!-- jois-init:docs end -->\n"
    (tmp_path / "CLAUDE.md").write_text(old, encoding="utf-8", newline="\n")
    report = _report(tmp_path, "docs")
    assert _state(report, "CLAUDE.md") == "stale"
    assert report["status"] == "outdated"


def test_legacy_pr_checklist_block_is_not_listed(tmp_path):
    _docs_project(tmp_path)
    legacy = tmp_path / ".github" / "pull_request_template.md"
    legacy.write_text("<!-- jois-init:docs begin -->\n- [ ] Docs updated\n<!-- jois-init:docs end -->\n", encoding="utf-8")
    assert ".github/pull_request_template.md" not in _files(_report(tmp_path, "docs"))


# --- bad arguments and read-only ------------------------------------------------------------------


def test_unknown_command_prints_an_error_and_no_report(tmp_path):
    done = _run(tmp_path, "both")
    assert done.returncode != 0
    assert done.stdout == ""
    assert done.stderr.strip()


def test_missing_folder_prints_an_error_and_no_report(tmp_path):
    done = _run(tmp_path / "nowhere", "docs")
    assert done.returncode != 0
    assert done.stdout == ""
    assert "not found" in done.stderr


def test_checking_a_project_changes_no_file_or_folder(tmp_path):
    _docs_project(tmp_path, "gitlab")
    before = _snapshot(tmp_path)
    _report(tmp_path, "opsx")
    _report(tmp_path, "docs")
    assert _snapshot(tmp_path) == before


# --- the table and the templates ------------------------------------------------------------------


def test_every_expected_block_names_an_existing_template_with_its_own_markers():
    for entry in check_init.EXPECTED:
        text = _template(entry.template)
        assert check_init.find_blocks(text, entry.command), entry.template


def test_every_marked_template_has_a_row_in_the_table():
    begin = re.compile(r"^[ \t]*(?:#|<!--)[ \t]?jois-init:(?:docs|opsx) begin(?!\w)", re.MULTILINE)
    marked = {
        path.relative_to(SKILL).as_posix()
        for path in SKILL.rglob("*")
        if path.is_file()
        and "__pycache__" not in path.parts
        and "check" not in path.relative_to(SKILL).parts[:1]
        and path.name != "SKILL.md"
        and begin.search(path.read_bytes().decode("utf-8", errors="replace"))
    }
    assert marked == {entry.template for entry in check_init.EXPECTED}
