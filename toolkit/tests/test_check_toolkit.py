from pathlib import Path

import check_toolkit
import pytest

HIDDEN = "disable-model-invocation: true"
VERSION = 'metadata:\n  version: "1.0.0"\n  last_updated: "2026-10-14"'


def _write(root, relative, text=""):
    path = root / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


def _problems(root):
    return check_toolkit.check_toolkit(root)


def _toolkit_tree(root):
    _write(root, "rules/jois-code-core-principles.md", _code_scoped())
    _write(root, "rules/jois-code-architecture-boundaries.md", _code_scoped())
    _write(root, "rules/jois-code-quality.md", _code_scoped())
    _write(root, "rules/jois-code-java.md", f'---\n{VERSION}\npaths:\n  - "**/*.java"\n---\nJava\n')


def _record(root, *rows):
    lines = "".join(f"| {step} | {kind} | {model} | baseline, not yet measured |\n" for step, kind, model in rows)
    _write(root, "benchmark/model-choices.md", "| Step | Kind | Model | Evidence |\n| --- | --- | --- | --- |\n" + lines)


def _agent(root, name, model):
    _write(root, f"agents/{name}.md", f"---\nname: {name}\nmodel: {model}\ntools: Read\n{VERSION}\n---\nbody\n")


def _scoped(extension, padding=0):
    return f'---\n{VERSION}\npaths:\n  - "**/*.{extension}"\n---\n' + "x" * padding


def _code_scoped(without=(), extra=()):
    globs = [e for e in check_toolkit.CODE_EXTENSIONS if e not in without] + list(extra)
    paths = "".join(f'  - "**/*.{e}"\n' for e in globs)
    return f"---\n{VERSION}\npaths:\n{paths}---\n"


def test_toolkit_tree_passes(tmp_path):
    _toolkit_tree(tmp_path)
    assert _problems(tmp_path) == []


