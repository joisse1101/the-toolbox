"""The wiki migration script of the jois-init-docs-templates skill, run on mock wikis built in temp folders."""
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import pytest

SKILL = Path(__file__).resolve().parents[1] / "skills" / "jois-init-docs-templates"
SCRIPT = SKILL / "migrate" / "sort_wiki.py"
CHECKER = SKILL / "scripts" / "check_docs.py"

_spec = importlib.util.spec_from_file_location("check_docs_for_sort_wiki_tests", CHECKER)
check_docs = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = check_docs
_spec.loader.exec_module(check_docs)

PAGES = {
    "wiki/Home.md": (
        "# Home\n\nWelcome to the mock project.\n\n"
        "## Using\n\nA paragraph about using the viewer.\n\n"
        "- [Viewer Guide](viewer/Viewer-Guide.md): how to use the viewer\n"
        "- [User Flows](viewer/User-Flows.md): what a person does\n\n"
        "## Workflow\n\n"
        "- [Workflow](Workflow.md): how changes flow\n"
        "- [Setup](contributing/setup.md): install and run\n\n"
        "## About the docs\n\n"
        "- [Writing the docs](Writing-The-Docs.md): the standard\n"
        "- [Glossary](Glossary.md): terms\n"
    ),
    "wiki/_Sidebar.md": (
        "# Contents\n\n- [Home](Home.md)\n- [Glossary](Glossary.md)\n"
        "- [Viewer Guide](viewer/Viewer-Guide.md)\n- [User Flows](viewer/User-Flows.md)\n"
        "- [Workflow](Workflow.md)\n- [Writing the docs](Writing-The-Docs.md)\n"
        "- [Setup](contributing/setup.md)\n"
    ),
    "wiki/Glossary.md": "# Glossary\n\nSee [the guide](viewer/Viewer-Guide.md#setup).\n",
    "wiki/Writing-The-Docs.md": "# Writing the docs\n",
    "wiki/Workflow.md": "# Workflow\n\nPlain text, no links.\n",
    "wiki/viewer/Viewer-Guide.md": "# Viewer guide\n\n## Setup\n\nSee [flows](User-Flows.md).\n",
    "wiki/viewer/User-Flows.md": "# User flows\n\nThe change flow is in [Workflow](../Workflow.md).\n",
    "wiki/contributing/setup.md": "# Setup\n\nInstall it.\n",
    "CLAUDE.md": (
        "# Mock\n\n## Where the docs are\n\n- Read `wiki/Workflow.md` before changing the flow.\n\n"
        "| If you work on | Read first |\n| --- | --- |\n"
        "| Anything | [Home](wiki/Home.md) |\n| Flow | [Workflow](wiki/Workflow.md) |\n"
    ),
}
MOVES = {
    "viewer/Viewer-Guide.md": "user-guide/viewer/Viewer-Guide.md",
    "viewer/User-Flows.md": "user-guide/viewer/User-Flows.md",
    "Workflow.md": "contributing/workflow.md",
}
ROW = "| Viewer users | [Viewer guide](wiki/user-guide/viewer/Viewer-Guide.md) |"


def build(root, pages=None, crlf=()):
    for relative, text in (PAGES if pages is None else pages).items():
        path = root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        data = text.encode("utf-8")
        path.write_bytes(data.replace(b"\n", b"\r\n") if relative in crlf else data)
    return root


def snapshot(root):
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in sorted(root.rglob("*")) if p.is_file() and ".git" not in p.parts}


def run(root, moves, *flags, rows=()):
    payload = {"moves": moves}
    if rows:
        payload["routing_rows"] = list(rows)
    done = subprocess.run(
        [sys.executable, str(SCRIPT), "--root", str(root), *flags],
        input=json.dumps(payload).encode("utf-8"), capture_output=True, check=False,
    )
    return done.returncode, done.stdout.decode("utf-8"), done.stderr.decode("utf-8"), done.stdout


def read(root, relative):
    return (root / relative).read_bytes().decode("utf-8").replace("\r\n", "\n")


def git(root, *args):
    done = subprocess.run(["git", "-C", str(root), *args], capture_output=True, check=True)
    return done.stdout.decode("utf-8")


def sorting_problems(root):
    return check_docs.check_sorting(root)


@pytest.fixture
def wiki(tmp_path):
    return build(tmp_path / "mock")


# ---- Migration script

