# Tasks

## 1. GitLab publisher template

- [x] 1.1 Add `toolkit/skills/jois-init-docs-templates/scripts/publish_wiki.py`, wrapped in `# jois-init:docs begin` and `# jois-init:docs end` lines like the other template scripts, standard library only. It publishes `wiki/` to the GitLab wiki as design.md "Publisher: the reference script, generalised" says:
  - its own transform keeps the folder tree, writes `home.md` and `_sidebar.md`, strips `.md` from relative links and keeps anchors, and adds `/` to relative links in the two navigation pages, leaving fenced code and web links alone;
  - it runs `check_docs.check_docs(root)` first and refuses on any problem;
  - the wiki address comes from `origin`, with `.git` replaced by `.wiki.git`, and `--remote` overrides it;
  - `WIKI_PUSH_TOKEN` goes into the http(s) address as `oauth2:<token>@`, and is hidden as `***` in errors and absent from the clone's saved remote;
  - git runs with `GIT_TERMINAL_PROMPT=0`;
  - it builds and clones in a `tempfile` folder and removes it with a read-only-safe handler;
  - `--out DIR` builds only;
  - it pushes to the clone's branch from `git symbolic-ref --short HEAD`, overridden by `--branch`, and prints that branch;
  - it warns about commits not made by its bot, mirrors the output, and commits only when something changed.

  Write the module docstring for any GitLab project, with no project or organisation name. Verify: `python scripts/publish_wiki.py --help`, run from the template folder's parent, lists `--root`, `--remote`, `--out` and `--branch`.
- [x] 1.2 Add `toolkit/skills/jois-init-docs-templates/scripts/tests/test_publish_wiki.py`, inside the same markers, adapted from the reference tests to the new options. Cover:
  - the name mapping, the link transforms (anchor kept, web link and fence untouched) and the root-style navigation links;
  - a nested page kept in its folder;
  - the wiki address for https and `git@` forms, and the token only in http(s) addresses;
  - a first publish, a removed page, nothing to publish, the web-edit warning and no warning for its own commits;
  - `--out` writing pages without cloning;
  - a checker failure blocking the publish;
  - an unreachable wiki leaving no temporary folder;
  - the token hidden from output and absent from the clone's saved remote;
  - `--branch` and a wiki on `master`;
  - a missing `wiki/`.

  Every publish goes to a local bare repo in `tmp_path`, with `GIT_TERMINAL_PROMPT=0` and `GCM_INTERACTIVE=never`. Verify: `python -m pytest skills/jois-init-docs-templates/scripts/tests/test_publish_wiki.py --basetemp ../.scratch/pytest`, run from `toolkit/` through the project `.venv`, passes.
- [x] 1.3 Make the docstrings of the template `build_wiki.py` and `check_docs.py` host-neutral where the text covers both hosts. `build_wiki.py` still builds the flat GitHub pages, so say so. Then copy both files over `scripts/build_wiki.py` and `scripts/check_docs.py` in this repo. Verify: `diff -q` reports each pair identical, and the template tests still pass.

## 2. Pre-push hook template

- [x] 2.1 Add `toolkit/skills/jois-init-docs-templates/hooks/pre-push`, a POSIX `sh` script between `# jois-init:docs begin` and `# jois-init:docs end` lines (the shebang stays the first line, above the begin marker). It does what design.md "Hook body" says:
  - it finds the repo top with `git rev-parse --show-toplevel`;
  - it picks the first of `python3`, `python` and `py -3` that passes a version-3.9 probe;
  - it runs `scripts/check_docs.py --root "$top"` and exits with the checker's status;
  - it blocks with a message naming `git push --no-verify` when no Python or no checker is found;
  - it ignores standard input.

  Verify: the file has LF endings and no CR byte.
- [x] 2.2 Add `toolkit/skills/jois-init-docs-templates/hooks/* text eol=lf` to `.gitattributes`, with a comment giving the reason, next to the protect hooks line. Verify: `git check-attr eol toolkit/skills/jois-init-docs-templates/hooks/pre-push` prints `lf`.
- [x] 2.3 Add `toolkit/tests/test_init_docs_hook.py`. It builds a mock repo in `tmp_path` with a local bare `origin`, copies the template checker and builder into `scripts/`, and installs the hook into `git rev-parse --git-path hooks`. Then it runs a real `git push` three times: with a broken wiki link the push fails and prints the problem; with clean docs it succeeds; with `scripts/check_docs.py` removed it fails and names `--no-verify`. It also checks that the template hook has LF endings and its markers. Verify: the test file passes through the project `.venv` with `--basetemp ../.scratch/pytest`.

## 3. Host-aware command

