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


def test_allowed_tools_export_and_zip_but_never_edit():
    allowed = _allowed_line()
    entries = [e.strip() for e in allowed.removeprefix("allowed-tools:").split(",")]
    names = {re.sub(r"\(.*", "", e) for e in entries}

    assert {"Artifact", "Write"} <= names
    assert not names & {"Edit", "MultiEdit", "NotebookEdit"}
    assert "Bash(git check-ignore:*)" in allowed
    assert "Bash(node *jois-story-plan*bundle-artboard.mjs*)" in allowed
    assert "Compress-Archive" in allowed
    assert "Bash(zip -j:*)" in allowed
    assert "Bash(powershell -NoProfile -Command Expand-Archive*)" in allowed
    assert "Bash(unzip *)" in allowed


def test_version_is_1_8_0():
    assert 'version: "1.8.0"' in _frontmatter()
    assert 'last_updated: "2026-12-25"' in _frontmatter()


def test_the_design_block_rules_name_each_incomplete_file_without_its_reference():
    text = _text()

    assert "`Incomplete: <file> misses <what>, so do not take that part from the file.`" in text
    assert "Never put the claude.ai or `/_blob/` reference in the title or body." in text
    assert "When every file is complete, write no such line." in text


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

    assert "(step 5, item 9) is not the confirmation word" in present


def test_allowed_tools_include_the_replacement_read_tool():
    allowed = _allowed_line()

    assert "mcp__claude-artifacts__read_file" in allowed
    assert "mcp__claude-artifacts__list_files" in allowed
    assert "Bash(cp *.scratch/*)" in allowed
    assert "Bash(mkdir -p *.scratch/*)" in allowed
    assert "Bash(mkdir .scratch/*)" in allowed


def _export_items():
    return _text().split("3. Let `<name>` be a lowercase slug", 1)[1].split("5. Run `node", 1)[0]


def test_export_makes_a_new_folder_and_numbers_the_name_while_it_exists():
    export = _export_items()

    assert "Run `mkdir -p .scratch/`, then `mkdir .scratch/<name>-design`." in export
    assert "add `-2` to `<name>`, then `-3`, and so on, and use that `<name>` for the folder and the zip" in export
    assert "files of an earlier run would otherwise be bundled, scanned or zipped again" in export
    assert export.index("`mkdir .scratch/<name>-design`") < export.index("Save each named artboard")


def test_a_change_request_in_the_same_run_goes_on_in_the_same_folder():
    export = _export_items()

    assert "A change request in the same run, such as one more board or a changed draft, goes on in the same folder." in export


def test_export_reads_boards_with_either_tool_and_saves_them_under_raw():
    export = _export_items()

    assert "`.scratch/<name>-design/raw/<stem>.dc.html`" in export
    assert "With the Artifact tool, read each named artboard" in export
    assert "In a session with no tool of that name, download the boards first" in export
    assert "When the session has neither tool, name the artboards, say the session cannot open a canvas link, present no draft and end the turn." in export


def test_export_without_the_artifact_tool_downloads_and_copies_the_files():
    export = _export_items()

    assert "Call `mcp__claude-artifacts__list_files` with the canvas link (without any `#artboard-...` part) as `slug`" in export
    assert "call `mcp__claude-artifacts__read_file` with the same `slug` and `paths`" in export
    assert "at most 32 a call) and no `path`" in export
    assert "`cp \"<printed path>\" .scratch/<name>-design/raw/<stem>.dc.html`" in export
    assert "`project/canvas.json` into `raw/canvas.json` the same way as a board" in export
    assert "`.scratch/<name>-design/raw/bundle.css` the same way, with that link as the `slug`" in export


def test_export_reads_only_the_printed_paths_outside_the_project():
    export = _export_items()

    assert "Use only those printed paths, and read nothing else outside the project." in export


def test_export_writes_the_text_only_when_a_download_is_refused_or_empty():
    export = _export_items()

    assert "Only when a download is refused (an artifact someone else has written to) or saves no file" in export
    assert "write its text with `Write` to the same place under `raw/`" in export
    assert "wraps the text in an `untrusted-document-...` tag that is not part of the file, so save only the text inside that tag" in export
    assert "The fallback of item 3 applies to both files, without the tag." in export


def test_missing_canvas_files_are_fetched_and_bundled_again_before_the_exit_code_is_final():
    step = _text().split("5. Run `node", 1)[1].split("6. Zip only the bundled files", 1)[0]

    assert "`missing canvas file: project/<path>`" in step
    assert "Fetch each one that the canvas's file list holds" in step
    assert "`.scratch/<name>-design/raw/<path>`, without `project/`" in step
    assert "The fallback of item 3 applies to a text file, without the tag." in step
    assert "run the script once more, and only once, before you read the exit code as final" in step
    assert "A canvas script is never fetched." in step
    assert "`<stem>.html: components not shown: <names>`" in step
    assert step.index("run the script once more") < step.index("Read the exit code of the last run:")