def test_dry_run_prints_moves_and_diff_and_writes_nothing(wiki):
    before = snapshot(wiki)
    code, out, _, _ = run(wiki, MOVES, rows=[ROW])
    assert code == 0
    assert "move wiki/Workflow.md -> wiki/contributing/workflow.md" in out
    assert "diff --git a/wiki/Workflow.md b/wiki/contributing/workflow.md" in out
    assert "\n@@ " in out
    assert snapshot(wiki) == before


@pytest.mark.parametrize(
    ("moves", "named"),
    [
        ({"viewer/Viewer-Guide.md": "user-guide/viewer/Viewer-Guide.md"}, "wiki/Workflow.md"),  # Workflow left at the root
        ({**MOVES, "Workflow.md": "docs/workflow.md"}, "docs"),  # not an audience folder
        ({**MOVES, "Workflow.md": "contributing/Backend/workflow.md"}, "Backend"),  # folder name not lowercase
        ({**MOVES, "Workflow.md": "user-guide/viewer/Viewer-Guide.md"}, "all move to"),  # one target for two pages
        ({**MOVES, "Workflow.md": "contributing/setup.md"}, "already a page"),
        ({**MOVES, "Gone.md": "contributing/gone.md"}, "wiki/Gone.md"),  # not a page
        ({**MOVES, "Workflow.md": "contributing/a/b/c/d/workflow.md"}, "deeper than 3 folders"),
    ],
)
def test_invalid_map_is_refused_without_writing(wiki, moves, named):
    before = snapshot(wiki)
    code, _, err, _ = run(wiki, moves, "--apply")
    assert code != 0
    assert named in err
    assert snapshot(wiki) == before


def test_map_leaving_workflow_at_the_root_names_the_page(wiki):
    code, _, err, _ = run(wiki, {"viewer/Viewer-Guide.md": "user-guide/viewer/Viewer-Guide.md"})
    assert code == 1
    assert "wiki/Workflow.md" in err and "directly in wiki/" in err


def test_bad_json_exits_non_zero(wiki):
    done = subprocess.run([sys.executable, str(SCRIPT), "--root", str(wiki)], input=b"not json", capture_output=True, check=False)
    assert done.returncode == 2


def test_routing_rows_without_a_table_are_refused(tmp_path):
    pages = {**PAGES, "CLAUDE.md": "# Mock\n\nNo table here.\n"}
    root = build(tmp_path / "mock", pages)
    before = snapshot(root)
    code, _, err, _ = run(root, MOVES, "--apply", rows=[ROW])
    assert code == 1 and "routing table" in err
    assert snapshot(root) == before


def make_repo(root):
    git(root, "init", "-q")
    git(root, "config", "user.name", "testuser")
    git(root, "config", "user.email", "testuser@example.com")
    git(root, "add", "-A")
    git(root, "-c", "core.hooksPath=", "commit", "-q", "-m", "init")


def test_moves_keep_history_in_a_git_repo(wiki):
    make_repo(wiki)
    code, _, err, _ = run(wiki, MOVES, "--apply", rows=[ROW])
    assert code == 0, err
    tracked = git(wiki, "ls-files").splitlines()
    assert "wiki/contributing/workflow.md" in tracked  # staged by git mv, not just moved on disk
    assert "wiki/Workflow.md" not in tracked
    status = git(wiki, "status", "--porcelain")
    assert "R  wiki/Workflow.md -> wiki/contributing/workflow.md" in status


def test_untracked_page_is_moved_plainly(wiki):
    make_repo(wiki)
    new = wiki / "wiki" / "Extra.md"
    new.write_text("# Extra\n", encoding="utf-8")
    (wiki / "wiki" / "Home.md").write_text(read(wiki, "wiki/Home.md") + "- [Extra](Extra.md)\n", encoding="utf-8")
    code, _, err, _ = run(wiki, {**MOVES, "Extra.md": "contributing/extra.md"}, "--apply")
    assert code == 0, err
    assert (wiki / "wiki/contributing/extra.md").is_file() and not new.exists()
    assert "wiki/contributing/extra.md" not in git(wiki, "ls-files").splitlines()


def test_git_mode_rewrites_other_tracked_markdown_only(wiki):
    (wiki / "docs").mkdir()
    (wiki / "docs" / "notes.md").write_text("See [flow](../wiki/Workflow.md#top).\n", encoding="utf-8")
    make_repo(wiki)
    (wiki / "stray.md").write_text("See [flow](wiki/Workflow.md).\n", encoding="utf-8")  # untracked
    assert run(wiki, MOVES, "--apply")[0] == 0
    assert read(wiki, "docs/notes.md") == "See [flow](../wiki/contributing/workflow.md#top).\n"
    assert read(wiki, "stray.md") == "See [flow](wiki/Workflow.md).\n"


