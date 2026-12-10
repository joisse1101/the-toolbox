# Design

## Context

`/jois-init:docs` copies every file it writes from the `jois-init-docs-templates` skill folder. Each managed file carries `jois-init:docs` markers, so a re-run can compare it with its template. The command already reads `git remote -v`, but only to warn when there is no GitHub remote.

The GitLab reference project published its wiki with a hand-written `scripts/publish_wiki.py` and its tests. That script keeps the folder tree. It renames the two navigation pages to lowercase, removes `.md` from links and starts the navigation links with `/`. It reads a token from `WIKI_PUSH_TOKEN`, warns about web edits and pushes `HEAD:main`. It builds and clones inside the repo's own `.scratch/` folder. The reference project has no pre-push hook, so nothing checks its docs before a merge.

The sensitive-info guard in `toolkit/protect/` already ships git hooks. It copies them into the folder that `git rev-parse --git-path hooks` names, so a second hook design must not take that folder away, for example through `core.hooksPath`.

The PR commands already classify hosts (`update-pr.md`, "Host"): `github.com`, a name containing `gitlab`, else a `glab auth status` probe.

## Goals / Non-Goals

**Goals:**

- One host decision at the start of the run, which every later step reads.
- GitHub projects see no behaviour change, apart from the `host` field in the report and neutral docstrings.
- GitLab projects get a working publish path and a docs check that runs without CI.
- Every new script and the hook are tested offline, against local bare repositories only.

**Non-Goals:**

- GitLab CI runners and a `.gitlab-ci.yml`.
- Automatic publishing after a merge.
- A second checker file for GitLab. Change 1's checker is the GitLab check, and the hook is how it runs.
- Hosts other than GitHub and GitLab.
- Deleting the other host's files when a project moves.

## Decisions

### Host: read `origin`, ask when unsure, never call `glab`

Init parses the same three URL forms as the PR commands. `github.com` means GitHub, and a host name containing `gitlab` means GitLab. Anything else, and a repo with no `origin`, gets one question, GitHub or GitLab. The question names the evidence found, such as `.github/workflows/`, `.gitlab/` or `.gitlab-ci.yml`.

The PR commands' `glab auth status` probe was rejected for init. Init needs no `glab` otherwise, and the user is present to answer. A run that gets no answer, such as a headless run, writes only the host-neutral parts: the checker, the builder, their tests, the starter pages and the OpenSpec guidance. It says which parts it skipped. With no `origin`, the setup still goes on, as it did before this change.

### GitHub keeps every file it had

The GitHub routing template, workflows and PR line stay byte for byte. So a GitHub re-run shows only the docstring diffs in the two scripts.

### One template file per host, not a placeholder

`claude-md-routing-gitlab.md` sits beside `claude-md-routing.md`. The marker comparison then stays a plain comparison of the block with one file, and a test can read each file. A single file with a host placeholder was rejected, because the command would have to fill it before every comparison and the tests would test the filling, not the text.

The PR checklist line keeps one template, because its text is the same on both hosts. Only its target changes. On GitLab it goes to `.gitlab/merge_request_templates/Default.md`, the file GitLab uses as the default merge request description.

### Publisher: the reference script, generalised

The publisher keeps the reference script's behaviour: the folder tree, the lowercase navigation pages, the stripped `.md`, root-style navigation links, the token handling, the web-edit warning and the mirror. Five things change:

- **Temporary folder.** It builds and clones in a system temporary folder and removes it at the end. The reference used the repo's `.scratch/`, which a generic project may not ignore, and init's existing rule says the output is built only in a temporary folder, never in the repo. The removal clears the read-only bit that git sets on pack files on Windows, and a test covers it.
- **`--out DIR`.** It replaces `--dry-run`, and builds into `DIR` without cloning or pushing. This matches `build_wiki.py --out`, and a build into a temporary folder that is then deleted would show nothing.
- **Branch.** It pushes to the wiki clone's own branch (`git symbolic-ref --short HEAD`), not a fixed `main`, because older GitLab wikis use `master`. `--branch` overrides it, and the script prints the branch it pushed. On an empty wiki, older git reports the local default branch, which is why the override exists.
- **Checker first.** It imports the checker and refuses to publish when it reports a problem. Publishing by hand has no CI gate, so this stops a broken page reaching the wiki. Init therefore offers the publisher only when the checker is there.
- **Own link transform.** `build_wiki.rewrite_links` makes flat names, which GitLab does not want. The publisher has its own transform and reuses only `list_pages`, `split_link`, `LINK_RE`, `SCHEME_RE`, `HOME`, `SIDEBAR` and `check_names` from the builder.

The flat-name collision check stays in the checker on GitLab too. It costs a rare false alarm (`wiki/a-b.md` and `wiki/a/b.md`) and keeps one checker for both hosts.

### Pre-push hook: written into the clone's hooks folder