- [x] 3.1 Add `toolkit/skills/jois-init-docs-templates/claude-md-routing-gitlab.md`. It is the GitHub template with the wiki bullet naming the GitLab wiki, plus bullets for publishing by hand with `python scripts/publish_wiki.py` and for the pre-push hook running the checker. The starter table below the end marker is the same. Verify: a test compares the two files and finds the table identical and only the bullets different.
- [x] 3.2 Rewrite `toolkit/commands/jois-init/docs.md` to the spec:
  - add a "Host" section with the URL forms, the classification, the question with its evidence, the no-answer rule and the no-origin rule;
  - step 1 reports the host and any managed files of the other host;
  - step 3 writes the `docs-check` workflow on GitHub, and the pre-push hook on GitLab (hooks folder, LF, `chmod +x`, foreign hook and `core.hooksPath` give `skipped`, refused checker gives skip);
  - the PR line targets `.gitlab/merge_request_templates/Default.md` on GitLab;
  - step 5 writes `wiki-publish.yml` on GitHub and `scripts/publish_wiki.py` with its test on GitLab, skipped when the checker was refused;
  - step 6 uses `claude-md-routing-gitlab.md` on GitLab;
  - the Rules add the hooks-folder exception to "Write only inside this project";
  - the setup notes are split into GitHub and GitLab lists;
  - the report starts with `host:` and lists the fields per host;
  - the last line of step 9 names the unchecked first publish for the host.

  Add `Bash(git rev-parse:*)`, `Bash(git config --get:*)` and `Bash(chmod +x:*)` to `allowed-tools`. Update the description to name both hosts. Bump `metadata.version` to `1.6.0` and `metadata.last_updated` to `2026-12-10`. Verify: `python check_toolkit.py` passes, and the step headings keep their numbers 1 to 9.
- [x] 3.3 Update `toolkit/skills/jois-init-docs-templates/SKILL.md`: list `publish_wiki.py`, its test, `hooks/pre-push` and `claude-md-routing-gitlab.md`, and say which host each file serves. Bump its version to `1.4.0` and its date to `2026-12-10`. Verify: `python check_toolkit.py` reports nothing for it.
- [x] 3.4 Update `toolkit/tests/test_init_docs_command.py`:
  - pin the Host section (the `github.com` and `gitlab` rules, the question, the no-answer rule);
  - pin the GitLab hook rules in step 3 and the publisher in step 5;
  - pin the merge request template path, both setup-note lists and the per-host report fields;
  - pin the GitLab routing template against the GitHub one (task 3.1);
  - pin the hooks-folder exception and the new `allowed-tools`;
  - change the version test to `1.6.0`, `1.4.0` and `2026-12-10`.

  Verify: the file passes through the project `.venv`.

## 4. Wiki pages

- [x] 4.1 Update `wiki/toolkit/Docs-Setup.md`: how init reads the host, what it writes on each host, the GitLab publisher (layout, token, `--out`, checker gate), the pre-push hook (where it goes, why not `core.hooksPath`, the working-tree trade-off, `--no-verify`), the one-time setup per host and the report fields. Keep every existing reason. Verify: `python scripts/check_docs.py` passes and the page names `publish_wiki.py`, `pre-push` and `WIKI_PUSH_TOKEN`.
- [x] 4.2 Update the "Set up the docs" recipe in `wiki/toolkit/Task-Recipes.md` and the `jois-init-docs-templates` and `/jois-init:docs` rows in `wiki/toolkit/Toolkit-Guide.md` to name both hosts. Verify: `python scripts/check_docs.py` passes.

## 5. Live run and whole-change checks

- [x] 5.1 Run the edited command live on mock data. Build two mock repos under `.scratch/init-host/`, each with a small made-up `wiki/` and a root `CLAUDE.md`. Give one an `origin` of `https://github.com/example/mock-app.git`, and the other `https://gitlab.example.com/example/mock-app.git`. Install the edited command and template at project scope with `toolkit\install\Install-Toolkit.ps1 -Scope project -Path <mock> -Skill jois-init-docs-templates` and `-Command jois-init`. Then follow `docs.md` in each, answering yes to every write. Push nothing to a real host. Verify:
  - the GitHub repo gets the two workflows and no hook or publisher;
  - the GitLab repo gets the publisher, the hook, `.gitlab/merge_request_templates/Default.md` and the GitLab block, and no workflow;
  - the report fields match the host;
  - `python scripts/check_docs.py` passes in both;
  - in the GitLab repo, a push to a local bare remote is blocked after a broken link is added;
  - `python scripts/publish_wiki.py --remote <local bare wiki>` publishes the folder tree, `home.md` and `_sidebar.md`.
- [x] 5.2 Run the project's test commands for the whole change and fix any failures. Verify:
  - from `viewer/`: `npm test`, `npm run lint` and `npm run typecheck`;
  - from `toolkit/`: `python check_toolkit.py` and `python -m pytest` through the project `.venv`;
  - `node --test` over `toolkit/tests/story/*.test.mjs` by absolute path;
  - `python scripts/check_docs.py` and `python -m pytest scripts/tests`.
