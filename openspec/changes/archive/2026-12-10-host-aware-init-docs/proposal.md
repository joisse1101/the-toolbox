# Proposal

## Why

`/jois-init:docs` sets up the docs process for GitHub only: two GitHub Actions workflows, a GitHub pull request template and GitHub setup notes. A project hosted on GitLab with no CI runners gets workflows that never run, so nothing checks its docs and nothing publishes its wiki. The GitLab reference project filled the gap by hand with its own publish script and tests. This is change 3 of 8 in issue 172. It builds on change 1's checker, which the new GitLab hook runs.

## What Changes

- Init reads the `origin` remote and decides the host. A host name of `github.com` means GitHub, and a host name that contains `gitlab` means GitLab. For any other host, or when there is no `origin`, init asks the user and shows what it found (such as `.github/workflows/` or `.gitlab-ci.yml`). When nobody answers, it writes only the parts that do not depend on the host. It reports the host before the first question about a write.
- On GitHub, nothing changes: init still writes the `docs-check` and `wiki-publish` workflows, the PR template line and the GitHub setup notes.
- On GitLab, init writes no workflow. Instead it offers:
  - `scripts/publish_wiki.py` and its tests, generalised from the GitLab reference project. The script publishes `wiki/` to the project's GitLab wiki from your own machine. It runs the checker first and refuses to publish when the checker fails. It keeps the folders and lowercases `home.md` and `_sidebar.md`. It removes `.md` from links, starts the navigation pages' links with `/`, and reads a token from `WIKI_PUSH_TOKEN`. It builds and clones only in a temporary folder.
  - a local git `pre-push` hook, written into the folder that `git rev-parse --git-path hooks` names. The hook runs `scripts/check_docs.py` and blocks the push when the check fails, because the project has no CI runner.
  - the PR checklist line in `.gitlab/merge_request_templates/Default.md` instead of `.github/pull_request_template.md`.
  - a `CLAUDE.md` block that names the GitLab wiki, says to publish by hand with `python scripts/publish_wiki.py`, and names the pre-push hook.
  - GitLab setup notes: turn the wiki on, get a token with wiki permissions, publish by hand from the default branch after a merge, install the hook once in each clone, and note that publishing deletes pages that are not in `wiki/`.
- The one-line report starts with the host. On GitHub it keeps the `workflows` field. On GitLab it shows `publisher` and `pre-push hook` instead.
- A re-run on a repo whose host changed reports the other host's parts that are still there and deletes none of them.
- The builder's and checker's docstrings stop saying "GitHub wiki" where the text applies to both hosts. This repo's own copies in `scripts/` follow.

Not in this change: GitLab CI runners, automatic publishing after a merge, editing either wiki directly, and the generated `/opsx:*` commands. The end-to-end run of issue 172 checks GitLab's publish output against the expected pages with their folders kept, not against flat pages, because GitLab builds its page tree from the folders.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-init-docs`: the command reads the host from `origin`. The workflows, the setup notes, the PR checklist target, the `CLAUDE.md` block text and the report fields depend on the host. The GitLab publisher and the pre-push hook are added, with their tests.

## Impact

- `toolkit/commands/jois-init/docs.md`: host detection, the per-host steps, the setup notes, the report, `allowed-tools` (`git rev-parse`, `chmod` for the hook) and the version.
- `toolkit/skills/jois-init-docs-templates/`: new `scripts/publish_wiki.py`, `scripts/tests/test_publish_wiki.py`, `hooks/pre-push`, `claude-md-routing-gitlab.md`. The docstrings of `build_wiki.py` and `check_docs.py` change, and so do `SKILL.md` and its version.
- `scripts/check_docs.py` and `scripts/build_wiki.py` in this repo: kept identical to the templates.
- `.gitattributes`: the template hook folder is pinned to LF, because `sh` fails on CRLF.
- `toolkit/tests/test_init_docs_command.py` and a new hook test under `toolkit/tests/`.
- Wiki pages: `wiki/toolkit/Docs-Setup.md`, `wiki/toolkit/Task-Recipes.md`, `wiki/toolkit/Toolkit-Guide.md`.
- GitHub projects that re-run init see only the docstring diffs in the two scripts and a `host: github` field in the report.
