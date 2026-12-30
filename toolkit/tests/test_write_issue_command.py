import re
from pathlib import Path

TOOLKIT = Path(__file__).resolve().parents[1]
NAME = "write-issue.md"

# Built from parts so this file holds no claude.ai link itself.
LINK_NEEDLES = ["claude" + ".ai/artifact", "https://claude" + ".ai", "http://claude" + ".ai"]


def _text():
    return (TOOLKIT / "commands" / "jois-git" / NAME).read_text(encoding="utf-8")


def _frontmatter():
    return _text().split("---\n", 2)[1]


def _allowed_line():
    return next(l for l in _frontmatter().splitlines() if l.startswith("allowed-tools:"))


def _template(name):
    """Return the markdown code block of one template under "Issue templates"."""
    section = _text().split("\n## Issue templates\n", 1)[1]
    body = section.split(f"\n### {name}\n", 1)[1]
    return body.split("```markdown\n", 1)[1].split("```", 1)[0]


def _template_description(name):
    """Return the lines between a template heading and its code block."""
    section = _text().split("\n## Issue templates\n", 1)[1]
    return section.split(f"\n### {name}\n", 1)[1].split("```markdown\n", 1)[0]


def _design_block():
    feature = _template("Feature")
    return feature.split("### Design / Visuals\n", 1)[1].split("\n### ", 1)[0]


def test_front_matter_is_manual_only_and_versioned():
    front = _frontmatter()

    assert "disable-model-invocation: true" in front
    assert re.search(r'metadata:\n  version: "\d+\.\d+\.\d+"\n  last_updated: "\d{4}-\d{2}-\d{2}"', front)


def test_allowed_tools_hold_only_what_the_export_needs():
    allowed = _allowed_line()
    entries = [e.strip() for e in allowed.removeprefix("allowed-tools:").split(",")]
    names = {re.sub(r"\(.*", "", e) for e in entries}

    assert {"Write", "ToolSearch", "mcp__claude-artifacts__list_files"} <= names
    assert not names & {"Edit", "MultiEdit", "NotebookEdit", "Artifact", "mcp__claude-artifacts__read_file"}
    for entry in (
        "Bash(git check-ignore:*)",
        "Bash(git rev-parse:*)",
        "Bash(node *jois-story-plan*canvas-export.mjs*)",
        "Bash(mkdir -p *.scratch/*)",
        "Bash(mkdir .scratch/*)",
    ):
        assert entry in entries
    for gone in ("Compress-Archive", "Expand-Archive", "zip", "unzip", "Bash(cp "):
        assert gone not in allowed, gone


def test_version_is_2_0_0():
    assert 'version: "2.0.0"' in _frontmatter()
    assert 'last_updated: "2026-12-30"' in _frontmatter()


def test_the_older_export_is_gone():
    text = _text()

    for gone in ("bundle-artboard", "design-system.css", "raw/", "--scan-only", "Expand-Archive"):
        assert gone not in text, gone


def test_the_design_block_rules_name_each_incomplete_file_without_its_reference():
    text = _text()

    assert "`Incomplete: <file> misses <what>, so do not take that part from the file.`" in text
    assert "Never put a claude.ai or `/_blob/` reference in the title or body." in text
    assert "When every screen is complete, write no such line." in text


def test_the_criterion_of_an_incomplete_file_leaves_out_the_missing_part():
    text = _text()

    assert "The criterion of an incomplete file leaves out the missing part." in text


def test_the_feature_design_block_has_an_optional_incomplete_line_after_the_table():
    block = _design_block()
    after_table = block.rsplit("\n| ", 1)[1].split("\n\nBefore writing code", 1)[0]

    assert "[Optional. One line per incomplete file. Leave it out when every file is complete.]\nIncomplete: mock-" in after_table


def test_the_choice_to_continue_is_not_the_confirmation_word():
    text = _text()
    present = text.split("7. **Present and stop.**", 1)[1].split("8. **Create**", 1)[0]

    assert "(step 5, item 7) is not the confirmation word" in present