The hook template is `hooks/pre-push` in the template folder, pinned to LF in `.gitattributes`. Init writes it, with LF line endings, into the folder that `git rev-parse --git-path hooks` names, and then runs `chmod +x` on it. Each clone installs it by running `/jois-init:docs` once, where every other part reports `unchanged`. The setup notes say so, and also give a copy command for a contributor without the toolkit.

Two alternatives were rejected:

- **A tracked `scripts/hooks/pre-push` that contributors copy.** A CRLF checkout turns it into a script that `sh` cannot run, unless init also writes a `.gitattributes` line, which is one more question for little gain.
- **A tracked `.githooks/` folder with `core.hooksPath`.** It switches off every hook already in `.git/hooks`, including the sensitive-info guard's.

The hooks folder is inside the project's git directory. In a worktree it is the main checkout's `.git/hooks`, which the worktree shares, so it counts as part of the project for the rule "Write only inside this project". The command states this exception.

A `pre-push` hook without markers is never replaced. The command shows the line to add and reports `skipped`. Appending to a foreign hook is unsafe, because many hooks end in `exec` and would never reach an appended line. When `core.hooksPath` is set, the hooks folder is usually tracked and shared, so the command writes nothing there and also reports `skipped`.

### Hook body

The hook is POSIX `sh`, so Git for Windows runs it with its own shell. It tries `python3`, `python` and `py -3`, and takes the first that runs a probe for version 3.9 or later. The probe skips the Windows Store stub, which is on the PATH but is not Python. The hook runs `scripts/check_docs.py --root <top>` and ignores the list of refs that git sends on standard input.

When the check fails, the hook prints the problems and exits 1. When no Python or no checker is found, it blocks too. This fails closed like the guard's hooks, because a check that silently skips is worse than a blocked push. The message names `git push --no-verify`, because the hook lives in the shared hooks folder, and a branch made before init has no checker and would otherwise be stuck.

The hook checks the working tree, not the commits being pushed. An uncommitted fix therefore passes the hook. The setup notes say so. Checking the pushed commits would need a temporary checkout per push, which is slow for a docs check.

### Report and host change

The report starts with `host: github` or `host: gitlab`. GitHub keeps the `workflows` field. GitLab shows `publisher` (the script and its test) and `pre-push hook` instead. With no host it shows `host: unknown`, and each host-dependent field shows `skipped`.

When the other host's managed files exist, such as a marked `wiki-publish.yml` on a GitLab project, the command names them in its findings and in a line after the report. It deletes none of them, because a project may be moving and the user decides.

### Testing

- The publisher's tests were planned as an adaptation of the reference tests. The helper that wrote them could not read the reference project, because it lies outside this repo's working folder, so it wrote the script and its 38 tests from this design and the spec instead. The behaviour matches the reference's as summarised in Context, and the tests cover every scenario the spec lists. They publish into a local bare repository in `tmp_path`, and the token tests use an unreachable local address. One test asserts that the token is not in the clone's saved remote, and one that the temporary folder is gone after a failed clone.
- The hook test (`toolkit/tests/test_init_docs_hook.py`) installs the hook into a mock repo with a local bare remote and runs a real `git push`. Git then finds its own shell. It checks that drift blocks the push, that clean docs pass, and that a missing checker blocks with the `--no-verify` hint.
- The command tests pin the host rules, the per-host steps, the report fields, the setup notes and the version.
- A live run follows the edited `docs.md` in two mock repos under `.scratch/`, one with a GitHub-style and one with a GitLab-style `origin`, after a project-scope install. It runs the GitLab publisher against a local bare repository, and checks that the hook blocks a push when the docs drift.

## Risks / Trade-offs

- [A self-hosted GitLab whose name lacks `gitlab` gets a question each run] → The question is one line, and the evidence helps the user answer it.
- [A clone without the hook pushes unchecked docs] → The setup notes say to install it per clone. The publisher's checker gate still stops a broken page from reaching the wiki.
- [The hook passes with an uncommitted fix] → Stated in the setup notes. The publisher checks again before it publishes.
- [`py -3` or `python3` behaves differently on some machine] → The version probe picks only a working interpreter, and the hook blocks with a clear message when none works.
- [A GitHub Enterprise host, such as `github.example.com`, is now unknown] → It gets the host question on each run, and a headless run there writes no workflows, PR line or routing block, where it used to get them. This follows the PR commands' rule of matching only `github.com`, and the answer takes one word.
- [The first publish to a GitLab wiki that was never used is unchecked] → The live run and the tests push to a local bare repository. The end-to-end run of issue 172 checks it, and the setup notes ask for the wiki to be turned on first.
- [Docstring edits show a diff to every project that re-runs init] → The diff is two comment paragraphs, and the user sees it before accepting.

## Migration Plan