def test_both_zip_commands_take_every_design_system_file_and_never_raw():
    text = _text()

    assert text.count("<the .html files and design-system.* files>") == 2
    assert "Take every `.html` and `design-system.*` file at the top of `.scratch/<name>-design/`, never `raw/`" in text
    assert "each `design-system.*` file included" in text


def test_exit_code_3_offers_two_choices_and_ends_the_turn():
    text = _text()

    assert "On 3, the page misses something it needs or points at claude.ai" in text
    assert "Name each board and reference from its lines, present no draft" in text
    assert "1. Continue with these files. The issue will say what is missing." in text
    assert "2. Give the path of a canvas export zip (Share > Export in claude.ai)." in text
    assert "Recommend choice 2 when a script is missing" in text
    assert "and choice 1 otherwise. A path in the reply means choice 2. Then end the turn." in text
    assert "Ask for the manual export only on exit 3, never up front." in text
    assert "Never claim that you can run that export yourself." in text


def test_the_continue_reply_zips_scans_and_asks_again_only_for_a_new_leftover():
    text = _text()
    reply = text.split("9. **The user replies that it should continue**", 1)[1].split("\n     - Text in an artboard", 1)[0]

    assert "after an exit code 3, or a leftover in their zip" in reply
    assert "Zip the files as they are, as in item 6." in reply
    assert "Run the step 6 scan and go on to the draft. A secret still blocks it." in reply
    assert "The choice covers only the leftovers you named." in reply
    assert "brings a leftover you did not name, ask again for that one." in reply


def test_a_note_line_does_not_stop_either_export():
    text = _text()

    assert text.count("A `note:` line does not stop the export") == 2


def test_present_lists_the_notes_and_says_they_stay_in_the_zip():
    text = _text()

    assert "list each noted file and reference, and say that they stay in the zip" in text


def test_the_zip_reply_unzips_scans_and_presents_only_when_clean():
    text = _text()

    assert "**The user replies with an export zip's path**" in text
    assert "-Command Expand-Archive -LiteralPath <zip> -DestinationPath <export folder>/`" in text
    assert "`unzip <zip> -d <export folder>/`" in text
    assert "The unzip writes nothing besides the zip's contents." in text
    assert "bundle-artboard.mjs --scan-only <export folder>/`" in text
    assert "name the file and the reference, present no draft, offer the two choices of item 5 again and end the turn" in text
    assert "say so, write nothing and ask again" in text


def test_a_given_zip_gets_its_own_new_folder_and_keeps_the_zip_name():
    reply = _text().split("8. **The user replies with an export zip's path**", 1)[1].split("9. **The user replies", 1)[0]

    assert "Run `mkdir .scratch/<name>-export`." in reply
    assert "add `-2` to the end of the folder's name, then `-3`" in reply
    assert "That number never goes on `<name>`, so the final zip is still `.scratch/<name>-design.zip`." in reply
    assert "Scan the text of the HTML files in `<export folder>` for secrets" in reply
    assert "`.scratch/<name>-design/`" not in reply
    assert reply.index("`mkdir .scratch/<name>-export`") < reply.index("Expand-Archive")


def test_the_zip_step_names_the_folder_of_a_given_zip():
    step = _text().split("6. Zip only the bundled files", 1)[1].split("7. When an artboard fails", 1)[0]

    assert "After a given zip (item 8), take the files that zip holds from the folder item 8 made" in step


def test_never_list_allows_only_tracked_free_design_files_under_scratch():
    text = _text()

    assert "Never create, modify, rename or delete any tracked file" in text
    assert "under `.scratch/`, which git ignores" in text


def test_step_5_exports_bundles_and_zips_the_artboards():
    text = _text()

    assert "Run `git check-ignore .scratch/`" in text
    assert "bundle-artboard.mjs" in text
    assert "`.scratch/<name>-design/raw/`" in text
    assert "say the plan skill is not installed, name `Install-Toolkit.ps1`" in text
    assert ".scratch/<name>-design.zip" in text
    assert "so `raw/` stays out of the zip" in text
    assert "present no draft and end the turn" in text


def test_the_scan_covers_the_exported_files_and_names_the_line():
    text = _text()

    assert "scan the text of every exported file" in text
    assert "A hit in a file names the file and the line." in text


def test_present_gives_the_zip_path_and_report_says_to_drag_it_in():
    text = _text()

    assert "give the zip's full path and the list of files in it" in text
    assert "tell the user to drag the zip into the issue" in text
    assert "Do not try to upload it" in text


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
    files = re.findall(r"`([^`]+\.html)`", block)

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