def _export_item(number):
    """Return one numbered item of "Export the screens" in step 5."""
    export = _text().split("**Export the screens**", 1)[1].split("\n     - Text in an artboard", 1)[0]
    items = re.split(r"^       (\d)\. ", export, flags=re.MULTILINE)
    return dict(zip(items[1::2], items[2::2]))[str(number)]


def test_two_artboards_pack_only_the_named_screens():
    pack = _export_item(6)

    assert "--boards <every named stem of the canvas> --out .scratch/<name>-design`" in pack
    assert "stems of its named screens" in _export_item(3)


def test_the_command_never_claims_to_run_the_export_and_speaks_plainly():
    text = _text()

    assert "Never claim that you can run that export yourself." in text
    assert 'say "screen" and "the zip", never an exit code or a script name' in text


def test_a_missing_or_older_plan_skill_is_named_and_ends_the_turn():
    check = _export_item(2)

    assert "`~/.claude/skills/jois-story-plan/`" in check
    assert "`.claude/skills/jois-story-plan/`" in check
    assert "`canvas-export.mjs zip`" in check
    assert "missing or older, name `Install-Toolkit.ps1 -Skill jois-story-plan`, write no file and end the turn" in check
    assert "usage text" in check


def test_a_scratch_folder_git_does_not_ignore_ends_the_turn():
    check = _export_item(1)

    assert "`git check-ignore .scratch/`" in check
    assert "write no file, say `.scratch/` must be git-ignored first, and end the turn" in check


def test_the_export_folder_is_named_without_any_part_of_the_link():
    folder = _export_item(3)

    assert "`.scratch/canvas-exports/<canvas>`" in folder
    assert "`designs.json`" in folder
    assert "or `canvas`. No part of the link goes into a path." in folder


def test_no_held_export_gives_link_steps_and_path_and_ends_the_turn():
    ask = _export_item(5)

    assert "only when no current one is held" in ask
    assert "`mkdir -p <export folder>`" in ask
    assert "reload the canvas, then Share > Export > Entire project" in ask
    assert "the folder's full path" in ask
    assert "Present no draft and end the turn." in ask
    assert "`<export> accept <export folder> --list <export folder>/list.txt`" in ask


def test_a_zip_on_another_path_is_read_where_it_is():
    ask = _export_item(5)

    assert "pack that file where it is, with no `accept` or `status`" in ask
    assert "only when the user typed it" in ask


def test_an_unusable_zip_is_asked_for_again():
    assert "not a zip, or it is another kind of export, say so, write nothing and ask again" in _export_item(5)


def test_a_current_export_is_reused_without_asking():
    current = _export_item(4)

    assert "<export> status <export folder> --list <export folder>/list.txt --boards <stem>..." in current
    assert "On `current: <zip>`, ask nothing and pack that zip." in current


def test_without_a_list_tool_the_command_asks_whether_the_canvas_changed():
    current = _export_item(4)

    assert "Glob `<export folder>/*.zip`" in current
    assert "ask whether the canvas changed since that export" in current


def test_an_incomplete_screen_offers_a_new_export_or_continuing():
    result = _export_item(7)

    assert "name each screen and its problem in plain words" in result
    assert "choose between a new export and continuing with these files, and end the turn" in result


def test_a_private_link_stops_the_draft_with_no_choice_to_continue():
    result = _export_item(7)

    assert "the file and line that hold it, never the link" in result
    assert "the link must be removed on the canvas and a new export made" in result
    assert "Present no draft and end the turn. Continuing is not a choice." in result
    assert "A screen missing from the export" in result


def test_harmless_references_do_not_stop_the_draft():
    assert "A web font, a `mailto:` link or a link such as `/settings` is no problem." in _export_item(7)


def test_a_choice_to_continue_covers_only_the_named_problems():
    assert "covers only the problems you named. When a later change brings a new one, ask again" in _export_item(7)


def test_each_run_packs_into_a_new_folder():
    pack = _export_item(6)

    assert "a folder that did not exist before it" in pack
    assert "Run `mkdir -p .scratch/`, then `mkdir .scratch/<name>-design`." in pack
    assert "add `-2` to `<name>`, then `-3`" in pack


