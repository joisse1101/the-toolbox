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


def test_allowed_tools_hold_only_what_the_pack_needs():
    allowed = _allowed_line()
    entries = [e.strip() for e in allowed.removeprefix("allowed-tools:").split(",")]
    names = {re.sub(r"\(.*", "", e) for e in entries}

    assert "Write" in names
    assert not names & {"Edit", "MultiEdit", "NotebookEdit", "Artifact", "ToolSearch"}
    assert "mcp__" not in allowed
    for entry in (
        "Bash(git check-ignore:*)",
        "Bash(git rev-parse:*)",
        "Bash(node *jois-figcraft-convert*pack.mjs*)",
        "Bash(node *jois-story-plan*canvas-export.mjs*)",
        "Bash(mkdir -p *.scratch/*)",
        "Bash(mkdir .scratch/*)",
    ):
        assert entry in entries
    for gone in ("Compress-Archive", "Expand-Archive", "zip", "unzip", "Bash(cp "):
        assert gone not in allowed, gone


def test_version_is_3_0_0():
    assert 'version: "3.0.0"' in _frontmatter()
    assert 'last_updated: "2027-01-01"' in _frontmatter()


def test_the_older_export_is_gone():
    text = _text()

    for gone in ("design-system.css", "raw/", "--scan-only", "Expand-Archive", ".dc.html", "Entire project"):
        assert gone not in text, gone


def test_the_design_block_rules_name_each_incomplete_file_without_its_reference():
    text = _text()

    assert "`Incomplete: <screen> misses <what>, so do not take that part from its files.`" in text
    assert "Never copy a claude.ai link or the FigCraft file's path into the title or body" in text
    assert "When every screen is complete, write no such line." in text


def test_the_criterion_of_an_incomplete_file_leaves_out_the_missing_part():
    text = _text()

    assert "The criterion of an incomplete screen leaves out the missing part." in text


def test_the_feature_design_block_has_an_optional_incomplete_line_after_the_table():
    block = _design_block()
    after_table = block.rsplit("\n| ", 1)[1].split("\n\nBefore writing code", 1)[0]

    assert "[Optional. One line per incomplete screen. Leave it out when every screen is complete.]\nIncomplete: mock-" in after_table


def test_the_choice_to_continue_is_not_the_confirmation_word():
    text = _text()
    present = text.split("7. **Present and stop.**", 1)[1].split("8. **Create**", 1)[0]

    assert "(step 5, item 5) is not the confirmation word" in present


def _pack_item(number):
    """Return one numbered item of "Pack the screens" in step 5."""
    pack = _text().split("**Pack the screens**", 1)[1].split("\n     - Text on a screen", 1)[0]
    items = re.split(r"^       (\d)\. ", pack, flags=re.MULTILINE)
    return dict(zip(items[1::2], items[2::2]))[str(number)]


def test_two_artboards_pack_only_the_named_screens():
    pack = _pack_item(4)

    assert '`node <pack> "<file>.figcraft" --screens <every named screen of the file>... --out .scratch/<name>-design`' in pack
    assert "Take the screens' names from the conversation" in _pack_item(3)


def test_the_command_asks_for_no_export_and_speaks_plainly():
    text = _text()

    for gone in ("Share > Export", "<export>", "export folder", "reload the canvas"):
        assert gone not in text, gone
    assert 'say "screen" and "the zip", never an exit code or a script name' in text


def test_a_missing_or_older_skill_is_named_and_ends_the_turn():
    check = _pack_item(2)

    for folder in (
        "`~/.claude/skills/jois-figcraft-convert/`",
        "`.claude/skills/jois-figcraft-convert/`",
        "`~/.claude/skills/jois-story-plan/`",
        "`.claude/skills/jois-story-plan/`",
    ):
        assert folder in check
    assert "`canvas-export.mjs zip`" in check
    assert "say which, name `Install-Toolkit.ps1 -Skill <that skill>`, write no file and end the turn" in check
    assert "usage text" in check


def test_a_scratch_folder_git_does_not_ignore_ends_the_turn():
    check = _pack_item(1)

    assert "`git check-ignore .scratch/`" in check
    assert "write no file, say `.scratch/` must be git-ignored first, and end the turn" in check


def test_the_file_comes_from_the_conversation_or_designs_json_and_is_asked_for_otherwise():
    design = _pack_item(3)

    assert "from the conversation, else from `designs.json`" in design
    assert "With neither, ask for it." in design


def test_a_design_only_on_claude_ai_names_the_converter_and_ends_the_turn():
    design = _pack_item(3)

    assert "only a claude.ai canvas, name `jois-figcraft-convert`, present no draft and end the turn" in design


def test_an_incomplete_screen_offers_fixing_or_continuing():
    result = _pack_item(5)

    assert "name each screen and its problem in plain words" in result
    assert "choose between fixing it first and continuing with these files, and end the turn" in result


def test_a_private_link_or_a_missing_screen_stops_the_draft_with_no_choice_to_continue():
    result = _pack_item(5)

    assert "the address must be removed in the FigCraft file. Never quote it." in result
    assert result.count("present no draft and end the turn. Continuing is not a choice.") == 1
    assert result.count("Present no draft and end the turn. Continuing is not a choice.") == 1


def test_harmless_references_do_not_stop_the_draft():
    assert "A `mailto:` link or a link such as `/settings` is no problem." in _pack_item(5)


def test_a_choice_to_continue_covers_only_the_named_problems():
    assert "covers only the problems you named. When a later change brings a new one, ask again" in _pack_item(5)


def test_each_run_packs_into_a_new_folder():
    pack = _pack_item(4)

    assert "a folder that did not exist before it" in pack
    assert "Run `mkdir -p .scratch/`, then `mkdir .scratch/<name>-design`." in pack
    assert "add `-2` to `<name>`, then `-3`" in pack


def test_a_change_request_in_the_same_run_goes_on_in_the_same_folder():
    assert "goes on in the same folder: pack every named screen again." in _pack_item(4)
    assert "adding `--replace` only when this run wrote that zip before" in _pack_item(6)


def test_the_script_writes_the_zip_and_each_file_has_its_own():
    zipping = _pack_item(6)

    assert "`node <zipper> zip .scratch/<name>-design .scratch/<name>-design.zip`" in zipping
    assert ".scratch/<name>-design-<canvas>.zip" in zipping
    assert "present no draft and end the turn" in zipping


def test_never_list_allows_only_tracked_free_design_files_under_scratch():
    text = _text()

    assert "Never create, modify, rename or delete any tracked file" in text
    assert "under `.scratch/`, which git ignores" in text


def test_the_scan_covers_the_exported_files_and_names_the_line():
    text = _text()

    assert "scan every text file of the pack with Grep (`.html`, `.json`, `.svg` and `pack.json`)" in text
    assert "look at each `.png` once with `Read` for private content" in text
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
    assert "Build it with the codebase's own components." in block
    assert "is not code to copy" in block
    assert "follow the file and report the difference" in block
    assert "the deviation is recorded" in block


def test_the_design_block_says_what_each_file_of_a_screen_is_for():
    step = next(l for l in _design_block().splitlines() if l.startswith("Before writing code"))

    assert "keeping the files together" in step
    assert "the `.png` shows the look" in step
    assert "the `.json` holds the exact texts, sizes, variables and components" in step
    assert "The `.html` opens in a browser from disk." in step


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
    files = re.findall(r"`([^`]+\.(?:png|html|json))`", block)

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