GitHub projects need nothing. They may accept the docstring diffs on their next re-run. GitLab projects with a hand-written publisher, like the reference project, see a diff for `scripts/publish_wiki.py` because their file has no markers. The command asks before replacing it, as the "Files without markers" rule says. Rolling back means reverting the change; the GitHub files never changed.

## Advisor verdicts

The advisor reviewed the scope and the open questions after explore. Each verdict and what was done:

| # | Question | Verdict | Followed |
| --- | --- | --- | --- |
| 1 | Where the hook lives | Hooks folder only, like the guard's hooks; state the worktree exception and skip when `core.hooksPath` is set | Yes |
| 2 | Foreign `pre-push` hook | Never replace; show the line and report `skipped` | Yes |
| 3 | Hook body | Probe each Python; fail closed but name `--no-verify`; pass `--root`; state the working-tree trade-off | Yes |
| 4 | Host detection | Ask instead of `glab`; show evidence; host-neutral parts only without an answer; keep going with no `origin` | Yes |
| 5 | Publisher | Temp folder with a read-only-safe removal; `--out`; branch from the clone with `--branch`; checker first; keep the collision check | Yes |
| 6 | Per-host templates | Separate routing files; `.gitlab/merge_request_templates/Default.md` | Yes |
| 7 | Report | Exact fields per host; no `workflows` field on GitLab | Yes |
| 8 | Step order | Hook and publisher after the checker; skip both when the checker was refused | Yes |
| 9 | Live test | Test the hook through a real `git push`; give a headless run its answers; check the `.git/` write early | Yes, except that the live run follows `docs.md` through a helper agent rather than a headless session, so the `.git/` permission prompt is checked by hand in that run |
| 10 | "GitLab checker template" | One checker; the hook is its GitLab trigger | Yes |
| - | Publisher cannot reuse `build_output` | Own transform | Yes |
| - | Spec is GitHub-worded | Host-scoped deltas | Yes, for the requirements whose behaviour changes; GitHub-only requirements keep their wording, because they describe the GitHub files, which are unchanged |
| - | Token leak paths | Assert the token is not in the clone's config | Yes |
| - | Host change on re-run | Report and delete nothing | Yes |
| - | Neutral docstrings | Change both templates and this repo's copies | Yes |

## Live run findings

A helper followed the edited `docs.md` in two mock repos under `.scratch/`, one with a GitHub-style and one with a GitLab-style `origin`, after a project-scope install. Each repo got the files of its host and no file of the other, the report fields matched the host, and `python scripts/check_docs.py` passed in both after the routing row was added by hand, as step 4 tells the user. The publisher published `home.md`, `_sidebar.md` and `guide/overview.md` to a local bare repository, a second run pushed nothing, and `--out` wrote the pages to a folder.

The helper's own guard refuses every `git push`, so it ran the installed hook directly with the refs line on standard input: clean docs passed and a broken link blocked with the checker's problem. A real `git push` through the hook is covered by `toolkit/tests/test_init_docs_hook.py`, whose tests push to a local bare repository on Windows with Git's own shell.

The run found two gaps in `docs.md`, both fixed in this change and pinned by tests:

- An added section did not say which line ending to use, so a CRLF template appended to an LF `CLAUDE.md` mixed the two. The "Files without markers" section now says to add it after a blank line, in the target file's line ending.
- A fresh repo with a topic folder fails the check until the routing row exists, and the hook then blocks every push. Step 3 now says to tell the user that pushes stay blocked until the check passes.

Two other observations were left as they are. Step 5 runs while step 4's check may still fail on a missing routing row, which is harmless because init never publishes. The installer copies `__pycache__` folders from a source skill folder that holds them, which affects every skill and is outside this change.

## Final review

Before archive the advisor reviewed the whole diff against change 3 and the Definition of Done of issue 172. The verdict was ready to archive once two defects were fixed. All six findings were followed:

| # | Finding | Severity | Done |
| --- | --- | --- | --- |
| 1 | A login inside the `origin` or `--remote` address was printed when git failed | medium | The publisher hides the user part of any http(s) address in its errors; a test covers it |
| 2 | The token note did not match the script's own hint | medium | The setup note, the wiki page and the script name the same two kinds of token |
| 3 | Git output that is not UTF-8 could crash the publisher | low | Decoding replaces bad bytes |
| 4 | A wiki that already holds `Home.md` kept the old case on Windows | low | Git runs with `core.ignorecase=false`, and the publisher rebuilds the clone's index before staging, because on a case-insensitive disk `git add -A` alone kept `Home.md` beside `home.md`; a test seeds the old names |
| 5 | "No Python blocks the push" had no test | low | A hook test runs it with stub interpreters |
| 6 | The line to add to a foreign hook could be skipped by an `exec` or a missing `python` | low | The note says to put it before any `exec` and to use `python3` where needed |

The two points the advisor named as missing are recorded under Risks: GitHub Enterprise hosts now get the host question, and the first publish to a never-used GitLab wiki is unchecked.