def test_a_change_request_in_the_same_run_goes_on_in_the_same_folder():
    pack = _export_item(6)

    assert "goes on in the same folder: check the export again (item 4) and pack every named stem again." in pack
    assert "adding `--replace` only when this run wrote that zip before" in _export_item(8)


def test_the_script_writes_the_zip_and_each_canvas_has_its_own():
    zipping = _export_item(8)

    assert "`<export> zip .scratch/<name>-design .scratch/<name>-design.zip`" in zipping
    assert ".scratch/<name>-design-<canvas>.zip" in zipping
    assert "present no draft and end the turn" in zipping


def test_never_list_allows_only_tracked_free_design_files_under_scratch():
    text = _text()

    assert "Never create, modify, rename or delete any tracked file" in text
    assert "under `.scratch/`, which git ignores" in text


def test_the_scan_covers_the_exported_files_and_names_the_line():
    text = _text()

    assert "scan the text of every exported file" in text
    assert "its runtime and `pack.json` included" in text
    assert "`password` in the runtime's code is not a secret by itself" in text
    assert "A hit in a file names the file and the line." in text


def test_present_gives_the_zip_path_and_report_says_to_drag_it_in():
    text = _text()

    assert "give the zip's full path and the list of files in it" in text
    assert "tell the user to drag the zip into the issue" in text
    assert "Do not try to upload it" in text
    assert "Name each screen that was not checked." in text


def test_task_template_lists_design_visuals_as_optional():
    description = _template_description("Task")
    template = _template("Task")

    assert re.search(r"^- Optional: Design / Visuals", description, re.MULTILINE)
    assert "### Design / Visuals\n[Optional." in template


def test_feature_design_block_holds_the_source_of_truth_statement():
    block = _design_block()

    assert "download the zip from this issue and unzip it into `.scratch/" in block
    assert "The files are the source of truth for the look." in block
    assert "reusing their markup where it fits the codebase" in block
    assert "translating it into the codebase's own components" in block
    assert "follow the file and report the difference" in block
    assert "the deviation is recorded" in block


def test_the_design_block_says_how_to_open_the_screens():
    step = next(l for l in _design_block().splitlines() if l.startswith("Before writing code"))

    assert "keeping the files in their folders" in step
    assert "fill in only when a local web server serves them" in step
    assert "`npx --yes http-server . -a 127.0.0.1`" in step


def test_feature_design_block_ends_with_the_ui_reviewer_line_then_the_delete_line():
    lines = _design_block().strip().splitlines()

    assert "run the `ui-reviewer` agent against the files in `.scratch/" in lines[-2]
    assert lines[-1].startswith("Delete `.scratch/")
    assert "once the change is merged" in lines[-1]


def test_the_how_to_check_line_names_no_skill():
    last_line = _design_block().strip().splitlines()[-2]

    assert "skill" not in last_line.lower()
    assert "jois-" not in last_line


def test_the_design_block_example_uses_only_mock_names():
    block = _design_block()
    zip_name = re.search(r"^Design files: `([^`]+)`", block, re.MULTILINE).group(1)
    pages = re.findall(r"^\| (\S+) \|", block, re.MULTILINE)
    files = re.findall(r"\(`([^`]+\.dc\.html)`\)", block)

    assert zip_name.startswith("mock-") and zip_name.endswith(".zip")
    assert all(p.startswith("mock-") for p in pages if p not in ("Page", "---"))
    assert files and all(f.startswith("mock-") for f in files)


def test_the_file_holds_no_claude_ai_link():
    text = _text()

    for needle in LINK_NEEDLES:
        assert needle not in text, needle


def test_the_design_block_names_no_canvas_to_read_the_design_from():
    block = _design_block()

    assert "Artifact:" not in block
    assert "canvas" not in block.split("\n", 2)[2]


def test_the_bug_template_has_no_design_section():
    bug = _template("Bug")
    description = _template_description("Bug")

    assert "Design" not in bug
    assert "Design" not in description