# ---- Migration rewrites every link to a moved page

def test_link_from_an_unmoved_page_keeps_its_anchor(wiki):
    assert run(wiki, MOVES, "--apply")[0] == 0
    assert "(user-guide/viewer/Viewer-Guide.md#setup)" in read(wiki, "wiki/Glossary.md")


def test_routing_row_and_inline_path_in_claude_md(wiki):
    assert run(wiki, MOVES, "--apply")[0] == 0
    text = read(wiki, "CLAUDE.md")
    assert "`wiki/contributing/workflow.md`" in text
    assert "| Flow | [Workflow](wiki/contributing/workflow.md) |" in text
    assert "wiki/Workflow.md" not in text


def test_link_from_a_moved_page_resolves_from_its_new_place(wiki):
    assert run(wiki, MOVES, "--apply")[0] == 0
    flows = read(wiki, "wiki/user-guide/viewer/User-Flows.md")
    assert "[Workflow](../../contributing/workflow.md)" in flows
    assert (wiki / "wiki/user-guide/viewer" / "../../contributing/workflow.md").resolve().is_file()
    assert "[flows](User-Flows.md)" in read(wiki, "wiki/user-guide/viewer/Viewer-Guide.md")  # both moved, still siblings


def test_fenced_code_is_left_alone(tmp_path):
    pages = {**PAGES, "wiki/Glossary.md": "# Glossary\n\n```\n[x](viewer/Viewer-Guide.md)\n```\n"}
    root = build(tmp_path / "mock", pages)
    assert run(root, MOVES, "--apply")[0] == 0
    assert "[x](viewer/Viewer-Guide.md)" in read(root, "wiki/Glossary.md")


STALE_CLAUDE = (
    PAGES["CLAUDE.md"]
    + "\nThe viewer docs are in `wiki/viewer/`, the rest in `wiki/contributing/`.\n\n```\n`wiki/viewer/`\n```\n"
)


@pytest.mark.parametrize("flags", [(), ("--apply",)])
def test_stale_folder_path_is_warned_and_not_rewritten(tmp_path, flags):
    root = build(tmp_path / "mock", {**PAGES, "CLAUDE.md": STALE_CLAUDE})
    line = STALE_CLAUDE.split("\n").index("The viewer docs are in `wiki/viewer/`, the rest in `wiki/contributing/`.") + 1
    code, _, err, _ = run(root, MOVES, *flags)
    assert code == 0
    assert f"warning: CLAUDE.md:{line}: wiki/viewer/ names a folder that will not exist after the moves" in err
    assert err.count("warning:") == 1  # wiki/contributing/ still exists, the fenced path is skipped
    if flags:
        assert "`wiki/viewer/`" in read(root, "CLAUDE.md")


# ---- Migration rebuilds Home and the sidebar

def test_purpose_kept_for_a_page_that_does_not_move(wiki):
    assert run(wiki, MOVES, "--apply")[0] == 0
    home = read(wiki, "wiki/Home.md")
    contributing = home.split("## Contributing")[1].split("\n## ")[0]
    assert "- [Setup](contributing/setup.md): install and run\n" in contributing
    assert "- [Workflow](contributing/workflow.md): how changes flow\n" in contributing


def test_prose_kept_in_the_folder_that_received_the_pages(tmp_path):
    pages = {
        "wiki/Home.md": (
            "# Home\n\n## Design notes\n\nThe paragraph that must survive.\n\n"
            "- [One](One.md): first\n- [Two](Two.md): second\n- [Three](Three.md): third\n"
        ),
        "wiki/_Sidebar.md": "- [One](One.md)\n- [Two](Two.md)\n- [Three](Three.md)\n",
        "wiki/One.md": "# One\n", "wiki/Two.md": "# Two\n", "wiki/Three.md": "# Three\n",
    }
    root = build(tmp_path / "mock", pages)
    moves = {name: f"contributing/viewer/{name.lower()}" for name in ("One.md", "Two.md", "Three.md")}
    assert run(root, moves, "--apply")[0] == 0
    home = read(root, "wiki/Home.md")
    viewer = home.split("### Viewer")[1]
    assert "## Contributing" in home.split("### Viewer")[0]
    assert "The paragraph that must survive." in viewer
    assert viewer.index("- [Three]") < viewer.index("The paragraph that must survive.")
    assert sorting_problems_without_routing(root) == []