def test_always_on_rule_needs_paths(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-code-architecture-boundaries.md", "no frontmatter")
    problems = _problems(tmp_path)
    assert any("jois-code-architecture-boundaries.md" in p and "needs `paths:`" in p for p in problems)


def test_large_rules_have_no_size_problem(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-code-core-principles.md", _code_scoped() + "x" * 20000)
    _write(tmp_path, "rules/jois-code-java.md", _scoped("java", 20000))
    _write(tmp_path, "rules/jois-git-commit-hygiene.md", f"---\n{VERSION}\n---\n" + "x" * 20000)
    assert _problems(tmp_path) == []


def test_core_rule_paths_must_be_source_code(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-code-core-principles.md", _code_scoped(extra=("json",)))
    assert "rules/jois-code-core-principles.md: glob '**/*.json' is not a source-code file type" in _problems(
        tmp_path
    )


def test_missing_code_scoped_rule(tmp_path):
    _toolkit_tree(tmp_path)
    (tmp_path / "rules/jois-code-core-principles.md").unlink()
    assert "rules/jois-code-core-principles.md: required code-scoped rule is missing" in _problems(
        tmp_path
    )


def test_missing_quality_rule(tmp_path):
    _toolkit_tree(tmp_path)
    (tmp_path / "rules/jois-code-quality.md").unlink()
    assert "rules/jois-code-quality.md: required code-scoped rule is missing" in _problems(tmp_path)


def test_quality_rule_needs_paths(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-code-quality.md", f"---\n{VERSION}\n---\nno paths\n")
    assert "rules/jois-code-quality.md: core rule needs `paths:` frontmatter" in _problems(tmp_path)


def test_quality_rule_paths_must_be_source_code(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-code-quality.md", _code_scoped(extra=("yaml",)))
    assert "rules/jois-code-quality.md: glob '**/*.yaml' is not a source-code file type" in _problems(tmp_path)


def test_code_scoped_rule_missing_a_type_is_named(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-code-quality.md", _code_scoped(without=("html",)))
    assert "rules/jois-code-quality.md: `paths:` is missing the source-code file type 'html'" in _problems(
        tmp_path
    )


def test_code_scoped_rules_cover_web_and_other_languages():
    for extension in ("html", "css", "go", "sql"):
        assert extension in check_toolkit.CODE_EXTENSIONS


def test_code_scoped_rules_may_share_extensions_with_technology_rules(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-code-python.md", _scoped("py"))
    assert _problems(tmp_path) == []


def test_scoped_rule_needs_paths_and_unique_extensions(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/noscope.md", f"---\n{VERSION}\n---\nno paths\n")
    _write(tmp_path, "rules/other.md", _scoped("java"))
    problems = _problems(tmp_path)
    assert "rules/noscope.md: technology rule needs `paths:` frontmatter" in problems
    assert "rules/other.md: extension 'java' is also scoped by jois-code-java.md" in problems


@pytest.mark.parametrize("name", check_toolkit.UNSCOPED_RULES)
def test_unscoped_rule_is_accepted_without_paths(tmp_path, name):
    _toolkit_tree(tmp_path)
    _write(tmp_path, f"rules/{name}", f"---\n{VERSION}\n---\n# Rule\n")
    assert _problems(tmp_path) == []


@pytest.mark.parametrize("name", check_toolkit.UNSCOPED_RULES)
def test_unscoped_rule_must_not_have_paths(tmp_path, name):
    _toolkit_tree(tmp_path)
    _write(tmp_path, f"rules/{name}", _scoped("py"))
    problems = _problems(tmp_path)
    assert f"rules/{name}: unscoped rule must not have `paths:` frontmatter" in problems


def test_markdown_scoped_rule_passes_the_technology_check(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-comms-documents.md", _scoped("md"))
    assert _problems(tmp_path) == []


def test_unscoped_mock_data_rule_is_accepted_without_paths(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-test-mock-data.md", f"---\n{VERSION}\n---\n# Test with mock data\n")
    assert _problems(tmp_path) == []


def test_unscoped_mock_data_rule_must_not_have_paths(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-test-mock-data.md", _scoped("py"))
    problems = _problems(tmp_path)
    assert "rules/jois-test-mock-data.md: unscoped rule must not have `paths:` frontmatter" in problems


def test_unscoped_env_local_installs_rule_is_accepted_without_paths(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-env-local-installs.md", f"---\n{VERSION}\n---\n# Local installs only\n")
    assert _problems(tmp_path) == []


def test_unscoped_env_local_installs_rule_must_not_have_paths(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-env-local-installs.md", _scoped("py"))
    problems = _problems(tmp_path)
    assert "rules/jois-env-local-installs.md: unscoped rule must not have `paths:` frontmatter" in problems


def test_unscoped_env_stay_in_repo_rule_is_accepted_without_paths(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-env-stay-in-repo.md", f"---\n{VERSION}\n---\n# Stay in the repo\n")
    assert _problems(tmp_path) == []


def test_unscoped_env_stay_in_repo_rule_must_not_have_paths(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-env-stay-in-repo.md", _scoped("py"))
    problems = _problems(tmp_path)
    assert "rules/jois-env-stay-in-repo.md: unscoped rule must not have `paths:` frontmatter" in problems


def test_unscoped_env_subagents_rule_is_accepted_without_paths(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-env-subagents.md", f"---\n{VERSION}\n---\n# Subagents\n")
    assert _problems(tmp_path) == []


def test_unscoped_env_subagents_rule_must_not_have_paths(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-env-subagents.md", _scoped("py"))
    problems = _problems(tmp_path)
    assert "rules/jois-env-subagents.md: unscoped rule must not have `paths:` frontmatter" in problems


def test_unscoped_headless_browser_rule_is_accepted_without_paths(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-test-headless-browser.md", f"---\n{VERSION}\n---\n# Headless browser\n")
    assert _problems(tmp_path) == []


def test_unscoped_headless_browser_rule_must_not_have_paths(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/jois-test-headless-browser.md", _scoped("py"))
    problems = _problems(tmp_path)
    assert "rules/jois-test-headless-browser.md: unscoped rule must not have `paths:` frontmatter" in problems


def _item(version='"1.0.0"',last_updated='"2026-10-14"', extra=""):
    lines = ["---"]
    if version is not None or last_updated is not None:
        lines.append("metadata:")
        if version is not None:
            lines.append(f"  version: {version}")
        if last_updated is not None:
            lines.append(f"  last_updated: {last_updated}")
    lines += [extra, "---", "Body", ""] if extra else ["---", "Body", ""]
    return "\n".join(lines)


def test_missing_and_malformed_versions_are_named(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/a.md", _item(None, None, 'paths:\n  - "**/*.toml"'))
    _write(tmp_path, "rules/b.md", _item('"v2"', '"2026-10-14"', 'paths:\n  - "**/*.yml"'))
    _write(tmp_path, "rules/c.md", _item('"1.0"', '"2026-10-14"', 'paths:\n  - "**/*.md"'))
    _write(tmp_path, "rules/d.md", _item('"1.0.0"', '"2026-13-40"', 'paths:\n  - "**/*.css"'))
    _write(tmp_path, "rules/e.md", _item('"1.0.0"', None, 'paths:\n  - "**/*.html"'))
    problems = _problems(tmp_path)
    assert "rules/a.md: missing `metadata.version` (semver such as \"1.0.0\")" in problems
    assert any("rules/a.md: missing `metadata.last_updated`" in p for p in problems)
    assert any("rules/b.md: metadata.version 'v2' is not MAJOR.MINOR.PATCH" in p for p in problems)
    assert any("rules/c.md: metadata.version '1.0' is not MAJOR.MINOR.PATCH" in p for p in problems)
    assert any("rules/d.md: metadata.last_updated '2026-13-40' is not a date" in p for p in problems)
    assert any("rules/e.md: missing `metadata.last_updated`" in p for p in problems)


def test_valid_metadata_passes_with_unquoted_values(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/a.md", _item("2.10.3", "2026-10-14", 'paths:\n  - "**/*.toml"'))
    assert _problems(tmp_path) == []


def test_top_level_version_is_rejected(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "rules/a.md", '---\nversion: 1.0.0\npaths:\n  - "**/*.toml"\n---\n')
    problems = _problems(tmp_path)
    assert any(
        p.startswith("rules/a.md: `version:` belongs under `metadata:`") for p in problems
    )


def test_version_is_required_on_skills_agents_and_jois_commands(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "skills/other/SKILL.md", "---\nname: other\n---\n")
    _write(tmp_path, "agents/code-reviewer.md", "---\nname: code-reviewer\n---\n")
    _write(tmp_path, "commands/jois-git/apply.md", "no frontmatter\n")
    _write(tmp_path, "commands/jois-init/opsx.md", f"---\n{HIDDEN}\n---\nbody\n")
    problems = _problems(tmp_path)
    for rel in (
        "skills/other/SKILL.md",
        "agents/code-reviewer.md",
        "commands/jois-git/apply.md",
        "commands/jois-init/opsx.md",
    ):
        assert any(p.startswith(f"{rel}: missing `metadata.version`") for p in problems)


def test_agent_without_tools_fails_and_names_the_file(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "agents/open.md", f"---\nname: open\n{VERSION}\n---\nbody\n")
    problems = _problems(tmp_path)
    assert any(p.startswith("agents/open.md: missing `tools`") for p in problems)


def test_agent_with_tools_passes(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "agents/narrow.md", f"---\nname: narrow\nmodel: sonnet\ntools: Read, Grep\n{VERSION}\n---\nbody\n")
    _record(tmp_path, ("narrow", "agent", "sonnet"))
    assert _problems(tmp_path) == []


def test_commands_must_be_hidden_from_the_session_listing(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "commands/jois-init/opsx.md", f"---\nname: a\n{HIDDEN}\n{VERSION}\n---\nbody\n")
    _write(tmp_path, "commands/jois-init/sync.md", "---\nname: s\n---\nbody\n")
    _write(
        tmp_path,
        "commands/jois-git/deep/stage.md",
        "---\nname: st\ndisable-model-invocation: false\n---\n",
    )
    problems = _problems(tmp_path)
    assert any(p.startswith("commands/jois-init/sync.md: missing `disable-model-invocation") for p in problems)
    assert any(p.startswith("commands/jois-git/deep/stage.md: missing `disable-model-invocation") for p in problems)
    assert not any(p.startswith("commands/jois-init/opsx.md") for p in problems)


def test_validate_may_omit_the_flag_so_review_can_start_it(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "commands/jois-code/validate.md", f"---\nname: v\n{VERSION}\n---\nbody\n")
    _write(tmp_path, "commands/jois-code/other.md", f"---\nname: o\n{VERSION}\n---\nbody\n")
    problems = _problems(tmp_path)
    assert not any("jois-code/validate.md" in p for p in problems)
    assert any(p.startswith("commands/jois-code/other.md: missing `disable-model-invocation") for p in problems)


def test_take_it_away_needs_the_flag_but_run_and_its_stages_may_omit_it(tmp_path):
    _toolkit_tree(tmp_path)
    startable = ("jois-code/apply", "jois-code/archive", "jois-code/run", "jois-git/write-pr")
    for rel in (*startable, "jois-code/take-it-away"):
        _write(tmp_path, f"commands/{rel}.md", f"---\nname: x\n{VERSION}\n---\nbody\n")
    problems = _problems(tmp_path)
    assert any(p.startswith("commands/jois-code/take-it-away.md: missing `disable-model-invocation") for p in problems)
    for rel in startable:
        assert not any(f"{rel}.md" in p and "disable-model-invocation" in p for p in problems)


def test_run_slices_may_omit_the_flag_so_take_it_away_can_start_it(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "commands/jois-code/run-slices.md", f"---\nname: q\n{VERSION}\n---\nbody\n")
    assert not any("run-slices.md" in p for p in _problems(tmp_path))


def test_run_changes_may_omit_the_flag_so_take_it_away_can_start_it(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "commands/jois-code/run-changes.md", f"---\nname: q\n{VERSION}\n---\nbody\n")
    assert not any("run-changes.md" in p for p in _problems(tmp_path))


def test_update_pr_may_omit_the_flag_but_triage_needs_it(tmp_path):
    _toolkit_tree(tmp_path)
    for rel in ("jois-git/update-pr", "jois-code/triage"):
        _write(tmp_path, f"commands/{rel}.md", f"---\nname: x\n{VERSION}\n---\nbody\n")
    problems = _problems(tmp_path)
    assert not any("jois-git/update-pr.md" in p and "disable-model-invocation" in p for p in problems)
    assert any(p.startswith("commands/jois-code/triage.md: missing `disable-model-invocation") for p in problems)


def test_jois_commands_with_a_version_pass(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "commands/jois-git/unversioned.md", f"---\n{HIDDEN}\n---\nbody\n")
    _write(tmp_path, "commands/jois-git/stage.md", f"---\n{HIDDEN}\n{VERSION}\n---\nbody\n")
    problems = _problems(tmp_path)
    assert any(p.startswith("commands/jois-git/unversioned.md: missing `metadata.version`") for p in problems)
    assert not any("jois-git/stage.md" in p for p in problems)


def test_orchestrator_command_without_a_version_fails(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "commands/jois-code/apply.md", f"---\n{HIDDEN}\n---\nbody\n")
    problems = _problems(tmp_path)
    assert any(p.startswith("commands/jois-code/apply.md: missing `metadata.version`") for p in problems)


def test_jois_docs_command_without_a_version_fails(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "commands/jois-docs/minutes.md", f"---\n{HIDDEN}\n---\nbody\n")
    problems = _problems(tmp_path)
    assert any(p.startswith("commands/jois-docs/minutes.md: missing `metadata.version`") for p in problems)


def test_template_script_without_a_test_file_fails_and_names_both(tmp_path):
    _toolkit_tree(tmp_path)
    scripts = "skills/jois-init-docs-templates/scripts"
    _write(tmp_path, f"{scripts}/build_wiki.py", "")
    problems = _problems(tmp_path)
    assert f"{scripts}/build_wiki.py: no test file at {scripts}/tests/test_build_wiki.py" in problems


def test_template_script_with_a_test_file_passes(tmp_path):
    _toolkit_tree(tmp_path)
    scripts = "skills/jois-init-docs-templates/scripts"
    _write(tmp_path, f"{scripts}/build_wiki.py", "")
    _write(tmp_path, f"{scripts}/tests/test_build_wiki.py", "")
    assert _problems(tmp_path) == []


def test_check_script_of_the_template_skill_needs_no_test_file_beside_it(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "skills/jois-init-docs-templates/check/check_init.py", "")
    assert _problems(tmp_path) == []


def _pr_command(body):
    return (
        f"---\n{HIDDEN}\n{VERSION}\n---\n# Steps\nown steps\n\n"
        f"## PR body template\n{body}\n\n## Author Verification\nrules\n"
    )


def test_shared_pr_sections_must_match_between_write_and_update_pr(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "commands/jois-git/write-pr.md", _pr_command("same"))
    _write(tmp_path, "commands/jois-git/update-pr.md", _pr_command("changed"))
    problems = _problems(tmp_path)
    assert any(
        "PR body template" in p and "write-pr.md" in p and "update-pr.md" in p for p in problems
    )
    assert not any("Author Verification" in p for p in problems)


def test_a_changed_copy_of_the_sync_section_is_reported(tmp_path):
    _toolkit_tree(tmp_path)
    for name, rules in (("write-pr.md", "same"), ("update-pr.md", "changed")):
        text = _pr_command("same") + f"\n## Sync with the default branch\n{rules}\n"
        _write(tmp_path, f"commands/jois-git/{name}", text)

    assert _problems(tmp_path) == [
        "commands/jois-git/write-pr.md and commands/jois-git/update-pr.md: "
        "section 'Sync with the default branch' differs; keep it identical in both"
    ]


def test_identical_shared_pr_sections_pass(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "commands/jois-git/write-pr.md", _pr_command("same").replace("own steps", "a"))
    _write(tmp_path, "commands/jois-git/update-pr.md", _pr_command("same").replace("own steps", "b"))
    assert _problems(tmp_path) == []


def test_shared_pr_check_is_skipped_when_a_command_is_absent(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "commands/jois-git/write-pr.md", _pr_command("same"))
    assert _problems(tmp_path) == []


def _restack_command(rules):
    return f"---\n{HIDDEN}\n{VERSION}\n---\n## Steps\nown steps\n\n## Old base\n{rules}\n"


def test_a_changed_copy_of_the_old_base_section_is_reported(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "commands/jois-git/land.md", _restack_command("same"))
    _write(tmp_path, "commands/jois-git/update-pr.md", _restack_command("changed"))

    problems = _problems(tmp_path)

    assert problems == [
        "commands/jois-git/land.md and commands/jois-git/update-pr.md: "
        "section 'Old base' differs; keep it identical in both"
    ]


def _skill_tree(root, name="jois-story-demo"):
    _toolkit_tree(root)
    _write(root, f"skills/{name}/SKILL.md", f"---\nname: {name}\n{VERSION}\n---\nSkill\n")
    return name


def test_skill_may_hold_scripts_lib_references_and_a_lock_file(tmp_path):
    name = _skill_tree(tmp_path)
    _write(tmp_path, f"skills/{name}/read.mjs", "import { a } from './lib/a.mjs';\nimport fs from 'node:fs';\n")
    _write(tmp_path, f"skills/{name}/lib/a.mjs", "import { b } from './b.mjs';\nexport const a = 1;\n")
    _write(tmp_path, f"skills/{name}/references/guide.md", "guide")
    _write(tmp_path, f"skills/{name}/package.json", "{}")
    _write(tmp_path, f"skills/{name}/package-lock.json", "{}")
    assert _problems(tmp_path) == []


def test_package_json_without_a_lock_file_fails(tmp_path):
    name = _skill_tree(tmp_path)
    _write(tmp_path, f"skills/{name}/package.json", "{}")
    problems = _problems(tmp_path)
    assert any(f"skills/{name}/package.json" in p and "package-lock.json" in p for p in problems)


def test_script_importing_outside_its_skill_folder_fails(tmp_path):
    name = _skill_tree(tmp_path)
    _write(tmp_path, f"skills/{name}/read.mjs", "import { x } from '../../../viewer/shared/x.js';\n")
    problems = _problems(tmp_path)
    assert any(f"skills/{name}/read.mjs:1" in p and "outside the skill folder" in p for p in problems)


def test_script_importing_a_sibling_skill_fails(tmp_path):
    name = _skill_tree(tmp_path)
    _skill_tree(tmp_path, "jois-story-other")
    _write(tmp_path, f"skills/{name}/read.mjs", "const m = await import('../jois-story-other/lib.mjs');\n")
    assert any("outside the skill folder" in p for p in _problems(tmp_path))


def test_node_modules_are_not_scanned(tmp_path):
    name = _skill_tree(tmp_path)
    _write(tmp_path, f"skills/{name}/node_modules/pkg/index.js", "require('../../../../../outside');\n")
    assert _problems(tmp_path) == []


def test_jois_story_command_needs_a_version(tmp_path):
    _toolkit_tree(tmp_path)
    _write(tmp_path, "commands/jois-story/propose.md", f"---\n{HIDDEN}\n---\nbody\n")
    problems = _problems(tmp_path)
    assert any("commands/jois-story/propose.md" in p and "metadata.version" in p for p in problems)
    _write(tmp_path, "commands/jois-story/propose.md", f"---\n{HIDDEN}\n{VERSION}\n---\nbody\n")
    assert _problems(tmp_path) == []


def test_agent_model_matching_the_record_passes(tmp_path):
    _toolkit_tree(tmp_path)
    _agent(tmp_path, "code-validator", "sonnet")
    _record(tmp_path, ("code-validator", "agent", "sonnet"))
    assert _problems(tmp_path) == []


def test_agent_model_differing_from_the_record_names_agent_and_both_models(tmp_path):
    _toolkit_tree(tmp_path)
    _agent(tmp_path, "code-validator", "haiku")
    _record(tmp_path, ("code-validator", "agent", "sonnet"))
    problems = _problems(tmp_path)
    assert len(problems) == 1
    assert "code-validator" in problems[0] and "'haiku'" in problems[0] and "'sonnet'" in problems[0]


def test_agent_missing_from_the_record_names_the_agent(tmp_path):
    _toolkit_tree(tmp_path)
    _agent(tmp_path, "code-validator", "sonnet")
    _agent(tmp_path, "task-applier", "sonnet")
    _record(tmp_path, ("code-validator", "agent", "sonnet"))
    problems = _problems(tmp_path)
    assert len(problems) == 1
    assert "task-applier" in problems[0] and "no row" in problems[0]


def test_orchestrator_row_is_not_compared_with_any_file(tmp_path):
    _toolkit_tree(tmp_path)
    _agent(tmp_path, "code-validator", "sonnet")
    _record(tmp_path, ("code-validator", "agent", "sonnet"), ("claim extraction", "orchestrator step", "opus"))
    assert _problems(tmp_path) == []


def _body_lines(text):
    body = text.split("---\n", 2)[2]
    return [line for line in body.splitlines() if line.strip()]


def test_data_model_rule_has_no_paths_and_a_short_body():
    path = Path(check_toolkit.__file__).parent / "rules" / "jois-code-data-model.md"
    text = path.read_text(encoding="utf-8")
    assert not check_toolkit._rule_paths(text)
    assert len(_body_lines(text)) <= 15


def test_data_model_rule_waits_for_the_reviewer():
    path = Path(check_toolkit.__file__).parent / "rules" / "jois-code-data-model.md"
    text = path.read_text(encoding="utf-8")
    assert "dispatch the `data-model-reviewer` agent" in text
    assert "Run it in the foreground, with `run_in_background: false`, and wait for its report" in text


def test_data_model_rule_checks_fail_on_paths_or_long_body():
    with_paths = f'---\n{VERSION}\npaths:\n  - "**/*.sql"\n---\n# Rule\n'
    assert check_toolkit._rule_paths(with_paths)
    long_body = f"---\n{VERSION}\n---\n" + "line\n" * 16
    assert len(_body_lines(long_body)) > 15


def test_a_skill_may_import_only_its_declared_shared_folder(tmp_path):
    name = _skill_tree(tmp_path, "jois-figcraft-convert")
    _skill_tree(tmp_path, "jois-story-plan")
    _write(tmp_path, f"skills/{name}/read.mjs", "import { a } from '../jois-story-plan/canvas-export/zip.mjs';\nimport { b } from '../jois-story-plan/lib.mjs';\n")
    problems = [p for p in _problems(tmp_path) if "outside the skill folder" in p]
    assert len(problems) == 1 and "read.mjs:2" in problems[0]