def sorting_problems_without_routing(root):
    return [p for p in sorting_problems(root) if not p.startswith("CLAUDE.md")]


def test_prose_of_a_section_with_no_links_goes_to_its_folder_or_stays_whole(tmp_path):
    pages = {
        "wiki/Home.md": "# Home\n\n## Setup notes\n\nStandalone words.\n\n## Contributing\n\nWords for the folder.\n\n- [One](One.md)\n",
        "wiki/_Sidebar.md": "- [One](One.md)\n",
        "wiki/One.md": "# One\n",
    }
    root = build(tmp_path / "mock", pages)
    assert run(root, {"One.md": "contributing/one.md"}, "--apply")[0] == 0
    home = read(root, "wiki/Home.md")
    assert "## Setup notes\n\nStandalone words." in home
    assert home.index("Words for the folder.") > home.index("## Contributing")
    assert "Standalone words." in home and sorting_problems_without_routing(root) == []


def test_root_pages_sit_in_their_own_places(wiki):
    assert run(wiki, MOVES, "--apply")[0] == 0
    sidebar = read(wiki, "wiki/_Sidebar.md")
    assert sidebar.index("(Writing-The-Docs.md)") < sidebar.index("**User guide**")
    home = read(wiki, "wiki/Home.md")
    about = home.split("## About the docs")[1]
    assert "(Writing-The-Docs.md)" in about
    assert "(Writing-The-Docs.md)" not in home.split("## About the docs")[0]


def test_sidebar_keeps_titles_and_order_and_title_line(wiki):
    assert run(wiki, MOVES, "--apply")[0] == 0
    sidebar = read(wiki, "wiki/_Sidebar.md")
    assert sidebar.startswith("# Contents\n")
    assert "- [Viewer Guide](user-guide/viewer/Viewer-Guide.md)" in sidebar
    assert sidebar.index("Viewer Guide") < sidebar.index("User Flows")
    assert sidebar.index("**User guide**") < sidebar.index("**Contributing**")


def test_rebuilt_files_pass_the_sorting_check(wiki):
    assert run(wiki, MOVES, "--apply", rows=[ROW])[0] == 0
    assert check_docs.main(["--root", str(wiki), "--only", "sorting"]) == 0
    assert sorting_problems(wiki) == []
    assert read(wiki, "CLAUDE.md").endswith(f"{ROW}\n")


def test_page_missing_from_old_home_and_sidebar_is_still_linked(tmp_path):
    pages = {**PAGES, "wiki/viewer/Loose.md": "# Loose page\n"}
    root = build(tmp_path / "mock", pages)
    assert run(root, {**MOVES, "viewer/Loose.md": "user-guide/viewer/Loose.md"}, "--apply", rows=[ROW])[0] == 0
    assert "- [Loose page](user-guide/viewer/Loose.md)" in read(root, "wiki/Home.md")
    assert "- [Loose page](user-guide/viewer/Loose.md)" in read(root, "wiki/_Sidebar.md")
    assert sorting_problems(root) == []


def test_dry_run_diff_applied_to_the_tree_equals_the_apply_result(tmp_path):
    crlf = ("CLAUDE.md", "wiki/Home.md")
    shown = build(tmp_path / "shown", crlf=crlf)
    written = build(tmp_path / "written", crlf=crlf)
    code, _, _, raw = run(shown, MOVES, rows=[ROW])
    assert code == 0
    patch = tmp_path / "shown.patch"
    patch.write_bytes(raw[raw.index(b"diff --git"):])
    subprocess.run(["git", "-c", "core.autocrlf=false", "apply", "--whitespace=nowarn", str(patch)], cwd=shown, check=True, capture_output=True)
    assert run(written, MOVES, "--apply", rows=[ROW])[0] == 0
    assert snapshot(shown) == snapshot(written)
    assert b"\r\n" in (written / "CLAUDE.md").read_bytes()  # the line ending was kept
    assert b"\r\n" not in (written / "wiki/Glossary.md").read_bytes()


def test_apply_twice_is_a_no_op_for_a_sorted_wiki(wiki):
    assert run(wiki, MOVES, "--apply", rows=[ROW])[0] == 0
    first = snapshot(wiki)
    assert run(wiki, {}, "--apply")[0] == 0
    assert snapshot(wiki) == first
